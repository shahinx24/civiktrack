const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");
const User = require("../models/User");

// VERIFY AUTHENTICATION (ADMIN + USER)
const protect = async (req, res, next) => {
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

    // Validate token payload
    if (!decoded.id || !decoded.role || !decoded.accountType) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    let account;

    // Find account based on account type
    if (decoded.accountType === "admin") {
      // Validate Admin role
      if (decoded.role !== "admin") {
        return res.status(403).json({
          success: false,
          message: "Invalid Admin authentication token.",
        });
      }

      account = await Admin.findById(decoded.id);

      if (!account) {
        return res.status(401).json({
          success: false,
          message: "Admin account not found.",
        });
      }

      // Check Admin status
      if (!account.isActive) {
        return res.status(403).json({
          success: false,
          message: "Admin account is deactivated.",
        });
      }

    } else if (decoded.accountType === "user") {
      // Validate User role
      const allowedRoles = [
        "resident",
        "authorized",
        "authorized_official",
      ];

      if (!allowedRoles.includes(decoded.role)) {
        return res.status(403).json({
          success: false,
          message: "Invalid User authentication token.",
        });
      }

      account = await User.findById(decoded.id);

      if (!account) {
        return res.status(401).json({
          success: false,
          message: "User account not found.",
        });
      }

      // Check account deletion
      if (account.deletedAt) {
        return res.status(403).json({
          success: false,
          message: "This account is no longer available.",
        });
      }

      // Check account status
      if (account.accountStatus !== "active") {
        return res.status(403).json({
          success: false,
          message: "Your account is not active.",
        });
      }

      // Check blacklist
      if (account.isBlacklisted) {
        return res.status(403).json({
          success: false,
          message: "Your account access has been restricted.",
        });
      }

      if (!account.isEmailVerified) {
        return res.status(403).json({
          success: false,
          code: "VERIFICATION_REQUIRED",
          message: "Verify your email address before continuing.",
        });
      }
    } else {
      return res.status(403).json({
        success: false,
        message: "Invalid account type.",
      });
    }

    // Check whether account role has changed
    if (account.role !== decoded.role) {
      return res.status(403).json({
        success: false,
        message: "Account permissions have changed. Please log in again.",
      });
    }

    // Attach authenticated account
    req.user = {
      _id: account._id,
      name: account.name,
      email: account.email,
      role: account.role,
      accountType: decoded.accountType,
      isActive: account.isActive,
    };

    // Attach additional User information
    if (decoded.accountType === "user") {
      req.user.phone = account.phone;
      req.user.accountStatus = account.accountStatus;
      req.user.isBlacklisted = account.isBlacklisted;
      req.user.isPhoneVerified = account.isPhoneVerified;
      req.user.isEmailVerified = account.isEmailVerified;
      req.user.profileImage = account.profileImage;
      req.user.localBodyId = account.localBodyId || null;
    }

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

    console.error("Authentication Error:", error);

    return res.status(500).json({
      success: false,
      message: "Authentication failed.",
    });
  }
};

// AUTHORIZE USER ROLES
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    // Check authentication
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    // Check role permission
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
  protect,
  authorizeRoles,
};
