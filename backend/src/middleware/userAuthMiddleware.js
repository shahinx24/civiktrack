const jwt = require("jsonwebtoken");
const User = require("../models/User");

// VERIFY USER AUTHENTICATION
const protectUser = async (req, res, next) => {
  try {
    // Check JWT configuration
    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is missing");

      return res.status(500).json({
        success: false,
        message: "Server configuration error.",
      });
    }

    // Get token
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. No token provided.",
      });
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    // Verify JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    // Validate token role
    const allowedRoles = [
      "resident",
      "authorized",
      "authorized_official",
    ];

    if (
      !decoded.id ||
      !allowedRoles.includes(decoded.role)
    ) {
      return res.status(403).json({
        success: false,
        message: "Invalid user authentication token.",
      });
    }

    // Find current user
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account not found.",
      });
    }

    // Check deletion
    if (user.deletedAt) {
      return res.status(403).json({
        success: false,
        message: "This account is no longer available.",
      });
    }

    // Check account status
    if (user.accountStatus !== "active") {
      return res.status(403).json({
        success: false,
        message: "Your account is not active.",
      });
    }

    // Check blacklist
    if (user.isBlacklisted) {
      return res.status(403).json({
        success: false,
        message: "Your account access has been restricted.",
      });
    }

    // Check role changes
    if (user.role !== decoded.role) {
      return res.status(403).json({
        success: false,
        message: "User permissions have changed. Please log in again.",
      });
    }

    // Attach authenticated user
    req.user = {
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      accountStatus: user.accountStatus,
      isBlacklisted: user.isBlacklisted,
    };

    return next();

  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError" ||
      error.name === "NotBeforeError"
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired authentication token.",
      });
    }

    console.error("User Authentication Error:", error);

    return res.status(500).json({
      success: false,
      message: "Authentication failed.",
    });
  }
};

// AUTHORIZE USER ROLES
const authorizeUser = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource.",
      });
    }

    return next();
  };
};

// EXPORT MIDDLEWARE
module.exports = {
  protectUser,
  authorizeUser,
};
