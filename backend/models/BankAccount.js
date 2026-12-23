const mongoose = require("mongoose");

const ACCOUNT_TYPES = ["savings", "checking", "fixed_deposit"];
const ACCOUNT_STATUSES = ["pending", "active", "frozen", "closed"];

const bankAccountSchema = new mongoose.Schema({
    accountNumber: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },

    customer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    accountType: {
        type: String,
        enum: ACCOUNT_TYPES,
        required: true
    },

    balance: {
        type: Number,
        default: 0,
        min: 0
    },

    currency: {
        type: String,
        default: "USD",
        uppercase: true,
        trim: true
    },

    status: {
        type: String,
        enum: ACCOUNT_STATUSES,
        default: "pending"
    },

    branchName: {
        type: String,
        trim: true,
        default: "Main Branch"
    },

    dailyTransactionLimit: {
        type: Number,
        default: 10000,
        min: 0
    },

    dailyTransferLimit: {
        type: Number,
        default: 5000,
        min: 0
    },

    openedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    }
}, {
    timestamps: true
});

module.exports = mongoose.model("BankAccount", bankAccountSchema);
module.exports.ACCOUNT_TYPES = ACCOUNT_TYPES;
module.exports.ACCOUNT_STATUSES = ACCOUNT_STATUSES;
