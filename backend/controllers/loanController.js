const mongoose = require("mongoose");
const BankAccount = require("../models/BankAccount");
const Loan = require("../models/Loan");
const { LOAN_TYPES, LOAN_STATUSES } = require("../models/Loan");
const Transaction = require("../models/Transaction");
const AuditLog = require("../models/AuditLog");
const { generateTransactionRef, findAuthorizedAccount } = require("../utils/accountHelpers");
const { generateCode } = require("../utils/statementFormatter");
const { notifyUser } = require("../utils/notificationService");

const DEFAULT_RATES = {
    personal: 11.5,
    home: 8.2,
    auto: 9.5,
    education: 7.5,
    business: 12.0
};

function calculateLoanTerms(principal, annualRatePercent, tenureMonths) {
    const monthlyRate = annualRatePercent / 12 / 100;
    let monthlyEmi;

    if (monthlyRate === 0) {
        monthlyEmi = principal / tenureMonths;
    } else {
        const factor = Math.pow(1 + monthlyRate, tenureMonths);
        monthlyEmi = (principal * monthlyRate * factor) / (factor - 1);
    }

    const roundedEmi = Math.round(monthlyEmi * 100) / 100;
    const totalPayable = Math.round(roundedEmi * tenureMonths * 100) / 100;

    return { monthlyEmi: roundedEmi, totalPayable };
}

exports.applyForLoan = async (req, res) => {
    try {
        const { linkedAccountId, loanType, principalAmount, tenureMonths, purpose = "" } = req.body;

        if (!LOAN_TYPES.includes(loanType)) {
            return res.status(400).json({
                message: `loanType must be one of: ${LOAN_TYPES.join(", ")}`
            });
        }

        const principal = Math.round(Number(principalAmount) * 100) / 100;
        const months = Number(tenureMonths);

        if (!Number.isFinite(principal) || principal < 100) {
            return res.status(400).json({ message: "principalAmount must be at least 100" });
        }

        if (!Number.isInteger(months) || months < 1 || months > 360) {
            return res.status(400).json({ message: "tenureMonths must be an integer between 1 and 360" });
        }

        const accountResult = await findAuthorizedAccount(linkedAccountId, req.user);
        if (accountResult.errorStatus) {
            return res.status(accountResult.errorStatus).json({ message: accountResult.errorMessage });
        }

        if (accountResult.account.status !== "active") {
            return res.status(400).json({ message: "Linked bank account must be active" });
        }

        const interestRate = DEFAULT_RATES[loanType];
        const { monthlyEmi, totalPayable } = calculateLoanTerms(principal, interestRate, months);

        const loan = await Loan.create({
            loanNumber: generateCode("LN"),
            customer: accountResult.account.customer._id,
            linkedAccount: accountResult.account._id,
            loanType,
            principalAmount: principal,
            interestRate,
            tenureMonths: months,
            monthlyEmi,
            totalPayable,
            amountPaid: 0,
            remainingBalance: totalPayable,
            purpose: String(purpose).trim(),
            status: "pending"
        });

        await AuditLog.create({
            action: "LOAN_APPLIED",
            actor: req.user._id,
            targetUser: loan.customer,
            details: {
                loanId: loan._id,
                loanNumber: loan.loanNumber,
                loanType,
                principalAmount: principal
            }
        });

        await notifyUser({
            userId: loan.customer,
            title: "Loan Application Submitted",
            message: `Your ${loanType} loan application (${loan.loanNumber}) for ${accountResult.account.currency} ${principal.toFixed(2)} is pending review.`,
            type: "loan",
            metadata: { loanId: loan._id, loanNumber: loan.loanNumber }
        });

        res.status(201).json({
            message: "Loan application submitted successfully",
            loan
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to submit loan application"
        });
    }
};

exports.listLoans = async (req, res) => {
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
            if (!LOAN_STATUSES.includes(req.query.status)) {
                return res.status(400).json({ message: `status must be one of: ${LOAN_STATUSES.join(", ")}` });
            }
            filter.status = req.query.status;
        }

        if (req.query.loanType) {
            if (!LOAN_TYPES.includes(req.query.loanType)) {
                return res.status(400).json({ message: `loanType must be one of: ${LOAN_TYPES.join(", ")}` });
            }
            filter.loanType = req.query.loanType;
        }

        const loans = await Loan.find(filter)
            .sort({ createdAt: -1 })
            .populate("customer", "name email")
            .populate("linkedAccount", "accountNumber accountType currency")
            .populate("reviewedBy", "name email role");

        res.status(200).json({
            count: loans.length,
            loans
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve loans"
        });
    }
};

exports.getLoanById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: "Invalid loan ID" });
        }

        const loan = await Loan.findById(id)
            .populate("customer", "name email")
            .populate("linkedAccount", "accountNumber accountType currency balance")
            .populate("reviewedBy", "name email role");

        if (!loan) {
            return res.status(404).json({ message: "Loan not found" });
        }

        if (req.user.role === "customer" && String(loan.customer._id) !== String(req.user._id)) {
            return res.status(403).json({ message: "You do not have permission to view this loan" });
        }

        res.status(200).json({ loan });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve loan details"
        });
    }
};

exports.reviewLoan = async (req, res) => {
    try {
        const { id } = req.params;
        const { decision, reviewNotes = "" } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: "Invalid loan ID" });
        }

        if (!["approved", "rejected"].includes(decision)) {
            return res.status(400).json({ message: "decision must be approved or rejected" });
        }

        const loan = await Loan.findById(id);
        if (!loan) {
            return res.status(404).json({ message: "Loan not found" });
        }

        if (loan.status !== "pending") {
            return res.status(400).json({ message: "Only pending loans can be reviewed" });
        }

        loan.reviewedBy = req.user._id;
        loan.reviewNotes = String(reviewNotes).trim();
        loan.reviewedAt = new Date();

        if (decision === "rejected") {
            loan.status = "rejected";
            await loan.save();
        } else {
            const creditedAccount = await BankAccount.findOneAndUpdate(
                { _id: loan.linkedAccount, status: "active" },
                { $inc: { balance: loan.principalAmount } },
                { returnDocument: "after" }
            );

            if (!creditedAccount) {
                return res.status(400).json({
                    message: "Linked bank account must be active to disburse loan"
                });
            }

            loan.status = "active";
            loan.disbursedAt = new Date();
            await loan.save();

            await Transaction.create({
                referenceId: generateTransactionRef(),
                account: creditedAccount._id,
                type: "deposit",
                direction: "credit",
                amount: loan.principalAmount,
                balanceAfter: Math.round(creditedAccount.balance * 100) / 100,
                currency: creditedAccount.currency,
                description: `Loan disbursement (${loan.loanNumber})`,
                performedBy: req.user._id
            });
        }

        await AuditLog.create({
            action: "LOAN_REVIEWED",
            actor: req.user._id,
            targetUser: loan.customer,
            details: {
                loanId: loan._id,
                loanNumber: loan.loanNumber,
                decision,
                status: loan.status
            }
        });

        await notifyUser({
            userId: loan.customer,
            title: `Loan ${decision === "approved" ? "Approved & Disbursed" : "Rejected"}`,
            message: decision === "approved"
                ? `Your loan ${loan.loanNumber} (${loan.principalAmount.toFixed(2)}) has been approved and credited to your linked account.`
                : `Your loan ${loan.loanNumber} was rejected.${loan.reviewNotes ? " Note: " + loan.reviewNotes : ""}`,
            type: "loan",
            metadata: { loanId: loan._id, status: loan.status }
        });

        res.status(200).json({
            message: `Loan ${decision} successfully`,
            loan
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to review loan"
        });
    }
};

exports.repayLoan = async (req, res) => {
    try {
        const { id } = req.params;
        const rawAmount = req.body.amount;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: "Invalid loan ID" });
        }

        const loan = await Loan.findById(id);
        if (!loan) {
            return res.status(404).json({ message: "Loan not found" });
        }

        if (req.user.role === "customer" && String(loan.customer) !== String(req.user._id)) {
            return res.status(403).json({ message: "You do not have permission to repay this loan" });
        }

        if (loan.status !== "active") {
            return res.status(400).json({ message: "Only active loans can be repaid" });
        }

        const requestedAmount = rawAmount !== undefined
            ? Math.round(Number(rawAmount) * 100) / 100
            : Math.min(loan.monthlyEmi, loan.remainingBalance);

        if (!Number.isFinite(requestedAmount) || requestedAmount < 0.01) {
            return res.status(400).json({ message: "Repayment amount must be at least 0.01" });
        }

        const paymentAmount = Math.min(requestedAmount, loan.remainingBalance);

        const debitedAccount = await BankAccount.findOneAndUpdate(
            { _id: loan.linkedAccount, status: "active", balance: { $gte: paymentAmount } },
            { $inc: { balance: -paymentAmount } },
            { returnDocument: "after" }
        );

        if (!debitedAccount) {
            return res.status(400).json({
                message: "Insufficient balance in linked active account"
            });
        }

        loan.amountPaid = Math.round((loan.amountPaid + paymentAmount) * 100) / 100;
        loan.remainingBalance = Math.max(0, Math.round((loan.remainingBalance - paymentAmount) * 100) / 100);
        if (loan.remainingBalance === 0) {
            loan.status = "closed";
        }
        await loan.save();

        await Transaction.create({
            referenceId: generateTransactionRef(),
            account: debitedAccount._id,
            type: "withdrawal",
            direction: "debit",
            amount: paymentAmount,
            balanceAfter: Math.round(debitedAccount.balance * 100) / 100,
            currency: debitedAccount.currency,
            description: `Loan repayment (${loan.loanNumber})`,
            performedBy: req.user._id
        });

        await AuditLog.create({
            action: "LOAN_REPAID",
            actor: req.user._id,
            targetUser: loan.customer,
            details: {
                loanId: loan._id,
                loanNumber: loan.loanNumber,
                paymentAmount,
                remainingBalance: loan.remainingBalance
            }
        });

        await notifyUser({
            userId: loan.customer,
            title: "Loan Repayment Processed",
            message: `Payment of ${debitedAccount.currency} ${paymentAmount.toFixed(2)} received for loan ${loan.loanNumber}. Remaining balance: ${debitedAccount.currency} ${loan.remainingBalance.toFixed(2)}.`,
            type: "loan",
            metadata: { loanId: loan._id, remainingBalance: loan.remainingBalance }
        });

        res.status(200).json({
            message: loan.status === "closed" ? "Loan fully repaid and closed" : "Loan repayment successful",
            loan
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to process loan repayment"
        });
    }
};
