const mongoose = require("mongoose");
const User = require("../models/User");
const CustomerProfile = require("../models/CustomerProfile");
const { KYC_STATUSES, ID_TYPES } = require("../models/CustomerProfile");
const BankAccount = require("../models/BankAccount");
const AuditLog = require("../models/AuditLog");
const { formatUser } = require("../utils/formatUser");
const { notifyUser } = require("../utils/notificationService");

function buildAddressUpdate(currentAddress, incomingAddress) {
    if (!incomingAddress || typeof incomingAddress !== "object") {
        return currentAddress;
    }

    return {
        street: incomingAddress.street ?? currentAddress?.street ?? "",
        city: incomingAddress.city ?? currentAddress?.city ?? "",
        state: incomingAddress.state ?? currentAddress?.state ?? "",
        postalCode: incomingAddress.postalCode ?? currentAddress?.postalCode ?? "",
        country: incomingAddress.country ?? currentAddress?.country ?? ""
    };
}

exports.getMyProfile = async (req, res) => {
    try {
        const profile = await CustomerProfile.findOne({ user: req.user._id });

        res.status(200).json({
            user: formatUser(req.user),
            profile
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to load customer profile"
        });
    }
};

exports.updateMyProfile = async (req, res) => {
    try {
        const { name, phone, dateOfBirth, address, idType, idNumber } = req.body;

        if (idType && !ID_TYPES.includes(idType)) {
            return res.status(400).json({
                message: `idType must be one of: ${ID_TYPES.join(", ")}`
            });
        }

        let parsedDob;
        if (dateOfBirth === "" || dateOfBirth === null) {
            parsedDob = null;
        } else if (dateOfBirth !== undefined) {
            parsedDob = new Date(dateOfBirth);
            if (Number.isNaN(parsedDob.getTime())) {
                return res.status(400).json({
                    message: "Please provide a valid dateOfBirth"
                });
            }
        }

        if (typeof name === "string" && name.trim().length >= 2) {
            req.user.name = name.trim();
            await req.user.save();
        }

        let profile = await CustomerProfile.findOne({ user: req.user._id });
        if (!profile) {
            profile = new CustomerProfile({ user: req.user._id });
        }

        const idChanged =
            (idType !== undefined && idType !== profile.idType) ||
            (idNumber !== undefined && String(idNumber).trim() !== profile.idNumber);

        if (phone !== undefined) profile.phone = String(phone).trim();
        if (parsedDob !== undefined) profile.dateOfBirth = parsedDob;
        if (address !== undefined) profile.address = buildAddressUpdate(profile.address, address);
        if (idType !== undefined) profile.idType = idType;
        if (idNumber !== undefined) profile.idNumber = String(idNumber).trim();

        if (idChanged) {
            profile.kycStatus = "pending";
            profile.kycNotes = "";
            profile.verifiedBy = null;
            profile.verifiedAt = null;
        }

        await profile.save();

        await AuditLog.create({
            action: "PROFILE_UPDATED",
            actor: req.user._id,
            targetUser: req.user._id,
            details: { idChanged }
        });

        res.status(200).json({
            message: "Customer profile saved successfully",
            user: formatUser(req.user),
            profile
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to save customer profile"
        });
    }
};

exports.listCustomers = async (req, res) => {
    try {
        const userFilter = { role: "customer" };

        if (req.query.search) {
            const safeSearch = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const pattern = new RegExp(safeSearch, "i");
            userFilter.$or = [{ name: pattern }, { email: pattern }];
        }

        if (req.query.kycStatus && !KYC_STATUSES.includes(req.query.kycStatus)) {
            return res.status(400).json({
                message: `kycStatus must be one of: ${KYC_STATUSES.join(", ")}`
            });
        }

        const customers = await User.find(userFilter).sort({ createdAt: -1 });
        const customerIds = customers.map((customer) => customer._id);

        const profiles = await CustomerProfile.find({ user: { $in: customerIds } });
        const profileMap = new Map(profiles.map((p) => [String(p.user), p]));

        let results = customers.map((customer) => ({
            user: formatUser(customer),
            profile: profileMap.get(String(customer._id)) || null
        }));

        if (req.query.kycStatus) {
            results = results.filter((item) => {
                const status = item.profile ? item.profile.kycStatus : "pending";
                return status === req.query.kycStatus;
            });
        }

        res.status(200).json({
            count: results.length,
            customers: results
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve customers"
        });
    }
};

exports.getCustomerById = async (req, res) => {
    try {
        const { customerId } = req.params;

        if (!mongoose.isValidObjectId(customerId)) {
            return res.status(400).json({
                message: "Invalid customer ID"
            });
        }

        const customer = await User.findOne({ _id: customerId, role: "customer" });
        if (!customer) {
            return res.status(404).json({
                message: "Customer not found"
            });
        }

        const [profile, accounts] = await Promise.all([
            CustomerProfile.findOne({ user: customer._id }),
            BankAccount.find({ customer: customer._id }).sort({ createdAt: -1 })
        ]);

        res.status(200).json({
            user: formatUser(customer),
            profile,
            accounts
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve customer details"
        });
    }
};

exports.updateCustomerKyc = async (req, res) => {
    try {
        const { customerId } = req.params;
        const { kycStatus, kycNotes = "" } = req.body;

        if (!mongoose.isValidObjectId(customerId)) {
            return res.status(400).json({
                message: "Invalid customer ID"
            });
        }

        if (!["verified", "rejected"].includes(kycStatus)) {
            return res.status(400).json({
                message: "kycStatus must be verified or rejected"
            });
        }

        const customer = await User.findOne({ _id: customerId, role: "customer" });
        if (!customer) {
            return res.status(404).json({
                message: "Customer not found"
            });
        }

        const profile = await CustomerProfile.findOne({ user: customer._id });
        if (!profile || !profile.idNumber) {
            return res.status(400).json({
                message: "Customer must save profile and ID details before KYC review"
            });
        }

        const previousStatus = profile.kycStatus;
        profile.kycStatus = kycStatus;
        profile.kycNotes = String(kycNotes).trim();
        profile.verifiedBy = req.user._id;
        profile.verifiedAt = new Date();
        await profile.save();

        await AuditLog.create({
            action: "KYC_UPDATED",
            actor: req.user._id,
            targetUser: customer._id,
            details: { previousStatus, newStatus: kycStatus }
        });

        await notifyUser({
            userId: customer._id,
            email: customer.email,
            title: "KYC Verification Update",
            message: `Your KYC verification status has been updated to ${kycStatus}.${profile.kycNotes ? " Note: " + profile.kycNotes : ""}`,
            type: "kyc",
            metadata: { kycStatus }
        });

        res.status(200).json({
            message: `Customer KYC ${kycStatus} successfully`,
            profile
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to update KYC status"
        });
    }
};
