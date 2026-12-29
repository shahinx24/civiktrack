const express = require("express");
const {
  getOfficialRequests,
  approvePersonnelRequest,
  rejectPersonnelRequest,
  getPersonnel,
} = require("../controllers/officialController");
const {
  getOfficialDashboardStats,
  getOfficialIssues,
  getOfficialReportSummary,
  getOfficialDepartmentReports,
} = require("../controllers/officialOversightController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect, authorizeRoles("authorized_official"));

router.get("/requests", getOfficialRequests);
router.get("/dashboard/stats", getOfficialDashboardStats);
router.get("/issues", getOfficialIssues);
router.get("/reports/summary", getOfficialReportSummary);
router.get("/reports/departments", getOfficialDepartmentReports);
router.put("/requests/:id/approve", approvePersonnelRequest);
router.put("/requests/:id/reject", rejectPersonnelRequest);
router.get("/personnel", getPersonnel);

module.exports = router;
