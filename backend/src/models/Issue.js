
const mongoose = require("mongoose");

// ISSUE SCHEMA
const issueSchema = new mongoose.Schema(
  {
    // Unique complaint reference number
    issueNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    // Basic issue information
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    description: {
      type: String,
      required: true,
      trim: true,
    },

    // Resident who reported the issue
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Category of the reported issue
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },

    // Department responsible for the issue
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: true,
    },

    // Complaint location
    constituencyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Constituency",
      required: true,
    },

    localBodyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LocalBody",
      required: true,
    },

    areaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Area",
      required: true,
    },

    address: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },

    // Geographic coordinates (optional)
    coordinates: {
      latitude: {
        type: Number,
        min: -90,
        max: 90,
      },

      longitude: {
        type: Number,
        min: -180,
        max: 180,
      },
    },

    // Uploaded issue images
    images: [
      {
        url: {
          type: String,
          required: true,
          trim: true,
        },

        publicId: {
          type: String,
          trim: true,
        },
      },
    ],

    // Current issue status
    status: {
      type: String,
      enum: [
        "submitted",
        "under_review",
        "under_inspection",
        "in_progress",
        "awaiting_resources",
        "resolved",
        "rejected",
        "expired",
        "reopened",
      ],
      default: "submitted",
      required: true,
    },

    // Rejection information
    rejectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },

    rejectedAt: {
      type: Date,
      default: null,
    },

    // Resolution information
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },

    resolutionEvidence: [
      {
        url: {
          type: String,
          required: true,
          trim: true,
        },

        publicId: {
          type: String,
          trim: true,
        },
      },
    ],

    // Complaint dates
    submittedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },

    // Calculated using the category resolution time
    dueDate: {
      type: Date,
      default: null,
    },

    expiredAt: {
      type: Date,
      default: null,
    },

    resolvedAt: {
      type: Date,
      default: null,
    },

    // MLA-authorized reopening information
    reopenedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reopenedAt: {
      type: Date,
      default: null,
    },

    reopenReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// VALIDATION

// Coordinates must be provided together
issueSchema.pre("validate", function () {
  const latitude = this.coordinates?.latitude;
  const longitude = this.coordinates?.longitude;

  if (
    (latitude !== undefined && longitude === undefined) ||
    (latitude === undefined && longitude !== undefined)
  ) {
    this.invalidate(
      "coordinates",
      "Both latitude and longitude must be provided together."
    );
  }

  // Rejected issues must have rejection information
  if (this.status === "rejected") {
    if (!this.rejectedBy) {
      this.invalidate("rejectedBy", "Rejected issues require a reviewer.");
    }

    if (!this.rejectionReason) {
      this.invalidate(
        "rejectionReason",
        "A rejection reason is required."
      );
    }

    if (!this.rejectedAt) {
      this.invalidate("rejectedAt", "Rejection date is required.");
    }
  }

  // Resolved issues must have resolution information
  if (this.status === "resolved") {
    if (!this.resolvedAt) {
      this.invalidate("resolvedAt", "Resolution date is required.");
    }

    if (!this.resolutionNote) {
      this.invalidate(
        "resolutionNote",
        "A resolution note is required."
      );
    }
  }

  // Reopened issues require reopening information
  if (this.status === "reopened") {
    if (!this.reopenedBy) {
      this.invalidate("reopenedBy", "Reopening authority is required.");
    }

    if (!this.reopenedAt) {
      this.invalidate("reopenedAt", "Reopening date is required.");
    }

    if (!this.reopenReason) {
      this.invalidate("reopenReason", "A reopening reason is required.");
    }
  }

  // Expired issues require expiry date
  if (this.status === "expired" && !this.expiredAt) {
    this.invalidate("expiredAt", "Expiry date is required.");
  }
});

// DATABASE INDEXES

// Find issues reported by a resident
issueSchema.index({
  reportedBy: 1,
  status: 1,
});

// Filter complaints by location
issueSchema.index({
  constituencyId: 1,
  localBodyId: 1,
  areaId: 1,
});

// Filter complaints by department and status
issueSchema.index({
  departmentId: 1,
  status: 1,
});

// Find complaints approaching or passing their deadlines
issueSchema.index({
  status: 1,
  dueDate: 1,
});

// Filter by submission date
issueSchema.index({
  submittedAt: -1,
});

// EXPORT MODEL
const Issue = mongoose.model("Issue", issueSchema);

module.exports = Issue;
