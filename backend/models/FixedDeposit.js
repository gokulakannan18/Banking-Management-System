const mongoose = require("mongoose");

const FD_STATUSES = ["active", "matured", "closed_early"];

const fixedDepositSchema = new mongoose.Schema({
    fdNumber: {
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

    sourceAccount: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "BankAccount",
        required: true
    },

    principalAmount: {
        type: Number,
        required: true,
        min: 100
    },

    interestRate: {
        type: Number,
        required: true,
        min: 0
    },

    tenureMonths: {
        type: Number,
        required: true,
        min: 1,
        max: 120
    },

    maturityAmount: {
        type: Number,
        required: true,
        min: 0
    },

    maturityDate: {
        type: Date,
        required: true
    },

    currency: {
        type: String,
        default: "USD",
        uppercase: true,
        trim: true
    },

    status: {
        type: String,
        enum: FD_STATUSES,
        default: "active"
    },

    payoutAmount: {
        type: Number,
        default: 0,
        min: 0
    },

    openedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    closedAt: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

module.exports = mongoose.model("FixedDeposit", fixedDepositSchema);
module.exports.FD_STATUSES = FD_STATUSES;
