const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");
const User = require("../models/User");

const registerResident = require("../services/registration/residentRegistration");
const registerAuthorized = require("../services/registration/authorizedRegistration");
const registerOfficial = require("../services/registration/officialRegistration");

// GENERATE JWT
const generateToken = (account, accountType) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing");
  }

  return jwt.sign(
    {
      id: account._id.toString(),
      role: account.role,
      accountType,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "1d",
      algorithm: "HS256",
    }
  );
};

// COMMON REGISTRATION
const registerUser = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      password,
      role = "resident",
      ...registrationDetails
    } = req.body;

    // Validate common required fields
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof phone !== "string" ||
      typeof password !== "string" ||
      !name.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email, phone number, and password are required.",
      });
    }

    // Validate phone type
    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = phone.trim();

    // Validate name
    if (normalizedName.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Name cannot exceed 100 characters.",
      });
    }

    // Validate email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    // Validate password
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters.",
      });
    }

    // Validate phone
    if (!/^\+?[0-9]{10,15}$/.test(normalizedPhone)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid phone number.",
      });
    }

    // Validate role
    const registrationServices = {
      resident: registerResident,
      authorized: registerAuthorized,
      authorized_official: registerOfficial,
    };

    const registrationService = registrationServices[role];

    if (!registrationService) {
      return res.status(400).json({
        success: false,
        message: "Invalid registration role.",
      });
    }

    // Validate official designation
    if (
      role !== "resident" &&
      (typeof registrationDetails.designation !== "string" ||
        !registrationDetails.designation.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Designation is required for official registration.",
      });
    }

    // Register account based on role
    const result = await registrationService({
      name: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone,
      password,
      ...registrationDetails,
    });

    const user = result.user || result;

    // Prepare user response
    const userData = {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      accountStatus: user.accountStatus,
      isEmailVerified: user.isEmailVerified,
      isPhoneVerified: user.isPhoneVerified,
      localBodyId: user.localBodyId?.toString(),
      areaId: user.areaId?.toString(),
    };

    return res.status(201).json({
      success: true,
      message:
        role === "resident"
          ? "Registration successful. Verify your email before signing in."
          : "Registration submitted successfully. Verify your email; your account will remain pending until approved.",
      user: userData,
      ...(result.officialRequest && {
        request: {
          id: result.officialRequest._id,
          status: result.officialRequest.status,
        },
      }),
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This email address is already registered.",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Registration Error:", error);

    return res.status(500).json({
      success: false,
      message: "Registration failed.",
    });
  }
};

// COMMON LOGIN (ADMIN + USER)
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    // Check JWT configuration
    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is missing");

      return res.status(500).json({
        success: false,
        message: "Server configuration error.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Find account in both collections
    const [admin, user] = await Promise.all([
      Admin.findOne({ email: normalizedEmail }).select("+password"),
      User.findOne({ email: normalizedEmail }).select("+passwordHash"),
    ]);

    // Prevent ambiguous account selection
    if (admin && user) {
      console.error("Duplicate email found across Admin and User collections");

      return res.status(409).json({
        success: false,
        message: "Account configuration conflict. Contact administrator.",
      });
    }

    // Check account existence
    if (!admin && !user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    let account;
    let accountType;

    // Identify account type
    if (admin) {
      account = admin;
      accountType = "admin";

      // Check Admin status
      if (!admin.isActive) {
        return res.status(403).json({
          success: false,
          message: "Your account has been deactivated.",
        });
      }
    } else {
      account = user;
      accountType = "user";

      // Check account deletion
      if (user.deletedAt) {
        return res.status(403).json({
          success: false,
          message: "This account is no longer available.",
        });
      }

      // Check blacklist
      if (user.isBlacklisted) {
        return res.status(403).json({
          success: false,
          message: "Your account access has been restricted.",
        });
      }
    }

    // Compare password
    const isPasswordValid = await account.comparePassword(password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (
      accountType === "user" &&
      !user.isEmailVerified
    ) {
      return res.status(403).json({
        success: false,
        code: "VERIFICATION_REQUIRED",
        message: "Verify your email address before signing in.",
      });
    }

    if (accountType === "user" && user.accountStatus !== "active") {
      return res.status(403).json({
        success: false,
        message: "Your account is not active.",
      });
    }

    // Generate JWT
    const token = generateToken(account, accountType);

    // Prepare account response
    const accountData = {
      id: account._id,
      name: account.name,
      email: account.email,
      role: account.role,
    };

    // Add User-specific information
    if (accountType === "user") {
      accountData.phone = account.phone;
      accountData.accountStatus = account.accountStatus;
      accountData.isEmailVerified = account.isEmailVerified;
      accountData.isPhoneVerified = account.isPhoneVerified;
      accountData.localBodyId = account.localBodyId?.toString();
      accountData.areaId = account.areaId?.toString();
    }

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      accountType,
      [accountType]: accountData,
    });

  } catch (error) {
    console.error("Login Error:", error);

    return res.status(500).json({
      success: false,
      message: "Login failed.",
    });
  }
};

module.exports = {
  registerUser,
  login,
};
