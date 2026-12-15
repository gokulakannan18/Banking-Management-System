const mongoose = require("mongoose");
const User = require("../models/User");
const BankAccount = require("../models/BankAccount");
const { ACCOUNT_TYPES, ACCOUNT_STATUSES } = require("../models/BankAccount");
const AuditLog = require("../models/AuditLog");
const { generateUniqueAccountNumber } = require("../utils/accountNumber");

exports.createAccount = async (req, res) => {
    try {
        const { accountType, initialDeposit = 0, currency = "USD", branchName, customerId } = req.body;

        if (!accountType || !ACCOUNT_TYPES.includes(accountType)) {
            return res.status(400).json({
                message: `accountType must be one of: ${ACCOUNT_TYPES.join(", ")}`
            });
        }

        const depositAmount = Number(initialDeposit);
        if (Number.isNaN(depositAmount) || depositAmount < 0) {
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

            if (!customer.isActive) {
                return res.status(400).json({
                    message: "Cannot open an account for a deactivated customer"
                });
            }

            targetCustomerId = customer._id;
        }

        const accountNumber = await generateUniqueAccountNumber();

        const account = await BankAccount.create({
            accountNumber,
            customer: targetCustomerId,
            accountType,
            balance: depositAmount,
            currency: String(currency).toUpperCase().trim() || "USD",
            status: isCustomerSelfRequest ? "pending" : "active",
            branchName: branchName ? String(branchName).trim() : "Main Branch",
            openedBy: req.user._id
        });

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
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid account ID"
            });
        }

        const account = await BankAccount.findById(id)
            .populate("customer", "name email")
            .populate("openedBy", "name email role");

        if (!account) {
            return res.status(404).json({
                message: "Bank account not found"
            });
        }

        if (req.user.role === "customer" && String(account.customer._id) !== String(req.user._id)) {
            return res.status(403).json({
                message: "You do not have permission to access this account"
            });
        }

        res.status(200).json({
            account
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve bank account"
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

        if (status === "closed" && account.balance > 0) {
            return res.status(400).json({
                message: "Account balance must be 0 before closing"
            });
        }

        const previousStatus = account.status;
        account.status = status;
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
