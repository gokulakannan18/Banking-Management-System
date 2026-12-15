const mongoose = require("mongoose");
const BankAccount = require("../models/BankAccount");
const Transaction = require("../models/Transaction");
const { TRANSACTION_TYPES, TRANSACTION_DIRECTIONS } = require("../models/Transaction");
const AuditLog = require("../models/AuditLog");
const { generateTransactionRef, findAuthorizedAccount } = require("../utils/accountHelpers");

function parsePositiveAmount(rawAmount) {
    const parsed = Number(rawAmount);
    const rounded = Math.round(parsed * 100) / 100;
    if (!Number.isFinite(parsed) || rounded < 0.01) {
        return null;
    }
    return rounded;
}

function buildTransactionFilters(query) {
    const filter = {};

    if (query.type) {
        if (!TRANSACTION_TYPES.includes(query.type)) {
            return { error: `type must be one of: ${TRANSACTION_TYPES.join(", ")}` };
        }
        filter.type = query.type;
    }

    if (query.direction) {
        if (!TRANSACTION_DIRECTIONS.includes(query.direction)) {
            return { error: `direction must be one of: ${TRANSACTION_DIRECTIONS.join(", ")}` };
        }
        filter.direction = query.direction;
    }

    return { filter };
}

exports.deposit = async (req, res) => {
    try {
        const { accountId, amount: rawAmount, description = "Cash deposit" } = req.body;
        const amount = parsePositiveAmount(rawAmount);

        if (!amount) {
            return res.status(400).json({
                message: "Amount must be at least 0.01"
            });
        }

        const result = await findAuthorizedAccount(accountId, req.user);
        if (result.errorStatus) {
            return res.status(result.errorStatus).json({
                message: result.errorMessage
            });
        }

        if (result.account.status !== "active") {
            return res.status(400).json({
                message: "Account must be active to make a deposit"
            });
        }

        const updatedAccount = await BankAccount.findOneAndUpdate(
            { _id: result.account._id, status: "active" },
            { $inc: { balance: amount } },
            { returnDocument: "after" }
        );

        if (!updatedAccount) {
            return res.status(400).json({
                message: "Account is no longer active"
            });
        }

        const transaction = await Transaction.create({
            referenceId: generateTransactionRef(),
            account: updatedAccount._id,
            type: "deposit",
            direction: "credit",
            amount,
            balanceAfter: Math.round(updatedAccount.balance * 100) / 100,
            currency: updatedAccount.currency,
            description: String(description).trim() || "Cash deposit",
            performedBy: req.user._id
        });

        await AuditLog.create({
            action: "TRANSACTION_CREATED",
            actor: req.user._id,
            targetUser: result.account.customer._id,
            details: {
                referenceId: transaction.referenceId,
                type: "deposit",
                accountNumber: updatedAccount.accountNumber,
                amount
            }
        });

        res.status(201).json({
            message: "Deposit successful",
            balance: transaction.balanceAfter,
            transaction
        });
    } catch (error) {
        res.status(500).json({
            message: "Deposit failed"
        });
    }
};

exports.withdraw = async (req, res) => {
    try {
        const { accountId, amount: rawAmount, description = "Cash withdrawal" } = req.body;
        const amount = parsePositiveAmount(rawAmount);

        if (!amount) {
            return res.status(400).json({
                message: "Amount must be at least 0.01"
            });
        }

        const result = await findAuthorizedAccount(accountId, req.user);
        if (result.errorStatus) {
            return res.status(result.errorStatus).json({
                message: result.errorMessage
            });
        }

        if (result.account.status !== "active") {
            return res.status(400).json({
                message: "Account must be active to make a withdrawal"
            });
        }

        const updatedAccount = await BankAccount.findOneAndUpdate(
            { _id: result.account._id, status: "active", balance: { $gte: amount } },
            { $inc: { balance: -amount } },
            { returnDocument: "after" }
        );

        if (!updatedAccount) {
            return res.status(400).json({
                message: "Insufficient balance"
            });
        }

        const transaction = await Transaction.create({
            referenceId: generateTransactionRef(),
            account: updatedAccount._id,
            type: "withdrawal",
            direction: "debit",
            amount,
            balanceAfter: Math.round(updatedAccount.balance * 100) / 100,
            currency: updatedAccount.currency,
            description: String(description).trim() || "Cash withdrawal",
            performedBy: req.user._id
        });

        await AuditLog.create({
            action: "TRANSACTION_CREATED",
            actor: req.user._id,
            targetUser: result.account.customer._id,
            details: {
                referenceId: transaction.referenceId,
                type: "withdrawal",
                accountNumber: updatedAccount.accountNumber,
                amount
            }
        });

        res.status(201).json({
            message: "Withdrawal successful",
            balance: transaction.balanceAfter,
            transaction
        });
    } catch (error) {
        res.status(500).json({
            message: "Withdrawal failed"
        });
    }
};

exports.transfer = async (req, res) => {
    try {
        const {
            fromAccountId,
            toAccountId,
            toAccountNumber,
            amount: rawAmount,
            description = "Fund transfer"
        } = req.body;

        const amount = parsePositiveAmount(rawAmount);
        if (!amount) {
            return res.status(400).json({
                message: "Amount must be at least 0.01"
            });
        }

        const sourceResult = await findAuthorizedAccount(fromAccountId, req.user);
        if (sourceResult.errorStatus) {
            return res.status(sourceResult.errorStatus).json({
                message: sourceResult.errorMessage
            });
        }

        const fromAccount = sourceResult.account;
        if (fromAccount.status !== "active") {
            return res.status(400).json({
                message: "Source account must be active"
            });
        }

        let toAccount = null;
        if (toAccountId) {
            if (!mongoose.isValidObjectId(toAccountId)) {
                return res.status(400).json({
                    message: "Invalid destination account ID"
                });
            }
            toAccount = await BankAccount.findById(toAccountId);
        } else if (toAccountNumber) {
            toAccount = await BankAccount.findOne({
                accountNumber: String(toAccountNumber).trim().toUpperCase()
            });
        } else {
            return res.status(400).json({
                message: "Provide toAccountNumber or toAccountId"
            });
        }

        if (!toAccount) {
            return res.status(404).json({
                message: "Destination account not found"
            });
        }

        if (String(fromAccount._id) === String(toAccount._id)) {
            return res.status(400).json({
                message: "Cannot transfer to the same account"
            });
        }

        if (toAccount.status !== "active") {
            return res.status(400).json({
                message: "Destination account must be active"
            });
        }

        if (fromAccount.currency !== toAccount.currency) {
            return res.status(400).json({
                message: "Currency mismatch between accounts"
            });
        }

        const debitedAccount = await BankAccount.findOneAndUpdate(
            { _id: fromAccount._id, status: "active", balance: { $gte: amount } },
            { $inc: { balance: -amount } },
            { returnDocument: "after" }
        );

        if (!debitedAccount) {
            return res.status(400).json({
                message: "Insufficient balance"
            });
        }

        const creditedAccount = await BankAccount.findOneAndUpdate(
            { _id: toAccount._id, status: "active" },
            { $inc: { balance: amount } },
            { returnDocument: "after" }
        );

        if (!creditedAccount) {
            await BankAccount.findByIdAndUpdate(fromAccount._id, { $inc: { balance: amount } });
            return res.status(400).json({
                message: "Destination account is no longer active"
            });
        }

        const referenceId = generateTransactionRef();
        const cleanDescription = String(description).trim() || "Fund transfer";

        const [debitTransaction] = await Transaction.create([
            {
                referenceId,
                account: debitedAccount._id,
                relatedAccount: creditedAccount._id,
                type: "transfer",
                direction: "debit",
                amount,
                balanceAfter: Math.round(debitedAccount.balance * 100) / 100,
                currency: debitedAccount.currency,
                description: cleanDescription,
                performedBy: req.user._id
            },
            {
                referenceId,
                account: creditedAccount._id,
                relatedAccount: debitedAccount._id,
                type: "transfer",
                direction: "credit",
                amount,
                balanceAfter: Math.round(creditedAccount.balance * 100) / 100,
                currency: creditedAccount.currency,
                description: cleanDescription,
                performedBy: req.user._id
            }
        ]);

        await AuditLog.create({
            action: "TRANSACTION_CREATED",
            actor: req.user._id,
            targetUser: fromAccount.customer._id,
            details: {
                referenceId,
                type: "transfer",
                fromAccountNumber: debitedAccount.accountNumber,
                toAccountNumber: creditedAccount.accountNumber,
                amount
            }
        });

        res.status(201).json({
            message: "Transfer successful",
            referenceId,
            fromBalance: debitTransaction.balanceAfter,
            transaction: debitTransaction
        });
    } catch (error) {
        res.status(500).json({
            message: "Transfer failed"
        });
    }
};

exports.getAccountTransactions = async (req, res) => {
    try {
        const result = await findAuthorizedAccount(req.params.id, req.user);
        if (result.errorStatus) {
            return res.status(result.errorStatus).json({
                message: result.errorMessage
            });
        }

        const parsed = buildTransactionFilters(req.query);
        if (parsed.error) {
            return res.status(400).json({
                message: parsed.error
            });
        }

        const filter = {
            ...parsed.filter,
            account: result.account._id
        };

        const transactions = await Transaction.find(filter)
            .sort({ createdAt: -1 })
            .populate("relatedAccount", "accountNumber accountType")
            .populate("performedBy", "name email role");

        res.status(200).json({
            account: {
                id: result.account._id,
                accountNumber: result.account.accountNumber,
                accountType: result.account.accountType,
                balance: result.account.balance,
                currency: result.account.currency,
                status: result.account.status
            },
            count: transactions.length,
            transactions
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve account transactions"
        });
    }
};

exports.listTransactions = async (req, res) => {
    try {
        const parsed = buildTransactionFilters(req.query);
        if (parsed.error) {
            return res.status(400).json({
                message: parsed.error
            });
        }

        const filter = { ...parsed.filter };

        if (req.user.role === "customer") {
            const customerAccounts = await BankAccount.find({ customer: req.user._id }, "_id");
            const accountIds = customerAccounts.map((acc) => acc._id);

            if (req.query.accountId) {
                const requestedId = String(req.query.accountId);
                const ownsAccount = accountIds.some((id) => String(id) === requestedId);
                if (!ownsAccount) {
                    return res.status(403).json({
                        message: "You do not have permission to access this account"
                    });
                }
                filter.account = req.query.accountId;
            } else {
                filter.account = { $in: accountIds };
            }
        } else if (req.query.accountId) {
            if (!mongoose.isValidObjectId(req.query.accountId)) {
                return res.status(400).json({
                    message: "Invalid accountId filter"
                });
            }
            filter.account = req.query.accountId;
        }

        const transactions = await Transaction.find(filter)
            .sort({ createdAt: -1 })
            .limit(100)
            .populate("account", "accountNumber accountType customer")
            .populate("relatedAccount", "accountNumber accountType")
            .populate("performedBy", "name email role");

        res.status(200).json({
            count: transactions.length,
            transactions
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve transactions"
        });
    }
};
