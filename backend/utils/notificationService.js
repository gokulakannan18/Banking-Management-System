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
            auth: { user, pass }
        });
    }

    return cachedTransporter;
}

async function sendViaBrevo(toEmail, subject, text) {
    const apiKey = String(process.env.BREVO_API_KEY || "").trim();
    const senderEmail = String(process.env.EMAIL_FROM || process.env.EMAIL_USER || "").trim();
    const senderName = String(process.env.EMAIL_FROM_NAME || "SecureBank").trim();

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
            const errBody = await response.text().catch(() => "");
            console.error(`Brevo send failed (${response.status}):`, errBody.slice(0, 400));
            return { emailSent: false, emailStatus: "failed" };
        }

        return { emailSent: true, emailStatus: "sent" };
    } catch (error) {
        console.error("Brevo request error:", error?.message || error);
        return { emailSent: false, emailStatus: "failed" };
    }
}

async function runBrevoStartupCheck() {
    const apiKey = String(process.env.BREVO_API_KEY || "").trim();
    const senderEmail = String(process.env.EMAIL_FROM || process.env.EMAIL_USER || "").trim().toLowerCase();
    if (!apiKey) return;

    try {
        const res = await fetch("https://api.brevo.com/v3/senders", {
            headers: { "api-key": apiKey, accept: "application/json" }
        });
        if (!res.ok) {
            const body = await res.text().catch(() => "");
            console.error(`Brevo diagnostic failed (${res.status}):`, body.slice(0, 400));
            return;
        }
        const data = await res.json().catch(() => ({}));
        const senders = Array.isArray(data.senders) ? data.senders : [];
        const match = senders.find((s) => String(s.email || "").toLowerCase() === senderEmail);
        console.log(
            `Brevo diagnostic OK | totalSenders=${senders.length} | emailFromMatched=${Boolean(match)} | emailFromActive=${Boolean(match?.active)}`
        );
    } catch (error) {
        console.error("Brevo diagnostic error:", error?.message || error);
    }
}

setTimeout(runBrevoStartupCheck, 1000).unref();

async function trySendEmail(toEmail, subject, text) {
    if (!toEmail) {
        return { emailSent: false, emailStatus: "skipped_no_email_config" };
    }

    if (process.env.BREVO_API_KEY) {
        const brevoResult = await sendViaBrevo(toEmail, subject, text);
        if (brevoResult) {
            return brevoResult;
        }
        return { emailSent: false, emailStatus: "skipped_no_email_config" };
    }

    const transporter = getTransporter();
    if (!transporter) {
        return { emailSent: false, emailStatus: "skipped_no_email_config" };
    }

    try {
        await transporter.sendMail({
            from: `Northstar Banking <${process.env.EMAIL_FROM || process.env.EMAIL_USER}>`,
            to: toEmail,
            subject,
            text
        });

        return { emailSent: true, emailStatus: "sent" };
    } catch (error) {
        return { emailSent: false, emailStatus: "failed" };
    }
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
