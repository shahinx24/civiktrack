const express = require("express");
const {
  getAreas,
  getCategories,
  getConstituencies,
  getDepartments,
  getLocalBodies,
} = require("../controllers/masterDataController");

const router = express.Router();

router.get("/locations/constituencies", getConstituencies);
router.get("/locations/local-bodies", getLocalBodies);
router.get("/locations/areas", getAreas);
router.get("/departments", getDepartments);
router.get("/categories", getCategories);

module.exports = router;
