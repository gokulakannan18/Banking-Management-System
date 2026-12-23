const mongoose = require("mongoose");

const LOAN_TYPES = ["personal", "home", "auto", "education", "business"];
const LOAN_STATUSES = ["pending", "active", "rejected", "closed"];

const loanSchema = new mongoose.Schema({
    loanNumber: {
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

    linkedAccount: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "BankAccount",
        required: true
    },

    loanType: {
        type: String,
        enum: LOAN_TYPES,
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
        max: 360
    },

    monthlyEmi: {
        type: Number,
        required: true,
        min: 0
    },

    totalPayable: {
        type: Number,
        required: true,
        min: 0
    },

    amountPaid: {
        type: Number,
        default: 0,
        min: 0
    },

    remainingBalance: {
        type: Number,
        required: true,
        min: 0
    },

    purpose: {
        type: String,
        trim: true,
        default: ""
    },

    status: {
        type: String,
        enum: LOAN_STATUSES,
        default: "pending"
    },

    reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },

    reviewNotes: {
        type: String,
        trim: true,
        default: ""
    },

    reviewedAt: {
        type: Date,
        default: null
    },

    disbursedAt: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

module.exports = mongoose.model("Loan", loanSchema);
module.exports.LOAN_TYPES = LOAN_TYPES;
module.exports.LOAN_STATUSES = LOAN_STATUSES;
