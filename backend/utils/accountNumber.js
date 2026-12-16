const BankAccount = require("../models/BankAccount");

async function generateUniqueAccountNumber() {
    for (let attempt = 0; attempt < 10; attempt += 1) {
        const randomDigits = Math.floor(1000000000 + Math.random() * 9000000000);
        const candidate = `NS${randomDigits}`;

        const existing = await BankAccount.findOne({ accountNumber: candidate }).lean();
        if (!existing) {
            return candidate;
        }
    }

    throw new Error("Could not generate a unique account number");
}

module.exports = { generateUniqueAccountNumber };
