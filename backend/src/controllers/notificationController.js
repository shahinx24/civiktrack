const Notification = require("../models/Notification");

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

const validateNotificationId = (id) => {
  if (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id)) {
    throw createHttpError(400, "Invalid notification ID.");
  }
};

const getRecipient = (req) => {
  if (!["user", "admin"].includes(req.user.accountType)) {
    throw createHttpError(403, "This account cannot access notifications.");
  }
  return {
    recipientId: req.user._id,
    recipientModel: req.user.accountType === "admin" ? "Admin" : "User",
  };
};

const sendError = (error, res, label) => {
  if (error.status) {
    return res.status(error.status).json({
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

const getNotifications = async (req, res) => {
  try {
    const recipient = getRecipient(req);
    const { type, isRead, page: pageValue, limit: limitValue } = req.query;
    const allowedTypes = Notification.schema.path("type").enumValues;
    if (type && !allowedTypes.includes(type)) {
      throw createHttpError(400, "Invalid notification type filter.");
    }
    if (isRead !== undefined && !["true", "false"].includes(isRead)) {
      throw createHttpError(400, "isRead must be true or false.");
    }

    const page = parsePositiveInteger(pageValue, 1, 1000000);
    const limit = parsePositiveInteger(limitValue, 20, 50);
    const filter = {
      ...recipient,
      ...(type ? { type } : {}),
      ...(isRead !== undefined ? { isRead: isRead === "true" } : {}),
    };

    const [data, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .populate("issueId", "issueNumber title status")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ ...recipient, isRead: false }),
    ]);

    return res.status(200).json({
      success: true,
      count: data.length,
      total,
      unreadCount,
      currentPage: page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data,
    });
  } catch (error) {
    return sendError(error, res, "Get Notifications");
  }
};

const markNotificationRead = async (req, res) => {
  try {
    validateNotificationId(req.params.id);
    const recipient = getRecipient(req);
    const notification = await Notification.findOne({
      _id: req.params.id,
      ...recipient,
    });
    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    if (!notification.isRead) {
      notification.isRead = true;
      notification.readAt = new Date();
      await notification.save();
    }

    return res.status(200).json({
      success: true,
      message: "Notification marked as read.",
      data: notification,
    });
  } catch (error) {
    return sendError(error, res, "Mark Notification Read");
  }
};

const markAllNotificationsRead = async (req, res) => {
  try {
    const recipient = getRecipient(req);
    const result = await Notification.updateMany(
      { ...recipient, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    return res.status(200).json({
      success: true,
      message: "All notifications marked as read.",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    return sendError(error, res, "Mark All Notifications Read");
  }
};

module.exports = {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
