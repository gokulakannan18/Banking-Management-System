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

async function trySendEmail(toEmail, subject, text) {
    const transporter = getTransporter();
    if (!toEmail || !transporter) {
        return { emailSent: false, emailStatus: "skipped_no_email_config" };
    }

    try {
        await transporter.sendMail({
            from: `Northstar Banking <${process.env.EMAIL_USER}>`,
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

module.exports = { notifyUser, getTransporter };
