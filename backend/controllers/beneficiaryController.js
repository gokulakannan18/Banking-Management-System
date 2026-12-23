const mongoose = require("mongoose");
const Beneficiary = require("../models/Beneficiary");
const BankAccount = require("../models/BankAccount");
const AuditLog = require("../models/AuditLog");

exports.addBeneficiary = async (req, res) => {
    try {
        const { name, accountNumber, bankName = "Northstar Bank", nickname = "" } = req.body;

        if (!name || !accountNumber) {
            return res.status(400).json({
                message: "Beneficiary name and accountNumber are required"
            });
        }

        const normalizedAccountNumber = String(accountNumber).trim().toUpperCase();

        const existing = await Beneficiary.findOne({
            customer: req.user._id,
            accountNumber: normalizedAccountNumber
        });

        if (existing) {
            return res.status(409).json({
                message: "This account is already saved in your beneficiaries"
            });
        }

        const internalAccount = await BankAccount.findOne({ accountNumber: normalizedAccountNumber });
        if (internalAccount && String(internalAccount.customer) === String(req.user._id)) {
            return res.status(400).json({
                message: "You cannot add your own account as a beneficiary"
            });
        }

        const beneficiary = await Beneficiary.create({
            customer: req.user._id,
            name: String(name).trim(),
            accountNumber: normalizedAccountNumber,
            bankName: String(bankName).trim() || "Northstar Bank",
            nickname: String(nickname).trim(),
            linkedAccount: internalAccount ? internalAccount._id : null
        });

        await AuditLog.create({
            action: "BENEFICIARY_ADDED",
            actor: req.user._id,
            targetUser: req.user._id,
            details: {
                beneficiaryId: beneficiary._id,
                accountNumber: beneficiary.accountNumber
            }
        });

        res.status(201).json({
            message: "Beneficiary added successfully",
            beneficiary
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to add beneficiary"
        });
    }
};

exports.listBeneficiaries = async (req, res) => {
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

        const beneficiaries = await Beneficiary.find(filter)
            .sort({ createdAt: -1 })
            .populate("linkedAccount", "accountNumber accountType currency status");

        res.status(200).json({
            count: beneficiaries.length,
            beneficiaries
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve beneficiaries"
        });
    }
};

exports.updateBeneficiary = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, nickname, bankName } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: "Invalid beneficiary ID" });
        }

        const beneficiary = await Beneficiary.findById(id);
        if (!beneficiary) {
            return res.status(404).json({ message: "Beneficiary not found" });
        }

        if (String(beneficiary.customer) !== String(req.user._id)) {
            return res.status(403).json({
                message: "You do not have permission to modify this beneficiary"
            });
        }

        if (name !== undefined && String(name).trim()) {
            beneficiary.name = String(name).trim();
        }
        if (nickname !== undefined) {
            beneficiary.nickname = String(nickname).trim();
        }
        if (bankName !== undefined && String(bankName).trim()) {
            beneficiary.bankName = String(bankName).trim();
        }

        await beneficiary.save();

        await AuditLog.create({
            action: "BENEFICIARY_UPDATED",
            actor: req.user._id,
            targetUser: req.user._id,
            details: { beneficiaryId: beneficiary._id }
        });

        res.status(200).json({
            message: "Beneficiary updated successfully",
            beneficiary
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to update beneficiary"
        });
    }
};

exports.deleteBeneficiary = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: "Invalid beneficiary ID" });
        }

        const beneficiary = await Beneficiary.findById(id);
        if (!beneficiary) {
            return res.status(404).json({ message: "Beneficiary not found" });
        }

        if (req.user.role === "customer" && String(beneficiary.customer) !== String(req.user._id)) {
            return res.status(403).json({
                message: "You do not have permission to delete this beneficiary"
            });
        }

        await Beneficiary.deleteOne({ _id: beneficiary._id });

        await AuditLog.create({
            action: "BENEFICIARY_REMOVED",
            actor: req.user._id,
            targetUser: beneficiary.customer,
            details: {
                beneficiaryId: beneficiary._id,
                accountNumber: beneficiary.accountNumber
            }
        });

        res.status(200).json({
            message: "Beneficiary deleted successfully"
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to delete beneficiary"
        });
    }
};
