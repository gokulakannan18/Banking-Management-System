const mongoose = require("mongoose");

const beneficiarySchema = new mongoose.Schema({
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },

    nickname: {
        type: String,
        required: true,
        trim: true
    },

    accountNumber: {
        type: String,
        required: true,
        uppercase: true,
        trim: true
    },

    bankAccount: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "BankAccount",
        required: true
    },

    recipientName: {
        type: String,
        required: true,
        trim: true
    },

    accountType: {
        type: String,
        trim: true,
        default: ""
    },

    currency: {
        type: String,
        uppercase: true,
        trim: true,
        default: "USD"
    },

    bankName: {
        type: String,
        trim: true,
        default: "Northstar Bank"
    },

    isFavorite: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

beneficiarySchema.index({ owner: 1, accountNumber: 1 }, { unique: true });

module.exports = mongoose.model("Beneficiary", beneficiarySchema);
