const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const {
    getMyProfile,
    updateMyProfile,
    listCustomers,
    getCustomerById,
    updateCustomerKyc
} = require("../controllers/customerController");

router.get("/me", protect, authorizeRoles("customer"), getMyProfile);
router.put("/me", protect, authorizeRoles("customer"), updateMyProfile);

router.get("/", protect, authorizeRoles("bank_staff", "admin"), listCustomers);
router.get("/:customerId", protect, authorizeRoles("bank_staff", "admin"), getCustomerById);
router.patch("/:customerId/kyc", protect, authorizeRoles("bank_staff", "admin"), updateCustomerKyc);

module.exports = router;
