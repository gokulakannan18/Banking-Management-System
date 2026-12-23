const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const {
    getTransactionReport,
    getAccountActivityReport,
    getLoanReport,
    exportReportCsv
} = require("../controllers/reportController");

router.use(protect, authorizeRoles("bank_staff", "admin"));

router.get("/transactions", getTransactionReport);
router.get("/accounts", getAccountActivityReport);
router.get("/loans", getLoanReport);
router.get("/export", exportReportCsv);

module.exports = router;
