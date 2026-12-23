const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const {
    createUser,
    listUsers,
    updateUserRole,
    updateUserStatus,
    getAuditLogs,
    getDashboardSummary
} = require("../controllers/adminController");

router.use(protect, authorizeRoles("admin"));

router.get("/dashboard-summary", getDashboardSummary);
router.get("/users", listUsers);
router.post("/users", createUser);
router.patch("/users/:id/role", updateUserRole);
router.patch("/users/:id/status", updateUserStatus);
router.get("/audit-logs", getAuditLogs);

module.exports = router;
