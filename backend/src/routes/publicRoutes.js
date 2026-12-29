const express = require("express");
const { getPublicIssues, getPublicStats } = require("../controllers/publicController");

const router = express.Router();
router.get("/issues", getPublicIssues);
router.get("/stats", getPublicStats);
module.exports = router;
