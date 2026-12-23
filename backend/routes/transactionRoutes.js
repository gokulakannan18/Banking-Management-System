const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const {
    deposit,
    withdraw,
    transfer,
    listTransactions,
    getTransactionReceipt,
    exportTransactionsStatement,
    monitorTransactions
} = require("../controllers/transactionController");

router.use(protect);

router.get("/monitor", authorizeRoles("bank_staff", "admin"), monitorTransactions);
router.get("/", authorizeRoles("customer", "bank_staff", "admin"), listTransactions);
router.get("/statement", authorizeRoles("customer", "bank_staff", "admin"), exportTransactionsStatement);
router.get("/:id/receipt", authorizeRoles("customer", "bank_staff", "admin"), getTransactionReceipt);
router.post("/deposit", authorizeRoles("customer", "bank_staff", "admin"), deposit);
router.post("/withdraw", authorizeRoles("customer", "bank_staff", "admin"), withdraw);
router.post("/transfer", authorizeRoles("customer", "bank_staff", "admin"), transfer);

module.exports = router;
