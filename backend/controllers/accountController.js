const mongoose = require("mongoose");
const User = require("../models/User");
const BankAccount = require("../models/BankAccount");
const { ACCOUNT_TYPES, ACCOUNT_STATUSES } = require("../models/BankAccount");
const Transaction = require("../models/Transaction");
const AuditLog = require("../models/AuditLog");
const { generateUniqueAccountNumber } = require("../utils/accountNumber");
const { generateTransactionRef, findAuthorizedAccount } = require("../utils/accountHelpers");
const { notifyUser } = require("../utils/notificationService");
const { formatStatementCsv, formatStatementText } = require("../utils/statementFormatter");

exports.createAccount = async (req, res) => {
    try {
        const {
            accountType,
            initialDeposit = 0,
            currency = "USD",
            branchName,
            customerId,
            dailyTransactionLimit,
            dailyTransferLimit
        } = req.body;

        if (!accountType || !ACCOUNT_TYPES.includes(accountType)) {
            return res.status(400).json({
                message: `accountType must be one of: ${ACCOUNT_TYPES.join(", ")}`
            });
        }

        const parsedDeposit = Number(initialDeposit);
        const depositAmount = Math.round(parsedDeposit * 100) / 100;
        if (!Number.isFinite(parsedDeposit) || depositAmount < 0) {
            return res.status(400).json({
                message: "initialDeposit must be a non-negative number"
            });
        }

        const isCustomerSelfRequest = req.user.role === "customer";
        let targetCustomerId = req.user._id;

        if (!isCustomerSelfRequest) {
            if (!customerId || !mongoose.isValidObjectId(customerId)) {
                return res.status(400).json({
                    message: "A valid customerId is required when staff opens an account"
                });
            }

            const customer = await User.findOne({ _id: customerId, role: "customer" });
            if (!customer) {
                return res.status(404).json({
                    message: "Customer not found"
                });
            }

            if (customer.isActive === false) {
                return res.status(400).json({
                    message: "Cannot open an account for a deactivated customer"
                });
            }

            targetCustomerId = customer._id;
        }

        const accountNumber = await generateUniqueAccountNumber();

        const accountData = {
            accountNumber,
            customer: targetCustomerId,
            accountType,
            balance: depositAmount,
            currency: String(currency).toUpperCase().trim() || "USD",
            status: isCustomerSelfRequest ? "pending" : "active",
            branchName: branchName ? String(branchName).trim() : "Main Branch",
            openedBy: req.user._id
        };

        if (!isCustomerSelfRequest && dailyTransactionLimit !== undefined) {
            const parsedDaily = Number(dailyTransactionLimit);
            if (!Number.isFinite(parsedDaily) || parsedDaily < 0) {
                return res.status(400).json({ message: "dailyTransactionLimit must be a non-negative number" });
            }
            accountData.dailyTransactionLimit = parsedDaily;
        }

        if (!isCustomerSelfRequest && dailyTransferLimit !== undefined) {
            const parsedTransfer = Number(dailyTransferLimit);
            if (!Number.isFinite(parsedTransfer) || parsedTransfer < 0) {
                return res.status(400).json({ message: "dailyTransferLimit must be a non-negative number" });
            }
            accountData.dailyTransferLimit = parsedTransfer;
        }

        const account = await BankAccount.create(accountData);

        if (depositAmount > 0) {
            await Transaction.create({
                referenceId: generateTransactionRef(),
                account: account._id,
                type: "deposit",
                direction: "credit",
                amount: depositAmount,
                balanceAfter: account.balance,
                currency: account.currency,
                description: "Initial opening deposit",
                performedBy: req.user._id
            });
        }

        await AuditLog.create({
            action: "ACCOUNT_CREATED",
            actor: req.user._id,
            targetUser: targetCustomerId,
            details: {
                accountId: account._id,
                accountNumber: account.accountNumber,
                accountType: account.accountType,
                status: account.status
            }
        });

        await notifyUser({
            userId: targetCustomerId,
            title: "Bank Account Update",
            message: isCustomerSelfRequest
                ? `Your ${account.accountType} account application (${account.accountNumber}) is pending approval.`
                : `Your ${account.accountType} account (${account.accountNumber}) has been opened and is now active.`,
            type: "account",
            metadata: { accountId: account._id, accountNumber: account.accountNumber }
        });

        res.status(201).json({
            message: isCustomerSelfRequest
                ? "Bank account application submitted and pending staff approval"
                : "Bank account created successfully",
            account
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to create bank account"
        });
    }
};

exports.listAccounts = async (req, res) => {
    try {
        const filter = {};

        if (req.user.role === "customer") {
            filter.customer = req.user._id;
        } else if (req.query.customerId) {
            if (!mongoose.isValidObjectId(req.query.customerId)) {
                return res.status(400).json({
                    message: "Invalid customerId filter"
                });
            }
            filter.customer = req.query.customerId;
        }

        if (req.query.status) {
            if (!ACCOUNT_STATUSES.includes(req.query.status)) {
                return res.status(400).json({
                    message: `status must be one of: ${ACCOUNT_STATUSES.join(", ")}`
                });
            }
            filter.status = req.query.status;
        }

        if (req.query.accountType) {
            if (!ACCOUNT_TYPES.includes(req.query.accountType)) {
                return res.status(400).json({
                    message: `accountType must be one of: ${ACCOUNT_TYPES.join(", ")}`
                });
            }
            filter.accountType = req.query.accountType;
        }

        const accounts = await BankAccount.find(filter)
            .sort({ createdAt: -1 })
            .populate("customer", "name email")
            .populate("openedBy", "name email role");

        res.status(200).json({
            count: accounts.length,
            accounts
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve bank accounts"
        });
    }
};

exports.getAccountById = async (req, res) => {
    try {
        const result = await findAuthorizedAccount(req.params.id, req.user);
        if (result.errorStatus) {
            return res.status(result.errorStatus).json({
                message: result.errorMessage
            });
        }

        res.status(200).json({
            account: result.account
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve bank account"
        });
    }
};

exports.getAccountBalance = async (req, res) => {
    try {
        const result = await findAuthorizedAccount(req.params.id, req.user);
        if (result.errorStatus) {
            return res.status(result.errorStatus).json({
                message: result.errorMessage
            });
        }

        const { account } = result;
        res.status(200).json({
            accountId: account._id,
            accountNumber: account.accountNumber,
            accountType: account.accountType,
            balance: account.balance,
            currency: account.currency,
            status: account.status,
            dailyTransactionLimit: account.dailyTransactionLimit,
            dailyTransferLimit: account.dailyTransferLimit
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve account balance"
        });
    }
};

exports.updateAccountStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid account ID"
            });
        }

        if (!["active", "frozen", "closed"].includes(status)) {
            return res.status(400).json({
                message: "status must be active, frozen, or closed"
            });
        }

        const account = await BankAccount.findById(id);
        if (!account) {
            return res.status(404).json({
                message: "Bank account not found"
            });
        }

        if (account.status === "closed") {
            return res.status(400).json({
                message: "Closed accounts cannot be modified"
            });
        }

        if (status === "closed" && account.status !== "pending" && account.balance > 0) {
            return res.status(400).json({
                message: "Account balance must be 0 before closing"
            });
        }

        const previousStatus = account.status;
        account.status = status;
        if (status === "closed" && previousStatus === "pending") {
            account.balance = 0;
        }
        await account.save();

        await AuditLog.create({
            action: "ACCOUNT_STATUS_UPDATED",
            actor: req.user._id,
            targetUser: account.customer,
            details: {
                accountId: account._id,
                accountNumber: account.accountNumber,
                previousStatus,
                newStatus: status
            }
        });

        await notifyUser({
            userId: account.customer,
            title: "Account Status Changed",
            message: `Your account ${account.accountNumber} status changed from ${previousStatus} to ${status}.`,
            type: "account",
            metadata: { accountId: account._id, status }
        });

        res.status(200).json({
            message: `Account status updated to ${status}`,
            account
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to update account status"
        });
    }
};

exports.updateAccountLimits = async (req, res) => {
    try {
        const { id } = req.params;
        const { dailyTransactionLimit, dailyTransferLimit } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: "Invalid account ID" });
        }

        if (dailyTransactionLimit === undefined && dailyTransferLimit === undefined) {
            return res.status(400).json({
                message: "Provide dailyTransactionLimit or dailyTransferLimit"
            });
        }

        const account = await BankAccount.findById(id);
        if (!account) {
            return res.status(404).json({ message: "Bank account not found" });
        }

        if (dailyTransactionLimit !== undefined) {
            const parsedDaily = Number(dailyTransactionLimit);
            if (!Number.isFinite(parsedDaily) || parsedDaily < 0) {
                return res.status(400).json({ message: "dailyTransactionLimit must be a non-negative number" });
            }
            account.dailyTransactionLimit = parsedDaily;
        }

        if (dailyTransferLimit !== undefined) {
            const parsedTransfer = Number(dailyTransferLimit);
            if (!Number.isFinite(parsedTransfer) || parsedTransfer < 0) {
                return res.status(400).json({ message: "dailyTransferLimit must be a non-negative number" });
            }
            account.dailyTransferLimit = parsedTransfer;
        }

        await account.save();

        await AuditLog.create({
            action: "LIMITS_UPDATED",
            actor: req.user._id,
            targetUser: account.customer,
            details: {
                accountId: account._id,
                accountNumber: account.accountNumber,
                dailyTransactionLimit: account.dailyTransactionLimit,
                dailyTransferLimit: account.dailyTransferLimit
            }
        });

        res.status(200).json({
            message: "Account transaction limits updated successfully",
            account
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to update account limits"
        });
    }
};

exports.getAccountStatement = async (req, res) => {
    try {
        const result = await findAuthorizedAccount(req.params.id, req.user);
        if (result.errorStatus) {
            return res.status(result.errorStatus).json({
                message: result.errorMessage
            });
        }

        const { account } = result;
        const filter = { account: account._id };

        if (req.query.startDate || req.query.endDate) {
            filter.createdAt = {};
            if (req.query.startDate) {
                const start = new Date(req.query.startDate);
                if (Number.isNaN(start.getTime())) {
                    return res.status(400).json({ message: "Invalid startDate" });
                }
                filter.createdAt.$gte = start;
            }
            if (req.query.endDate) {
                const end = new Date(req.query.endDate);
                if (Number.isNaN(end.getTime())) {
                    return res.status(400).json({ message: "Invalid endDate" });
                }
                end.setHours(23, 59, 59, 999);
                filter.createdAt.$lte = end;
            }
        }

        const transactions = await Transaction.find(filter)
            .sort({ createdAt: -1 })
            .populate("relatedAccount", "accountNumber accountType")
            .lean();

        const summary = transactions.reduce(
            (acc, tx) => {
                if (tx.direction === "credit") {
                    acc.totalCredits += tx.amount;
                } else {
                    acc.totalDebits += tx.amount;
                }
                return acc;
            },
            { totalCredits: 0, totalDebits: 0 }
        );

        const format = String(req.query.format || "json").toLowerCase();

        if (format === "csv") {
            const csv = formatStatementCsv(account, summary, transactions);
            res.setHeader("Content-Type", "text/csv; charset=utf-8");
            res.setHeader("Content-Disposition", `attachment; filename="statement-${account.accountNumber}.csv"`);
            return res.status(200).send(csv);
        }

        if (format === "txt") {
            const text = formatStatementText(account, summary, transactions);
            res.setHeader("Content-Type", "text/plain; charset=utf-8");
            res.setHeader("Content-Disposition", `attachment; filename="statement-${account.accountNumber}.txt"`);
            return res.status(200).send(text);
        }

        res.status(200).json({
            generatedAt: new Date().toISOString(),
            account: {
                id: account._id,
                accountNumber: account.accountNumber,
                accountType: account.accountType,
                balance: account.balance,
                currency: account.currency,
                status: account.status,
                customer: account.customer
            },
            summary: {
                totalCredits: Math.round(summary.totalCredits * 100) / 100,
                totalDebits: Math.round(summary.totalDebits * 100) / 100,
                transactionCount: transactions.length
            },
            transactions
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to generate account statement"
        });
    }
};
