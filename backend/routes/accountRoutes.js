const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const {
    createAccount,
    listAccounts,
    getAccountById,
    getAccountBalance,
    updateAccountStatus,
    updateAccountLimits,
    lookupAccountByNumber
} = require("../controllers/accountController");
const {
    getAccountTransactions,
    getAccountStatement
} = require("../controllers/transactionController");

router.use(protect);

router.post("/", authorizeRoles("customer", "bank_staff", "admin"), createAccount);

router.get("/lookup", authorizeRoles("customer", "bank_staff", "admin"), lookupAccountByNumber);
router.get("/", authorizeRoles("customer", "bank_staff", "admin"), listAccounts);
router.get("/:id", authorizeRoles("customer", "bank_staff", "admin"), getAccountById);
router.get("/:id/balance", authorizeRoles("customer", "bank_staff", "admin"), getAccountBalance);
router.get("/:id/transactions", authorizeRoles("customer", "bank_staff", "admin"), getAccountTransactions);
router.get("/:id/statement", authorizeRoles("customer", "bank_staff", "admin"), getAccountStatement);

router.patch("/:id/status", authorizeRoles("bank_staff", "admin"), updateAccountStatus);
router.patch("/:id/limits", authorizeRoles("bank_staff", "admin"), updateAccountLimits);

module.exports = router;
