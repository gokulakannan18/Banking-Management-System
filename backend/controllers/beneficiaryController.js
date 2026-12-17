const mongoose = require("mongoose");
const User = require("../models/User");
const BankAccount = require("../models/BankAccount");
const Beneficiary = require("../models/Beneficiary");
const AuditLog = require("../models/AuditLog");

async function resolveActiveBankAccount(rawAccountNumber) {
    const accountNumber = String(rawAccountNumber || "").trim().toUpperCase();
    if (!accountNumber) {
        return { errorStatus: 400, errorMessage: "Account number is required" };
    }

    const bankAccount = await BankAccount.findOne({ accountNumber }).populate("customer", "name email isActive");
    if (!bankAccount) {
        return { errorStatus: 404, errorMessage: "Destination bank account not found" };
    }

    if (bankAccount.status !== "active") {
        return { errorStatus: 400, errorMessage: "Beneficiary account must be active" };
    }

    return { bankAccount, accountNumber };
}

exports.listBeneficiaries = async (req, res) => {
    try {
        const filter = {};

        if (req.user.role === "customer") {
            filter.owner = req.user._id;
        } else if (req.query.customerId) {
            if (!mongoose.isValidObjectId(req.query.customerId)) {
                return res.status(400).json({ message: "Invalid customerId filter" });
            }
            filter.owner = req.query.customerId;
        }

        if (req.query.favorite === "true") {
            filter.isFavorite = true;
        }

        if (req.query.search) {
            const safeSearch = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const pattern = new RegExp(safeSearch, "i");
            filter.$or = [
                { nickname: pattern },
                { accountNumber: pattern },
                { recipientName: pattern }
            ];
        }

        const beneficiaries = await Beneficiary.find(filter)
            .sort({ isFavorite: -1, createdAt: -1 })
            .populate("bankAccount", "accountNumber accountType currency status branchName");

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

exports.createBeneficiary = async (req, res) => {
    try {
        const { nickname, accountNumber, bankName, isFavorite = false, customerId } = req.body;

        if (!nickname || String(nickname).trim().length < 2) {
            return res.status(400).json({
                message: "Nickname must contain at least 2 characters"
            });
        }

        let ownerId = req.user._id;
        if (req.user.role !== "customer") {
            if (!customerId || !mongoose.isValidObjectId(customerId)) {
                return res.status(400).json({
                    message: "A valid customerId is required when staff adds a beneficiary"
                });
            }
            const customer = await User.findOne({ _id: customerId, role: "customer" });
            if (!customer) {
                return res.status(404).json({ message: "Customer not found" });
            }
            ownerId = customer._id;
        }

        const resolved = await resolveActiveBankAccount(accountNumber);
        if (resolved.errorStatus) {
            return res.status(resolved.errorStatus).json({
                message: resolved.errorMessage
            });
        }

        const existing = await Beneficiary.findOne({
            owner: ownerId,
            accountNumber: resolved.accountNumber
        });
        if (existing) {
            return res.status(409).json({
                message: "This account is already saved in your beneficiaries"
            });
        }

        const beneficiary = await Beneficiary.create({
            owner: ownerId,
            nickname: String(nickname).trim(),
            accountNumber: resolved.accountNumber,
            bankAccount: resolved.bankAccount._id,
            recipientName: resolved.bankAccount.customer?.name || "Account Holder",
            accountType: resolved.bankAccount.accountType,
            currency: resolved.bankAccount.currency,
            bankName: bankName ? String(bankName).trim() : "Northstar Bank",
            isFavorite: Boolean(isFavorite)
        });

        await beneficiary.populate("bankAccount", "accountNumber accountType currency status branchName");

        await AuditLog.create({
            action: "BENEFICIARY_ADDED",
            actor: req.user._id,
            targetUser: ownerId,
            details: {
                beneficiaryId: beneficiary._id,
                accountNumber: beneficiary.accountNumber,
                nickname: beneficiary.nickname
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

exports.updateBeneficiary = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: "Invalid beneficiary ID" });
        }

        const beneficiary = await Beneficiary.findById(id);
        if (!beneficiary) {
            return res.status(404).json({ message: "Beneficiary not found" });
        }

        if (req.user.role === "customer" && String(beneficiary.owner) !== String(req.user._id)) {
            return res.status(403).json({
                message: "You do not have permission to modify this beneficiary"
            });
        }

        const { nickname, accountNumber, bankName, isFavorite } = req.body;

        if (nickname !== undefined) {
            if (String(nickname).trim().length < 2) {
                return res.status(400).json({
                    message: "Nickname must contain at least 2 characters"
                });
            }
            beneficiary.nickname = String(nickname).trim();
        }

        if (bankName !== undefined) {
            beneficiary.bankName = String(bankName).trim() || "Northstar Bank";
        }

        if (isFavorite !== undefined) {
            beneficiary.isFavorite = Boolean(isFavorite);
        }

        if (accountNumber !== undefined) {
            const normalized = String(accountNumber).trim().toUpperCase();
            if (normalized !== beneficiary.accountNumber) {
                const resolved = await resolveActiveBankAccount(normalized);
                if (resolved.errorStatus) {
                    return res.status(resolved.errorStatus).json({
                        message: resolved.errorMessage
                    });
                }

                const duplicate = await Beneficiary.findOne({
                    owner: beneficiary.owner,
                    accountNumber: resolved.accountNumber,
                    _id: { $ne: beneficiary._id }
                });
                if (duplicate) {
                    return res.status(409).json({
                        message: "Another beneficiary already uses this account number"
                    });
                }

                beneficiary.accountNumber = resolved.accountNumber;
                beneficiary.bankAccount = resolved.bankAccount._id;
                beneficiary.recipientName = resolved.bankAccount.customer?.name || "Account Holder";
                beneficiary.accountType = resolved.bankAccount.accountType;
                beneficiary.currency = resolved.bankAccount.currency;
            }
        }

        await beneficiary.save();
        await beneficiary.populate("bankAccount", "accountNumber accountType currency status branchName");

        await AuditLog.create({
            action: "BENEFICIARY_UPDATED",
            actor: req.user._id,
            targetUser: beneficiary.owner,
            details: {
                beneficiaryId: beneficiary._id,
                accountNumber: beneficiary.accountNumber,
                nickname: beneficiary.nickname
            }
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

        if (req.user.role === "customer" && String(beneficiary.owner) !== String(req.user._id)) {
            return res.status(403).json({
                message: "You do not have permission to delete this beneficiary"
            });
        }

        await beneficiary.deleteOne();

        await AuditLog.create({
            action: "BENEFICIARY_DELETED",
            actor: req.user._id,
            targetUser: beneficiary.owner,
            details: {
                beneficiaryId: beneficiary._id,
                accountNumber: beneficiary.accountNumber,
                nickname: beneficiary.nickname
            }
        });

        res.status(200).json({
            message: "Beneficiary removed successfully"
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to delete beneficiary"
        });
    }
};
