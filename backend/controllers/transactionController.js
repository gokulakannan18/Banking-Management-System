const mongoose = require("mongoose");
const BankAccount = require("../models/BankAccount");
const Beneficiary = require("../models/Beneficiary");
const Transaction = require("../models/Transaction");
const { TRANSACTION_TYPES, TRANSACTION_DIRECTIONS } = require("../models/Transaction");
const AuditLog = require("../models/AuditLog");
const { generateTransactionRef, findAuthorizedAccount } = require("../utils/accountHelpers");
const { checkDailyLimits } = require("../utils/transactionLimits");
const { notifyUser } = require("../utils/notificationService");
const { formatReceiptText } = require("../utils/statementFormatter");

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

    if (query.startDate || query.endDate) {
        filter.createdAt = {};
        if (query.startDate) {
            const start = new Date(query.startDate);
            if (Number.isNaN(start.getTime())) {
                return { error: "Invalid startDate" };
            }
            filter.createdAt.$gte = start;
        }
        if (query.endDate) {
            const end = new Date(query.endDate);
            if (Number.isNaN(end.getTime())) {
                return { error: "Invalid endDate" };
            }
            end.setHours(23, 59, 59, 999);
            filter.createdAt.$lte = end;
        }
    }

    if (query.minAmount !== undefined || query.maxAmount !== undefined) {
        filter.amount = {};
        if (query.minAmount !== undefined && query.minAmount !== "") {
            const min = Number(query.minAmount);
            if (Number.isNaN(min) || min < 0) {
                return { error: "Invalid minAmount" };
            }
            filter.amount.$gte = min;
        }
        if (query.maxAmount !== undefined && query.maxAmount !== "") {
            const max = Number(query.maxAmount);
            if (Number.isNaN(max) || max < 0) {
                return { error: "Invalid maxAmount" };
            }
            filter.amount.$lte = max;
        }
    }

    if (query.search) {
        const safeSearch = String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const pattern = new RegExp(safeSearch, "i");
        filter.$or = [{ referenceId: pattern }, { description: pattern }];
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

        await notifyUser({
            userId: result.account.customer._id,
            email: result.account.customer.email,
            title: "Deposit Credited",
            message: `${updatedAccount.currency} ${amount.toFixed(2)} was deposited into ${updatedAccount.accountNumber}. New balance: ${updatedAccount.currency} ${transaction.balanceAfter.toFixed(2)}.`,
            type: "transaction",
            metadata: { referenceId: transaction.referenceId, transactionId: transaction._id }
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

        const limitCheck = await checkDailyLimits(result.account, amount, "withdrawal");
        if (!limitCheck.allowed) {
            return res.status(400).json({
                message: limitCheck.message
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

        await notifyUser({
            userId: result.account.customer._id,
            email: result.account.customer.email,
            title: "Withdrawal Alert",
            message: `${updatedAccount.currency} ${amount.toFixed(2)} was withdrawn from ${updatedAccount.accountNumber}. Remaining balance: ${updatedAccount.currency} ${transaction.balanceAfter.toFixed(2)}.`,
            type: "transaction",
            metadata: { referenceId: transaction.referenceId, transactionId: transaction._id }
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
            beneficiaryId,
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

        const limitCheck = await checkDailyLimits(fromAccount, amount, "transfer");
        if (!limitCheck.allowed) {
            return res.status(400).json({
                message: limitCheck.message
            });
        }

        let resolvedAccountNumber = toAccountNumber;
        if (!toAccountId && !resolvedAccountNumber && beneficiaryId) {
            if (!mongoose.isValidObjectId(beneficiaryId)) {
                return res.status(400).json({ message: "Invalid beneficiaryId" });
            }
            const beneficiary = await Beneficiary.findOne({
                _id: beneficiaryId,
                customer: fromAccount.customer._id
            });
            if (!beneficiary) {
                return res.status(404).json({ message: "Beneficiary not found for this customer" });
            }
            resolvedAccountNumber = beneficiary.accountNumber;
        }

        let toAccount = null;
        if (toAccountId) {
            if (!mongoose.isValidObjectId(toAccountId)) {
                return res.status(400).json({
                    message: "Invalid destination account ID"
                });
            }
            toAccount = await BankAccount.findById(toAccountId).populate("customer", "name email");
        } else if (resolvedAccountNumber) {
            toAccount = await BankAccount.findOne({
                accountNumber: String(resolvedAccountNumber).trim().toUpperCase()
            }).populate("customer", "name email");
        } else {
            return res.status(400).json({
                message: "Provide toAccountNumber, toAccountId, or beneficiaryId"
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

        const [debitTransaction, creditTransaction] = await Transaction.create([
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

        await Promise.all([
            notifyUser({
                userId: fromAccount.customer._id,
                email: fromAccount.customer.email,
                title: "Transfer Sent",
                message: `${debitedAccount.currency} ${amount.toFixed(2)} transferred from ${debitedAccount.accountNumber} to ${creditedAccount.accountNumber}. Ref: ${referenceId}.`,
                type: "transaction",
                metadata: { referenceId, transactionId: debitTransaction._id }
            }),
            notifyUser({
                userId: toAccount.customer._id,
                email: toAccount.customer.email,
                title: "Transfer Received",
                message: `${creditedAccount.currency} ${amount.toFixed(2)} received into ${creditedAccount.accountNumber} from ${debitedAccount.accountNumber}. Ref: ${referenceId}.`,
                type: "transaction",
                metadata: { referenceId, transactionId: creditTransaction._id }
            })
        ]);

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

        const page = Math.max(1, Number(req.query.page || 1));
        const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
        const skip = (page - 1) * limit;

        const [total, transactions] = await Promise.all([
            Transaction.countDocuments(filter),
            Transaction.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate("relatedAccount", "accountNumber accountType")
                .populate("performedBy", "name email role")
        ]);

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
            total,
            page,
            pages: Math.ceil(total / limit),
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

        const page = Math.max(1, Number(req.query.page || 1));
        const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
        const skip = (page - 1) * limit;

        const [total, transactions] = await Promise.all([
            Transaction.countDocuments(filter),
            Transaction.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate("account", "accountNumber accountType customer")
                .populate("relatedAccount", "accountNumber accountType")
                .populate("performedBy", "name email role")
        ]);

        res.status(200).json({
            count: transactions.length,
            total,
            page,
            pages: Math.ceil(total / limit),
            transactions
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve transactions"
        });
    }
};

exports.getTransactionReceipt = async (req, res) => {
    try {
        const { id } = req.params;
        const query = mongoose.isValidObjectId(id)
            ? { _id: id }
            : { referenceId: id };

        const transaction = await Transaction.findOne(query)
            .populate({
                path: "account",
                select: "accountNumber accountType currency customer",
                populate: { path: "customer", select: "name email" }
            })
            .populate("relatedAccount", "accountNumber accountType")
            .populate("performedBy", "name email role");

        if (!transaction) {
            return res.status(404).json({
                message: "Transaction not found"
            });
        }

        if (
            req.user.role === "customer" &&
            String(transaction.account?.customer?._id) !== String(req.user._id)
        ) {
            return res.status(403).json({
                message: "You do not have permission to view this receipt"
            });
        }

        if (String(req.query.format || "json").toLowerCase() === "txt") {
            const receiptText = formatReceiptText(transaction);
            res.setHeader("Content-Type", "text/plain; charset=utf-8");
            res.setHeader(
                "Content-Disposition",
                `attachment; filename="receipt-${transaction.referenceId}.txt"`
            );
            return res.status(200).send(receiptText);
        }

        res.status(200).json({
            receipt: {
                referenceId: transaction.referenceId,
                date: transaction.createdAt,
                type: transaction.type,
                direction: transaction.direction,
                amount: transaction.amount,
                currency: transaction.currency,
                balanceAfter: transaction.balanceAfter,
                description: transaction.description,
                accountNumber: transaction.account?.accountNumber,
                customer: transaction.account?.customer,
                relatedAccountNumber: transaction.relatedAccount?.accountNumber || null,
                performedBy: transaction.performedBy
            }
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to generate transaction receipt"
        });
    }
};

exports.monitorTransactions = async (req, res) => {
    try {
        const threshold = Math.max(0, Number(req.query.minAmount || 5000));
        const hours = Math.max(1, Number(req.query.hours || 24));
        const since = new Date(Date.now() - hours * 60 * 60 * 1000);

        const [flaggedTransactions, volumeStats] = await Promise.all([
            Transaction.find({
                amount: { $gte: threshold },
                createdAt: { $gte: since }
            })
                .sort({ amount: -1, createdAt: -1 })
                .limit(50)
                .populate({
                    path: "account",
                    select: "accountNumber accountType customer",
                    populate: { path: "customer", select: "name email" }
                })
                .populate("relatedAccount", "accountNumber"),
            Transaction.aggregate([
                { $match: { createdAt: { $gte: since } } },
                {
                    $group: {
                        _id: "$type",
                        count: { $sum: 1 },
                        totalAmount: { $sum: "$amount" }
                    }
                }
            ])
        ]);

        res.status(200).json({
            threshold,
            windowHours: hours,
            flaggedCount: flaggedTransactions.length,
            flaggedTransactions,
            volumeStats
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to monitor transactions"
        });
    }
};
