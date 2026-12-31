const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const USER_ROLES = ["customer", "bank_staff", "admin"];

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },

    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },

    password: {
        type: String,
        required: function () {
            return !this.googleId && this.authProvider !== "google";
        },
        minlength: 8,
        select: false
    },

    googleId: {
        type: String,
        unique: true,
        sparse: true
    },

    authProvider: {
        type: String,
        enum: ["local", "google"],
        default: "local"
    },

    role: {
        type: String,
        enum: USER_ROLES,
        default: "customer"
    },

    isActive: {
        type: Boolean,
        default: true
    },

    mustChangePassword: {
        type: Boolean,
        default: false
    },

    resetPasswordTokenHash: {
        type: String,
        select: false,
        default: null
    },

    resetPasswordExpiresAt: {
        type: Date,
        select: false,
        default: null
    },

    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    }
}, {
    timestamps: true
});

userSchema.pre("save", async function () {
    if (!this.isModified("password") || !this.password) {
        return;
    }

    this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = async function (enteredPassword) {
    if (!this.password) {
        return false;
    }

    return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model("User", userSchema);
module.exports.USER_ROLES = USER_ROLES;