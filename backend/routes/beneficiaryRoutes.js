const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const {
    listBeneficiaries,
    createBeneficiary,
    updateBeneficiary,
    deleteBeneficiary
} = require("../controllers/beneficiaryController");

router.use(protect, authorizeRoles("customer", "bank_staff", "admin"));

router.get("/", listBeneficiaries);
router.post("/", createBeneficiary);
router.patch("/:id", updateBeneficiary);
router.delete("/:id", deleteBeneficiary);

module.exports = router;
