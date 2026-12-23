const mongoose = require("mongoose");

const beneficiarySchema = new mongoose.Schema({
    customer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    name: {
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

    bankName: {
        type: String,
        trim: true,
        default: "Northstar Bank"
    },

    nickname: {
        type: String,
        trim: true,
        default: ""
    },

    linkedAccount: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "BankAccount",
        default: null
    }
}, {
    timestamps: true
});

beneficiarySchema.index({ customer: 1, accountNumber: 1 }, { unique: true });

module.exports = mongoose.model("Beneficiary", beneficiarySchema);
