const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema({
    action: {
        type: String,
        required: true,
        enum: [
            "ADMIN_SEEDED",
            "USER_CREATED",
            "ROLE_UPDATED",
            "STATUS_UPDATED",
            "PASSWORD_CHANGED",
            "PROFILE_UPDATED",
            "KYC_UPDATED",
            "ACCOUNT_CREATED",
            "ACCOUNT_STATUS_UPDATED",
            "TRANSACTION_CREATED",
            "BENEFICIARY_ADDED",
            "BENEFICIARY_UPDATED",
            "BENEFICIARY_DELETED"
        ]
    },
    actor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    targetUser: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    details: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    }
}, {
    timestamps: true
});

module.exports = mongoose.model("AuditLog", auditLogSchema);
