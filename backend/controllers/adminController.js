const mongoose = require("mongoose");
const User = require("../models/User");
const { USER_ROLES } = require("../models/User");
const AuditLog = require("../models/AuditLog");
const { formatUser } = require("../utils/formatUser");

const STAFF_AND_ADMIN_ROLES = ["bank_staff", "admin"];

exports.createUser = async (req, res) => {
    try {
        const { name, email, password, role } = req.body;

        if (!name || !email || !password || !role) {
            return res.status(400).json({
                message: "Name, email, password, and role are required"
            });
        }

        if (!STAFF_AND_ADMIN_ROLES.includes(role)) {
            return res.status(400).json({
                message: "Role must be either bank_staff or admin"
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
            role,
            isActive: true,
            mustChangePassword: req.body.mustChangePassword !== false,
            createdBy: req.user._id
        });

        await AuditLog.create({
            action: "USER_CREATED",
            actor: req.user._id,
            targetUser: user._id,
            details: { role: user.role }
        });

        res.status(201).json({
            message: `${role === "admin" ? "Admin" : "Bank staff"} account created successfully`,
            user: formatUser(user)
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to create user account"
        });
    }
};

exports.listUsers = async (req, res) => {
    try {
        const filter = {};

        if (req.query.role) {
            if (!USER_ROLES.includes(req.query.role)) {
                return res.status(400).json({
                    message: "Invalid role filter"
                });
            }
            filter.role = req.query.role;
        }

        if (req.query.isActive !== undefined) {
            if (req.query.isActive !== "true" && req.query.isActive !== "false") {
                return res.status(400).json({
                    message: "isActive filter must be true or false"
                });
            }
            filter.isActive = req.query.isActive === "true" ? { $ne: false } : false;
        }

        const users = await User.find(filter).sort({ createdAt: -1 });

        res.status(200).json({
            count: users.length,
            users: users.map(formatUser)
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve users"
        });
    }
};

exports.updateUserRole = async (req, res) => {
    try {
        const { id } = req.params;
        const { role } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid user ID"
            });
        }

        if (!USER_ROLES.includes(role)) {
            return res.status(400).json({
                message: "Role must be customer, bank_staff, or admin"
            });
        }

        if (id === String(req.user._id)) {
            return res.status(400).json({
                message: "You cannot change your own role"
            });
        }

        const user = await User.findById(id);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const previousRole = user.role;
        user.role = role;
        await user.save();

        await AuditLog.create({
            action: "ROLE_UPDATED",
            actor: req.user._id,
            targetUser: user._id,
            details: { previousRole, newRole: role }
        });

        res.status(200).json({
            message: "User role updated successfully",
            user: formatUser(user)
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to update user role"
        });
    }
};

exports.updateUserStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { isActive } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid user ID"
            });
        }

        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                message: "isActive must be a boolean"
            });
        }

        if (id === String(req.user._id)) {
            return res.status(400).json({
                message: "You cannot change your own active status"
            });
        }

        const user = await User.findById(id);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const previousStatus = user.isActive !== false;
        user.isActive = isActive;
        await user.save();

        await AuditLog.create({
            action: "STATUS_UPDATED",
            actor: req.user._id,
            targetUser: user._id,
            details: { previousStatus, newStatus: isActive }
        });

        res.status(200).json({
            message: `User ${isActive ? "activated" : "deactivated"} successfully`,
            user: formatUser(user)
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to update user status"
        });
    }
};

exports.getAuditLogs = async (req, res) => {
    try {
        const logs = await AuditLog.find()
            .sort({ createdAt: -1 })
            .limit(100)
            .populate("actor", "name email role")
            .populate("targetUser", "name email role");

        res.status(200).json({
            count: logs.length,
            logs
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve audit logs"
        });
    }
};
