const mongoose = require("mongoose");

const AUDIT_ACTIONS = [
    "ADMIN_SEEDED",
    "USER_CREATED",
    "ROLE_UPDATED",
    "STATUS_UPDATED",
    "PASSWORD_CHANGED",
    "PASSWORD_RESET_REQUESTED",
    "PASSWORD_RESET_COMPLETED",
    "GOOGLE_LOGIN",
    "PROFILE_UPDATED",
    "KYC_UPDATED",
    "ACCOUNT_CREATED",
    "ACCOUNT_STATUS_UPDATED",
    "LIMITS_UPDATED",
    "TRANSACTION_CREATED",
    "BENEFICIARY_ADDED",
    "BENEFICIARY_UPDATED",
    "BENEFICIARY_DELETED",
    "BENEFICIARY_REMOVED",
    "LOAN_APPLIED",
    "LOAN_REVIEWED",
    "LOAN_REPAID",
    "FD_CREATED",
    "FD_CLOSED"
];

const auditLogSchema = new mongoose.Schema({
    action: {
        type: String,
        required: true,
        enum: AUDIT_ACTIONS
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
module.exports.AUDIT_ACTIONS = AUDIT_ACTIONS;
