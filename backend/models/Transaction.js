const mongoose = require("mongoose");

const TRANSACTION_TYPES = ["deposit", "withdrawal", "transfer"];
const TRANSACTION_DIRECTIONS = ["credit", "debit"];

const transactionSchema = new mongoose.Schema({
    referenceId: {
        type: String,
        required: true,
        trim: true
    },

    account: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "BankAccount",
        required: true
    },

    relatedAccount: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "BankAccount",
        default: null
    },

    type: {
        type: String,
        enum: TRANSACTION_TYPES,
        required: true
    },

    direction: {
        type: String,
        enum: TRANSACTION_DIRECTIONS,
        required: true
    },

    amount: {
        type: Number,
        required: true,
        min: 0.01
    },

    balanceAfter: {
        type: Number,
        required: true,
        min: 0
    },

    currency: {
        type: String,
        default: "USD",
        uppercase: true,
        trim: true
    },

    description: {
        type: String,
        trim: true,
        default: ""
    },

    performedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    }
}, {
    timestamps: true
});

module.exports = mongoose.model("Transaction", transactionSchema);
module.exports.TRANSACTION_TYPES = TRANSACTION_TYPES;
module.exports.TRANSACTION_DIRECTIONS = TRANSACTION_DIRECTIONS;
