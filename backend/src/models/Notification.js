
const mongoose = require("mongoose");

// NOTIFICATION SCHEMA
const notificationSchema = new mongoose.Schema(
  {
    // User or Admin who receives the notification
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: "recipientModel",
    },

    recipientModel: {
      type: String,
      enum: ["User", "Admin"],
      required: true,
    },

    // Notification type
    type: {
      type: String,
      enum: [
        "issue_submitted",
        "issue_routed",
        "issue_status_changed",
        "issue_resolved",
        "issue_rejected",
        "issue_expired",
        "issue_reopened",

        "official_request_submitted",
        "official_request_approved",
        "official_request_rejected",

        "responsibility_created",
        "responsibility_updated",
        "responsibility_deactivated",

        "official_blacklisted",
        "official_unblacklisted",
        "performance_warning",

        "general",
      ],
      required: true,
    },

    // Notification heading
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    // Notification message
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    // Related issue
    issueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Issue",
      default: null,
    },

    // Related official request
    officialRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "OfficialRequest",
      default: null,
    },

    // Related responsibility
    responsibilityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Responsibility",
      default: null,
    },

    // Read status
    isRead: {
      type: Boolean,
      default: false,
    },

    // Date notification was read
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// VALIDATION

notificationSchema.pre("validate", function () {
  // A read notification must have a read date
  if (this.isRead && !this.readAt) {
    this.readAt = new Date();
  }

  // An unread notification must not have a read date
  if (!this.isRead && this.readAt) {
    this.invalidate(
      "readAt",
      "Unread notifications cannot have a read date."
    );
  }

  // Issue-related notifications require an issue
  const issueTypes = [
    "issue_submitted",
    "issue_routed",
    "issue_status_changed",
    "issue_resolved",
    "issue_rejected",
    "issue_expired",
    "issue_reopened",
  ];

  if (issueTypes.includes(this.type) && !this.issueId) {
    this.invalidate(
      "issueId",
      "This notification type requires an issue reference."
    );
  }

  // Official request notifications require a request
  const requestTypes = [
    "official_request_submitted",
    "official_request_approved",
    "official_request_rejected",
  ];

  if (requestTypes.includes(this.type) && !this.officialRequestId) {
    this.invalidate(
      "officialRequestId",
      "This notification type requires an official request reference."
    );
  }

  // Responsibility notifications require a responsibility
  const responsibilityTypes = [
    "responsibility_created",
    "responsibility_updated",
    "responsibility_deactivated",
  ];

  if (
    responsibilityTypes.includes(this.type) &&
    !this.responsibilityId
  ) {
    this.invalidate(
      "responsibilityId",
      "This notification type requires a responsibility reference."
    );
  }
});

// DATABASE INDEXES

// Find notifications for a recipient
notificationSchema.index({
  recipientId: 1,
  recipientModel: 1,
  createdAt: -1,
});

// Find read and unread notifications
notificationSchema.index({
  recipientId: 1,
  recipientModel: 1,
  isRead: 1,
});

// EXPORT MODEL
const Notification = mongoose.model(
  "Notification",
  notificationSchema
);

module.exports = Notification;
