const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const {
    deposit,
    withdraw,
    transfer,
    listTransactions
} = require("../controllers/transactionController");

router.use(protect);

router.get("/", authorizeRoles("customer", "bank_staff", "admin"), listTransactions);
router.post("/deposit", authorizeRoles("customer", "bank_staff", "admin"), deposit);
router.post("/withdraw", authorizeRoles("customer", "bank_staff", "admin"), withdraw);
router.post("/transfer", authorizeRoles("customer", "bank_staff", "admin"), transfer);

module.exports = router;
