const express = require("express");

const {
  registerUser,
  login,
} = require("../controllers/authController");
const { getMyProfile, updateMyProfile } = require("../controllers/profileController");
const {
  sendVerificationCode,
  verifyRegistration,
} = require("../controllers/verificationController");
const { protect } = require("../middleware/authMiddleware");
const { getTutorialStatus, completeTutorial } = require("../controllers/onboardingController");

const router = express.Router();

// Register Resident
router.post("/register", registerUser);

// Common Login (Admin + All Users)
router.post("/login", login);

router.get("/me", protect, getMyProfile);
router.put("/profile", protect, updateMyProfile);
router.get("/tutorial", protect, getTutorialStatus);
router.patch("/tutorial", protect, completeTutorial);
router.post("/verification/send", sendVerificationCode);
router.post("/verification/resend", sendVerificationCode);
router.post("/verification/verify", verifyRegistration);

module.exports = router;
