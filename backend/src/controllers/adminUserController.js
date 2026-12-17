const mongoose = require("mongoose");
const AuditLog = require("../models/AuditLog");
const User = require("../models/User");

const ACCOUNT_ROLES = ["resident", "authorized", "authorized_official"];
const ACCOUNT_STATUSES = ["pending", "active", "blocked", "suspended"];
const CHANGEABLE_STATUSES = ["active", "blocked", "suspended"];
const USER_SELECT =
  "name email phone role accountStatus isBlacklisted blacklistReason blacklistedBy blacklistedByModel blacklistedAt officialDetails.designation createdAt updatedAt";

const createHttpError = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const parsePositiveInteger = (value, fallback, maximum) => {
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(String(value))) {
    throw createHttpError(400, "Pagination values must be positive integers.");
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw createHttpError(400, "Pagination values must be positive integers.");
  }
  return Math.min(parsed, maximum);
};

const validateUserId = (id) => {
  if (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id)) {
    throw createHttpError(400, "Invalid user ID.");
  }
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const findActiveUser = async (id, session) => {
  const user = await User.findOne({ _id: id, deletedAt: null }).session(session);
  if (!user) throw createHttpError(404, "User not found.");
  return user;
};

const createAuditLog = async ({ req, user, action, description, oldData, newData, session }) => {
  await AuditLog.create(
    [
      {
        performedBy: req.user._id,
        performedByModel: "Admin",
        action,
        targetId: user._id,
        targetModel: "User",
        description,
        oldData,
        newData,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      },
    ],
    { session }
  );
};

const sendMutationError = (error, res, label) => {
  if (error.status) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
    });
  }

  if (
    error.code === 20 ||
    /Transaction numbers are only allowed|does not support transactions/i.test(
      error.message
    )
  ) {
    return res.status(503).json({
      success: false,
      message:
        "This MongoDB deployment does not support transactions; no account changes were applied.",
    });
  }

  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  console.error(`${label} Error:`, error);
  return res.status(500).json({
    success: false,
    message: `${label} failed.`,
  });
};

const getAdminUsers = async (req, res) => {
  try {
    const {
      role,
      accountStatus,
      isBlacklisted,
      q,
      page: pageValue,
      limit: limitValue,
    } = req.query;

    if (role && !ACCOUNT_ROLES.includes(role)) {
      throw createHttpError(400, "Invalid role filter.");
    }
    if (accountStatus && !ACCOUNT_STATUSES.includes(accountStatus)) {
      throw createHttpError(400, "Invalid account status filter.");
    }
    if (
      isBlacklisted !== undefined &&
      !["true", "false"].includes(isBlacklisted)
    ) {
      throw createHttpError(400, "Invalid blacklist filter.");
    }
    if (q !== undefined && (typeof q !== "string" || q.trim().length > 100)) {
      throw createHttpError(400, "Search text must be 100 characters or fewer.");
    }

    const page = parsePositiveInteger(pageValue, 1, Number.MAX_SAFE_INTEGER);
    const limit = parsePositiveInteger(limitValue, 20, 100);
    const search = typeof q === "string" ? q.trim() : "";
    const filter = {
      deletedAt: null,
      ...(role ? { role } : {}),
      ...(accountStatus ? { accountStatus } : {}),
      ...(isBlacklisted !== undefined
        ? { isBlacklisted: isBlacklisted === "true" }
        : {}),
      ...(search
        ? {
            $or: [
              { name: { $regex: escapeRegex(search), $options: "i" } },
              { email: { $regex: escapeRegex(search), $options: "i" } },
              { phone: { $regex: escapeRegex(search), $options: "i" } },
            ],
          }
        : {}),
    };

    const [data, total] = await Promise.all([
      User.find(filter)
        .select(USER_SELECT)
        .populate("blacklistedBy", "name email")
        .sort({ createdAt: -1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      count: data.length,
      total,
      currentPage: page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Get Admin Users Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch users.",
    });
  }
};

const getAdminUserById = async (req, res) => {
  try {
    validateUserId(req.params.id);
    const user = await User.findOne({
      _id: req.params.id,
      deletedAt: null,
    })
      .select(USER_SELECT)
      .populate("blacklistedBy", "name email")
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const auditLogs = await AuditLog.find({
      targetId: user._id,
      targetModel: "User",
    })
      .populate("performedBy", "name email")
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      success: true,
      data: user,
      auditLogs,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Get Admin User Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch user.",
    });
  }
};

const updateAdminUserStatus = async (req, res) => {
  const { accountStatus } = req.body || {};
  if (!CHANGEABLE_STATUSES.includes(accountStatus)) {
    return res.status(400).json({
      success: false,
      message: "Account status must be active, blocked, or suspended.",
    });
  }

  try {
    validateUserId(req.params.id);
    const session = await mongoose.startSession();
    let updatedUser;

    try {
      await session.withTransaction(async () => {
        const user = await findActiveUser(req.params.id, session);
        if (user.accountStatus === "pending") {
          throw createHttpError(
            409,
            "Pending accounts must be managed through the relevant approval workflow."
          );
        }

        const oldStatus = user.accountStatus;
        if (oldStatus === accountStatus) {
          updatedUser = user;
          return;
        }

        user.accountStatus = accountStatus;
        await user.save({ session });
        await createAuditLog({
          req,
          user,
          action: "user_status_changed",
          description: `Changed account status from ${oldStatus} to ${accountStatus}.`,
          oldData: { accountStatus: oldStatus },
          newData: { accountStatus },
          session,
        });
        updatedUser = user;
      });
    } finally {
      await session.endSession();
    }

    return res.status(200).json({
      success: true,
      message: "User account status updated.",
      data: updatedUser,
    });
  } catch (error) {
    return sendMutationError(error, res, "Update user status");
  }
};

const updateAdminUserBlacklist = async (req, res) => {
  const { isBlacklisted, reason } = req.body || {};
  if (typeof isBlacklisted !== "boolean") {
    return res.status(400).json({
      success: false,
      message: "isBlacklisted must be a boolean.",
    });
  }
  if (
    isBlacklisted &&
    (typeof reason !== "string" || !reason.trim() || reason.trim().length > 500)
  ) {
    return res.status(400).json({
      success: false,
      message: "A blacklist reason of 1 to 500 characters is required.",
    });
  }

  try {
    validateUserId(req.params.id);
    const session = await mongoose.startSession();
    let updatedUser;

    try {
      await session.withTransaction(async () => {
        const user = await findActiveUser(req.params.id, session);
        const nextReason = isBlacklisted ? reason.trim() : undefined;
        if (
          user.isBlacklisted === isBlacklisted &&
          (!isBlacklisted || user.blacklistReason === nextReason)
        ) {
          updatedUser = user;
          return;
        }

        const oldData = {
          isBlacklisted: user.isBlacklisted,
          blacklistReason: user.blacklistReason,
        };
        user.isBlacklisted = isBlacklisted;
        user.blacklistReason = nextReason;
        user.blacklistedBy = isBlacklisted ? req.user._id : null;
        user.blacklistedByModel = isBlacklisted ? "Admin" : null;
        user.blacklistedAt = isBlacklisted ? new Date() : null;
        await user.save({ session });

        await createAuditLog({
          req,
          user,
          action: isBlacklisted ? "user_blacklisted" : "user_unblacklisted",
          description: isBlacklisted
            ? "Blacklisted user account."
            : "Removed user account from the blacklist.",
          oldData,
          newData: {
            isBlacklisted,
            blacklistReason: nextReason,
          },
          session,
        });
        updatedUser = user;
      });
    } finally {
      await session.endSession();
    }

    return res.status(200).json({
      success: true,
      message: isBlacklisted
        ? "User account blacklisted."
        : "User account removed from the blacklist.",
      data: updatedUser,
    });
  } catch (error) {
    return sendMutationError(error, res, "Update user blacklist");
  }
};

module.exports = {
  getAdminUsers,
  getAdminUserById,
  updateAdminUserStatus,
  updateAdminUserBlacklist,
};
