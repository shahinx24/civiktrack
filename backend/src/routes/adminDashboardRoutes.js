const express = require("express");
const router = express.Router();

const {
  getAdminDashboardStats,
} = require("../controllers/adminDashboardController");

const {
  protect,
  authorizeRoles,
} = require("../middleware/authMiddleware");

// ADMIN DASHBOARD STATISTICS
router.get(
  "/stats",
  protect,
  authorizeRoles("admin"),
  getAdminDashboardStats
);

module.exports = router;
