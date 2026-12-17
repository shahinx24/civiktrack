const express = require("express");

const {
  registerUser,
  login,
} = require("../controllers/authController");
const { getMyProfile, updateMyProfile } = require("../controllers/profileController");
const {
  sendVerificationCodes,
  verifyRegistration,
} = require("../controllers/verificationController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// Register Resident
router.post("/register", registerUser);

// Common Login (Admin + All Users)
router.post("/login", login);

router.get("/me", protect, getMyProfile);
router.put("/profile", protect, updateMyProfile);
router.post("/verification/send", sendVerificationCodes);
router.post("/verification/verify", verifyRegistration);

module.exports = router;
