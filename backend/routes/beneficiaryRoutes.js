const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const {
    addBeneficiary,
    listBeneficiaries,
    updateBeneficiary,
    deleteBeneficiary
} = require("../controllers/beneficiaryController");

router.use(protect);

router.post("/", authorizeRoles("customer"), addBeneficiary);
router.get("/", authorizeRoles("customer", "bank_staff", "admin"), listBeneficiaries);
router.patch("/:id", authorizeRoles("customer"), updateBeneficiary);
router.delete("/:id", authorizeRoles("customer", "admin"), deleteBeneficiary);

module.exports = router;
