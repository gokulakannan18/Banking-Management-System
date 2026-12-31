const path = require("path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const { connectWithFallback } = require("../config/db");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");

dotenv.config({ path: path.resolve(__dirname, "../.env") });

async function seedAdmin() {
    const mongoUri = process.env.MONGO_URI;
    const name = (process.env.ADMIN_NAME || "System Administrator").trim();
    const email = (process.env.ADMIN_EMAIL || "").toLowerCase().trim();
    const password = process.env.ADMIN_PASSWORD || "";

    if (!mongoUri) {
        console.error("MONGO_URI is not set in .env");
        process.exit(1);
    }

    if (!email || !password) {
        console.error("ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env or environment variables");
        process.exit(1);
    }

    if (password.length < 8) {
        console.error("ADMIN_PASSWORD must contain at least 8 characters");
        process.exit(1);
    }

    try {
        await connectWithFallback(mongoUri);

        const existingAdmin = await User.findOne({ role: "admin" });
        if (existingAdmin) {
            console.log(`Admin account already exists (${existingAdmin.email}). Skipping seed.`);
            return;
        }

        const existingEmailUser = await User.findOne({ email });
        if (existingEmailUser) {
            console.error(`Cannot seed admin: ${email} is already registered as ${existingEmailUser.role}.`);
            process.exitCode = 1;
            return;
        }

        const admin = await User.create({
            name,
            email,
            password,
            role: "admin",
            isActive: true,
            mustChangePassword: false
        });

        await AuditLog.create({
            action: "ADMIN_SEEDED",
            actor: admin._id,
            targetUser: admin._id,
            details: { email: admin.email }
        });

        console.log(`Initial admin account created for ${admin.email}`);
    } catch (error) {
        console.error("Failed to seed admin account:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}

seedAdmin();
