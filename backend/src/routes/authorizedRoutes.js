const express = require("express");
const {
  getResponsibilities,
  getAuthorizedDashboardStats,
  getAuthorizedIssues,
  getAuthorizedUpdates,
  updateAssignedIssueStatus,
} = require("../controllers/authorizedController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect, authorizeRoles("authorized"));
router.get("/responsibilities", getResponsibilities);
router.get("/dashboard/stats", getAuthorizedDashboardStats);
router.get("/issues", getAuthorizedIssues);
router.get("/updates", getAuthorizedUpdates);
router.patch("/issues/:id/status", updateAssignedIssueStatus);

module.exports = router;
