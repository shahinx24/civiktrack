const express = require("express");

const {
  registerUser,
  login,
} = require("../controllers/authController");

const router = express.Router();

// Register Resident
router.post("/register", registerUser);

// Common Login (Admin + All Users)
router.post("/login", login);

module.exports = router;
