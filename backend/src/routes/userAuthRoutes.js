const express = require("express");

const {
  registerUser,
  userLogin,
} = require("../controllers/userAuthController");

const router = express.Router();

// Public User Registration (Resident)
router.post("/register", registerUser);

// Public User Login
router.post("/login", userLogin);

module.exports = router;
