const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const { formatUser } = require("../utils/formatUser");

const generateToken = (id) => {
    return jwt.sign(
        { id },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || "1h" }
    );
};

exports.registerUser = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: "Please provide all required fields"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters"
            });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const existingUser = await User.findOne({ email: normalizedEmail });

        if (existingUser) {
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password,
            role: "customer",
            isActive: true,
            mustChangePassword: false
        });

        const token = generateToken(user._id);

        res.status(201).json({
            message: "Registration successful",
            token,
            user: formatUser(user)
        });
    } catch (error) {
        res.status(500).json({
            message: "Registration failed"
        });
    }
};

exports.loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        const user = await User.findOne({
            email: email.toLowerCase().trim()
        }).select("+password");

        if (!user || !(await user.comparePassword(password))) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        if (user.isActive === false) {
            return res.status(403).json({
                message: "Account is deactivated. Please contact an administrator"
            });
        }

        const token = generateToken(user._id);

        res.status(200).json({
            message: "Login successful",
            token,
            user: formatUser(user)
        });
    } catch (error) {
        res.status(500).json({
            message: "Login failed"
        });
    }
};

exports.getProfile = (req, res) => {
    res.status(200).json({
        message: "Authenticated successfully",
        user: formatUser(req.user)
    });
};

exports.changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                message: "Current password and new password are required"
            });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({
                message: "New password must contain at least 8 characters"
            });
        }

        const user = await User.findById(req.user._id).select("+password");

        if (!user || !(await user.comparePassword(currentPassword))) {
            return res.status(401).json({
                message: "Current password is incorrect"
            });
        }

        user.password = newPassword;
        user.mustChangePassword = false;
        await user.save();

        await AuditLog.create({
            action: "PASSWORD_CHANGED",
            actor: user._id,
            targetUser: user._id
        });

        res.status(200).json({
            message: "Password updated successfully",
            user: formatUser(user)
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to update password"
        });
    }
};
