const mongoose = require("mongoose");

const NOTIFICATION_TYPES = ["transaction", "account", "kyc", "loan", "fixed_deposit", "security"];

const notificationSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    title: {
        type: String,
        required: true,
        trim: true
    },

    message: {
        type: String,
        required: true,
        trim: true
    },

    type: {
        type: String,
        enum: NOTIFICATION_TYPES,
        default: "transaction"
    },

    emailSent: {
        type: Boolean,
        default: false
    },

    emailStatus: {
        type: String,
        enum: ["sent", "skipped_no_email_config", "failed"],
        default: "skipped_no_email_config"
    },

    isRead: {
        type: Boolean,
        default: false
    },

    readAt: {
        type: Date,
        default: null
    },

    metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    }
}, {
    timestamps: true
});

module.exports = mongoose.model("Notification", notificationSchema);
module.exports.NOTIFICATION_TYPES = NOTIFICATION_TYPES;
