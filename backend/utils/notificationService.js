const nodemailer = require("nodemailer");
const Notification = require("../models/Notification");
const User = require("../models/User");

let cachedTransporter = null;

function getTransporter() {
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASS;

    if (!user || !pass) {
        return null;
    }

    if (!cachedTransporter) {
        cachedTransporter = nodemailer.createTransport({
            service: "gmail",
            auth: { user, pass },
            connectionTimeout: 4000,
            greetingTimeout: 4000,
            socketTimeout: 6000
        });
    }

    return cachedTransporter;
}

async function sendViaResend(toEmail, subject, text) {
    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.RESEND_FROM || "onboarding@resend.dev";
    const senderName = process.env.EMAIL_FROM_NAME || "SecureBank";

    if (!apiKey) {
        return null;
    }

    try {
        const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                from: `${senderName} <${fromEmail}>`,
                to: [toEmail],
                subject,
                text
            })
        });

        if (!response.ok) {
            return { emailSent: false, emailStatus: "failed" };
        }

        return { emailSent: true, emailStatus: "sent" };
    } catch (error) {
        return { emailSent: false, emailStatus: "failed" };
    }
}

async function sendViaBrevo(toEmail, subject, text) {
    const apiKey = process.env.BREVO_API_KEY;
    const senderEmail = process.env.EMAIL_FROM || process.env.EMAIL_USER;
    const senderName = process.env.EMAIL_FROM_NAME || "Northstar Banking";

    if (!apiKey || !senderEmail) {
        return null;
    }

    try {
        const response = await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            headers: {
                "api-key": apiKey,
                "content-type": "application/json",
                accept: "application/json"
            },
            body: JSON.stringify({
                sender: { name: senderName, email: senderEmail },
                to: [{ email: toEmail }],
                subject,
                textContent: text
            })
        });

        if (!response.ok) {
            return { emailSent: false, emailStatus: "failed" };
        }

        return { emailSent: true, emailStatus: "sent" };
    } catch (error) {
        return { emailSent: false, emailStatus: "failed" };
    }
}

async function sendViaSmtp(toEmail, subject, text) {
    const transporter = getTransporter();
    if (!transporter) {
        return { emailSent: false, emailStatus: "skipped_no_email_config" };
    }

    try {
        await transporter.sendMail({
            from: `${process.env.EMAIL_FROM_NAME || "Northstar Banking"} <${process.env.EMAIL_FROM || process.env.EMAIL_USER}>`,
            to: toEmail,
            subject,
            text
        });

        return { emailSent: true, emailStatus: "sent" };
    } catch (error) {
        return { emailSent: false, emailStatus: "failed" };
    }
}

async function trySendEmail(toEmail, subject, text) {
    if (!toEmail) {
        return { emailSent: false, emailStatus: "skipped_no_email_config" };
    }

    if (process.env.RESEND_API_KEY) {
        const resendResult = await sendViaResend(toEmail, subject, text);
        if (resendResult?.emailSent) {
            return resendResult;
        }
        if (getTransporter()) {
            return await sendViaSmtp(toEmail, subject, text);
        }
        return resendResult || { emailSent: false, emailStatus: "skipped_no_email_config" };
    }

    if (process.env.BREVO_API_KEY) {
        const brevoResult = await sendViaBrevo(toEmail, subject, text);
        if (brevoResult) {
            return brevoResult;
        }
        return { emailSent: false, emailStatus: "skipped_no_email_config" };
    }

    return await sendViaSmtp(toEmail, subject, text);
}

async function notifyUser({ userId, email, title, message, type = "transaction", metadata = {} }) {
    try {
        let targetEmail = email;
        if (!targetEmail) {
            const user = await User.findById(userId, "email").lean();
            targetEmail = user?.email || "";
        }

        const emailResult = await trySendEmail(targetEmail, title, message);

        return await Notification.create({
            user: userId,
            title,
            message,
            type,
            emailSent: emailResult.emailSent,
            emailStatus: emailResult.emailStatus,
            metadata
        });
    } catch (error) {
        return null;
    }
}

module.exports = { notifyUser, getTransporter, trySendEmail };
