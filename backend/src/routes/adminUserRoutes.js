const express = require("express");
const {
  getAdminUsers,
  getAdminUserById,
  updateAdminUserStatus,
  updateAdminUserBlacklist,
} = require("../controllers/adminUserController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect, authorizeRoles("admin"));

router.get("/", getAdminUsers);
router.get("/:id", getAdminUserById);
router.patch("/:id/status", updateAdminUserStatus);
router.patch("/:id/blacklist", updateAdminUserBlacklist);

module.exports = router;
