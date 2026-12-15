const mongoose = require("mongoose");
const BankAccount = require("../models/BankAccount");

function generateTransactionRef() {
    const randomPart = Math.floor(100000 + Math.random() * 900000);
    return `TXN${Date.now()}${randomPart}`;
}

async function findAuthorizedAccount(accountId, user) {
    if (!mongoose.isValidObjectId(accountId)) {
        return { errorStatus: 400, errorMessage: "Invalid account ID" };
    }

    const account = await BankAccount.findById(accountId)
        .populate("customer", "name email")
        .populate("openedBy", "name email role");

    if (!account) {
        return { errorStatus: 404, errorMessage: "Bank account not found" };
    }

    if (user.role === "customer" && String(account.customer._id) !== String(user._id)) {
        return { errorStatus: 403, errorMessage: "You do not have permission to access this account" };
    }

    return { account };
}

module.exports = {
    generateTransactionRef,
    findAuthorizedAccount
};
