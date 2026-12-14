const express = require("express");
const router = express.Router();
const {
    registerUser,
    loginUser
} = require("../controllers/authController");
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
router.post("/register", registerUser);
router.post("/login", loginUser);

router.get("/profile", protect, (req, res) => {

    res.json({
        message: "Authenticated successfully",
        user: {
            id: req.user._id,
            name: req.user.name,
            email: req.user.email,
            role: req.user.role
        }
    });

});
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