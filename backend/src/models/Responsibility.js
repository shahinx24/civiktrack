const mongoose = require("mongoose");

// RESPONSIBILITY SCHEMA
const responsibilitySchema = new mongoose.Schema(
  {
    // Responsible person
    responsibleUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Department handled by this person
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: true,
    },

    // Jurisdiction level
    jurisdictionLevel: {
      type: String,
      enum: ["ward", "local_body", "constituency"],
      required: true,
    },

    // Constituency managed by this responsibility
    constituencyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Constituency",
      required: true,
    },

    // Local body managed by this responsibility
    localBodyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LocalBody",
      default: null,
    },

    // Wards managed by this responsibility
    areaIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Area",
      },
    ],

    // Complaint categories handled by this person
    categoryIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Category",
      },
    ],

    // Responsibility status
    status: {
      type: String,
      enum: ["active", "inactive", "suspended", "expired"],
      default: "active",
      required: true,
    },

    // Admin or MLA who created this responsibility
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: "createdByModel",
      required: true,
    },

    createdByModel: {
      type: String,
      enum: ["Admin", "User"],
      required: true,
    },

    // Responsibility start date
    effectiveFrom: {
      type: Date,
      default: Date.now,
      required: true,
    },

    // Responsibility end date
    effectiveUntil: {
      type: Date,
      default: null,
    },

    // Deactivation information
    deactivatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: "deactivatedByModel",
      default: null,
    },

    deactivatedByModel: {
      type: String,
      enum: ["Admin", "User"],
      default: null,
    },

    deactivatedAt: {
      type: Date,
      default: null,
    },

    deactivationReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
  }
);

// VALIDATE JURISDICTION
responsibilitySchema.pre("validate", function () {
  // Ward-level responsibility
  if (this.jurisdictionLevel === "ward") {
    if (this.areaIds.length === 0) {
      this.invalidate(
        "areaIds",
        "At least one ward is required for ward-level responsibility."
      );
    }
  }

  // Local-body-level responsibility
  if (
    this.jurisdictionLevel === "local_body" &&
    !this.localBodyId
  ) {
    this.invalidate(
      "localBodyId",
      "A local body is required for local-body-level responsibility."
    );
  }

  // Constituency-level responsibility
  if (
    this.jurisdictionLevel === "constituency" &&
    (this.localBodyId || this.areaIds.length > 0)
  ) {
    this.invalidate(
      "jurisdictionLevel",
      "Constituency-level responsibility cannot contain a specific local body or ward."
    );
  }

  // Validate responsibility dates
  if (
    this.effectiveUntil &&
    this.effectiveUntil <= this.effectiveFrom
  ) {
    this.invalidate(
      "effectiveUntil",
      "The end date must be later than the start date."
    );
  }

  // Clear deactivation details when active
  if (this.status === "active") {
    this.deactivatedBy = null;
    this.deactivatedByModel = null;
    this.deactivatedAt = null;
    this.deactivationReason = undefined;
  }

  // Validate deactivation information
  if (
    ["inactive", "suspended", "expired"].includes(this.status) &&
    this.deactivatedBy &&
    !this.deactivatedByModel
  ) {
    this.invalidate(
      "deactivatedByModel",
      "Deactivation model is required."
    );
  }
});

// DATABASE INDEXES

// Find responsibilities of a particular person
responsibilitySchema.index({
  responsibleUserId: 1,
  status: 1,
});

// Find responsible persons in a department
responsibilitySchema.index({
  departmentId: 1,
  status: 1,
});

// Find responsibilities by constituency
responsibilitySchema.index({
  constituencyId: 1,
  jurisdictionLevel: 1,
  status: 1,
});

// Find responsibilities by local body
responsibilitySchema.index({
  localBodyId: 1,
  status: 1,
});

// Find responsibilities covering particular wards
responsibilitySchema.index({
  areaIds: 1,
  status: 1,
});

// Find responsibilities by category
responsibilitySchema.index({
  categoryIds: 1,
  status: 1,
});

// Find responsibilities nearing their end date
responsibilitySchema.index({
  status: 1,
  effectiveUntil: 1,
});

// EXPORT MODEL
const Responsibility = mongoose.model(
  "Responsibility",
  responsibilitySchema
);

module.exports = Responsibility;
