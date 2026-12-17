const express = require("express");
const {
  getMyIssues,
  createIssue,
  getMyIssueById,
  getMyIssueUpdates,
} = require("../controllers/issueController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect, authorizeRoles("resident"));

router.get("/my", getMyIssues);
router.post("/", createIssue);
router.get("/:id/updates", getMyIssueUpdates);
router.get("/:id", getMyIssueById);

module.exports = router;
