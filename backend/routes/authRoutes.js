const express = require("express");
const router = express.Router();
const {
    registerUser,
    loginUser,
    getProfile,
    changePassword,
    forgotPassword,
    resetPassword,
    googleAuthRedirect,
    googleAuthCallback
} = require("../controllers/authController");
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.get("/google", googleAuthRedirect);
router.get("/google/callback", googleAuthCallback);

router.get("/profile", protect, getProfile);
router.patch("/change-password", protect, changePassword);

router.get("/customer-dashboard", protect, authorizeRoles("customer"), (req, res) => {
    res.json({
        message: "Welcome to Customer Dashboard"
    });
});

router.get("/staff-dashboard", protect, authorizeRoles("bank_staff"), (req, res) => {
    res.json({
        message: "Welcome to Bank Staff Dashboard"
    });
});

router.get("/admin-dashboard", protect, authorizeRoles("admin"), (req, res) => {
    res.json({
        message: "Welcome to Admin Dashboard"
    });
});

module.exports = router;
