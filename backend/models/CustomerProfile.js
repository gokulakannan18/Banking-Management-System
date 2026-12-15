const mongoose = require("mongoose");

const KYC_STATUSES = ["pending", "verified", "rejected"];
const ID_TYPES = ["passport", "national_id", "driving_license", "tax_id"];

const customerProfileSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true
    },

    phone: {
        type: String,
        trim: true,
        default: ""
    },

    dateOfBirth: {
        type: Date,
        default: null
    },

    address: {
        street: { type: String, trim: true, default: "" },
        city: { type: String, trim: true, default: "" },
        state: { type: String, trim: true, default: "" },
        postalCode: { type: String, trim: true, default: "" },
        country: { type: String, trim: true, default: "" }
    },

    idType: {
        type: String,
        enum: ID_TYPES,
        default: "national_id"
    },

    idNumber: {
        type: String,
        trim: true,
        default: ""
    },

    kycStatus: {
        type: String,
        enum: KYC_STATUSES,
        default: "pending"
    },

    kycNotes: {
        type: String,
        trim: true,
        default: ""
    },

    verifiedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },

    verifiedAt: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

module.exports = mongoose.model("CustomerProfile", customerProfileSchema);
module.exports.KYC_STATUSES = KYC_STATUSES;
module.exports.ID_TYPES = ID_TYPES;
