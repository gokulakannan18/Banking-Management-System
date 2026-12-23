const mongoose = require("mongoose");
const Notification = require("../models/Notification");

exports.listNotifications = async (req, res) => {
    try {
        const filter = { user: req.user._id };

        if (req.query.unreadOnly === "true") {
            filter.isRead = false;
        }

        const [notifications, unreadCount] = await Promise.all([
            Notification.find(filter).sort({ createdAt: -1 }).limit(100),
            Notification.countDocuments({ user: req.user._id, isRead: false })
        ]);

        res.status(200).json({
            count: notifications.length,
            unreadCount,
            notifications
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve notifications"
        });
    }
};

exports.markAsRead = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: "Invalid notification ID" });
        }

        const notification = await Notification.findOne({ _id: id, user: req.user._id });
        if (!notification) {
            return res.status(404).json({ message: "Notification not found" });
        }

        if (!notification.isRead) {
            notification.isRead = true;
            notification.readAt = new Date();
            await notification.save();
        }

        res.status(200).json({
            message: "Notification marked as read",
            notification
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to update notification"
        });
    }
};

exports.markAllAsRead = async (req, res) => {
    try {
        await Notification.updateMany(
            { user: req.user._id, isRead: false },
            { $set: { isRead: true, readAt: new Date() } }
        );

        res.status(200).json({
            message: "All notifications marked as read"
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to mark notifications as read"
        });
    }
};
