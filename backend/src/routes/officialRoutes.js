const express = require("express");
const {
  getOfficialRequests,
  approvePersonnelRequest,
  rejectPersonnelRequest,
  getPersonnel,
} = require("../controllers/officialController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect, authorizeRoles("authorized_official"));

router.get("/requests", getOfficialRequests);
router.put("/requests/:id/approve", approvePersonnelRequest);
router.put("/requests/:id/reject", rejectPersonnelRequest);
router.get("/personnel", getPersonnel);

module.exports = router;
