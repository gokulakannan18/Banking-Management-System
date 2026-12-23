const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const {
    applyForLoan,
    listLoans,
    getLoanById,
    reviewLoan,
    repayLoan
} = require("../controllers/loanController");

router.use(protect);

router.post("/", authorizeRoles("customer"), applyForLoan);
router.get("/", authorizeRoles("customer", "bank_staff", "admin"), listLoans);
router.get("/:id", authorizeRoles("customer", "bank_staff", "admin"), getLoanById);
router.patch("/:id/review", authorizeRoles("bank_staff", "admin"), reviewLoan);
router.post("/:id/repay", authorizeRoles("customer", "bank_staff", "admin"), repayLoan);

module.exports = router;
