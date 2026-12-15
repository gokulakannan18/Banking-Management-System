const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const {
    createAccount,
    listAccounts,
    getAccountById,
    updateAccountStatus
} = require("../controllers/accountController");

router.use(protect);

router.post("/", authorizeRoles("customer", "bank_staff", "admin"), createAccount);

router.get("/", authorizeRoles("customer", "bank_staff", "admin"), listAccounts);
router.get("/:id", authorizeRoles("customer", "bank_staff", "admin"), getAccountById);

router.patch("/:id/status", authorizeRoles("bank_staff", "admin"), updateAccountStatus);

module.exports = router;
