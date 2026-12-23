const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const {
    createFixedDeposit,
    listFixedDeposits,
    getFixedDepositById,
    closeFixedDeposit
} = require("../controllers/fixedDepositController");

router.use(protect);

router.post("/", authorizeRoles("customer", "bank_staff", "admin"), createFixedDeposit);
router.get("/", authorizeRoles("customer", "bank_staff", "admin"), listFixedDeposits);
router.get("/:id", authorizeRoles("customer", "bank_staff", "admin"), getFixedDepositById);
router.post("/:id/close", authorizeRoles("customer", "bank_staff", "admin"), closeFixedDeposit);

module.exports = router;
