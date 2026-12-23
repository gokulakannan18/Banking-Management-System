const mongoose = require("mongoose");
const BankAccount = require("../models/BankAccount");
const FixedDeposit = require("../models/FixedDeposit");
const { FD_STATUSES } = require("../models/FixedDeposit");
const Transaction = require("../models/Transaction");
const AuditLog = require("../models/AuditLog");
const { generateTransactionRef, findAuthorizedAccount } = require("../utils/accountHelpers");
const { generateCode } = require("../utils/statementFormatter");
const { notifyUser } = require("../utils/notificationService");

function getFdRate(tenureMonths) {
    if (tenureMonths >= 36) return 7.5;
    if (tenureMonths >= 12) return 6.75;
    return 5.5;
}

exports.createFixedDeposit = async (req, res) => {
    try {
        const { sourceAccountId, principalAmount, tenureMonths } = req.body;

        const principal = Math.round(Number(principalAmount) * 100) / 100;
        const months = Number(tenureMonths);

        if (!Number.isFinite(principal) || principal < 100) {
            return res.status(400).json({ message: "principalAmount must be at least 100" });
        }

        if (!Number.isInteger(months) || months < 1 || months > 120) {
            return res.status(400).json({ message: "tenureMonths must be an integer between 1 and 120" });
        }

        const sourceResult = await findAuthorizedAccount(sourceAccountId, req.user);
        if (sourceResult.errorStatus) {
            return res.status(sourceResult.errorStatus).json({ message: sourceResult.errorMessage });
        }

        const sourceAccount = sourceResult.account;
        if (sourceAccount.status !== "active") {
            return res.status(400).json({ message: "Source account must be active" });
        }

        const debitedAccount = await BankAccount.findOneAndUpdate(
            { _id: sourceAccount._id, status: "active", balance: { $gte: principal } },
            { $inc: { balance: -principal } },
            { returnDocument: "after" }
        );

        if (!debitedAccount) {
            return res.status(400).json({ message: "Insufficient balance in source account" });
        }

        const interestRate = getFdRate(months);
        const maturityAmount = Math.round(principal * (1 + (interestRate / 100) * (months / 12)) * 100) / 100;
        const maturityDate = new Date();
        maturityDate.setMonth(maturityDate.getMonth() + months);

        const fd = await FixedDeposit.create({
            fdNumber: generateCode("FD"),
            customer: sourceAccount.customer._id,
            sourceAccount: debitedAccount._id,
            principalAmount: principal,
            interestRate,
            tenureMonths: months,
            maturityAmount,
            maturityDate,
            currency: debitedAccount.currency,
            status: "active",
            openedBy: req.user._id
        });

        await Transaction.create({
            referenceId: generateTransactionRef(),
            account: debitedAccount._id,
            type: "withdrawal",
            direction: "debit",
            amount: principal,
            balanceAfter: Math.round(debitedAccount.balance * 100) / 100,
            currency: debitedAccount.currency,
            description: `Fixed deposit opened (${fd.fdNumber})`,
            performedBy: req.user._id
        });

        await AuditLog.create({
            action: "FD_CREATED",
            actor: req.user._id,
            targetUser: fd.customer,
            details: {
                fdId: fd._id,
                fdNumber: fd.fdNumber,
                principalAmount: principal,
                tenureMonths: months,
                maturityAmount
            }
        });

        await notifyUser({
            userId: fd.customer,
            title: "Fixed Deposit Opened",
            message: `Fixed deposit ${fd.fdNumber} for ${fd.currency} ${principal.toFixed(2)} (${interestRate}% p.a., ${months} months) is now active.`,
            type: "fixed_deposit",
            metadata: { fdId: fd._id, fdNumber: fd.fdNumber }
        });

        res.status(201).json({
            message: "Fixed deposit created successfully",
            fixedDeposit: fd
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to create fixed deposit"
        });
    }
};

exports.listFixedDeposits = async (req, res) => {
    try {
        const filter = {};

        if (req.user.role === "customer") {
            filter.customer = req.user._id;
        } else if (req.query.customerId) {
            if (!mongoose.isValidObjectId(req.query.customerId)) {
                return res.status(400).json({ message: "Invalid customerId filter" });
            }
            filter.customer = req.query.customerId;
        }

        if (req.query.status) {
            if (!FD_STATUSES.includes(req.query.status)) {
                return res.status(400).json({ message: `status must be one of: ${FD_STATUSES.join(", ")}` });
            }
            filter.status = req.query.status;
        }

        const fixedDeposits = await FixedDeposit.find(filter)
            .sort({ createdAt: -1 })
            .populate("customer", "name email")
            .populate("sourceAccount", "accountNumber accountType currency");

        res.status(200).json({
            count: fixedDeposits.length,
            fixedDeposits
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve fixed deposits"
        });
    }
};

exports.getFixedDepositById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: "Invalid fixed deposit ID" });
        }

        const fd = await FixedDeposit.findById(id)
            .populate("customer", "name email")
            .populate("sourceAccount", "accountNumber accountType currency");

        if (!fd) {
            return res.status(404).json({ message: "Fixed deposit not found" });
        }

        if (req.user.role === "customer" && String(fd.customer._id) !== String(req.user._id)) {
            return res.status(403).json({ message: "You do not have permission to view this fixed deposit" });
        }

        res.status(200).json({ fixedDeposit: fd });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve fixed deposit"
        });
    }
};

exports.closeFixedDeposit = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: "Invalid fixed deposit ID" });
        }

        const fd = await FixedDeposit.findById(id);
        if (!fd) {
            return res.status(404).json({ message: "Fixed deposit not found" });
        }

        if (req.user.role === "customer" && String(fd.customer) !== String(req.user._id)) {
            return res.status(403).json({ message: "You do not have permission to close this fixed deposit" });
        }

        if (fd.status !== "active") {
            return res.status(400).json({ message: "Fixed deposit is already closed" });
        }

        const now = new Date();
        const isMatured = now >= fd.maturityDate;
        const payoutAmount = isMatured ? fd.maturityAmount : fd.principalAmount;
        const nextStatus = isMatured ? "matured" : "closed_early";

        const creditedAccount = await BankAccount.findOneAndUpdate(
            { _id: fd.sourceAccount, status: "active" },
            { $inc: { balance: payoutAmount } },
            { returnDocument: "after" }
        );

        if (!creditedAccount) {
            return res.status(400).json({
                message: "Source bank account must be active to receive payout"
            });
        }

        fd.status = nextStatus;
        fd.payoutAmount = payoutAmount;
        fd.closedAt = now;
        await fd.save();

        await Transaction.create({
            referenceId: generateTransactionRef(),
            account: creditedAccount._id,
            type: "deposit",
            direction: "credit",
            amount: payoutAmount,
            balanceAfter: Math.round(creditedAccount.balance * 100) / 100,
            currency: creditedAccount.currency,
            description: `Fixed deposit ${isMatured ? "maturity" : "early closure"} (${fd.fdNumber})`,
            performedBy: req.user._id
        });

        await AuditLog.create({
            action: "FD_CLOSED",
            actor: req.user._id,
            targetUser: fd.customer,
            details: {
                fdId: fd._id,
                fdNumber: fd.fdNumber,
                status: nextStatus,
                payoutAmount
            }
        });

        await notifyUser({
            userId: fd.customer,
            title: "Fixed Deposit Closed",
            message: `Fixed deposit ${fd.fdNumber} (${nextStatus}) paid out ${fd.currency} ${payoutAmount.toFixed(2)} to account ${creditedAccount.accountNumber}.`,
            type: "fixed_deposit",
            metadata: { fdId: fd._id, payoutAmount }
        });

        res.status(200).json({
            message: `Fixed deposit ${isMatured ? "matured" : "closed early"} and credited to account`,
            fixedDeposit: fd
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to close fixed deposit"
        });
    }
};
