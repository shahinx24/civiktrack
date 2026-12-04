const mongoose = require("mongoose");

// SUPPORTING DOCUMENT SCHEMA
const documentSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      trim: true,
      required: true,
      maxlength: 100,
    },

    url: {
      type: String,
      trim: true,
      required: true,
    },

    publicId: {
      type: String,
      trim: true,
    },
  },
  {
    _id: false,
  }
);

// OFFICIAL REQUEST SCHEMA
const officialRequestSchema = new mongoose.Schema(
  {
    // User who submitted the request
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Type of request submitted
    requestType: {
      type: String,
      enum: [
        "registration",
        "jurisdiction_change",
        "role_change",
        "permission_change",
      ],
      default: "registration",
      required: true,
    },

    // Role requested by the user
    requestedRole: {
      type: String,
      enum: ["authorized", "authorized_official"],
      required: true,
    },

    // Existing responsibility being modified
    responsibilityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Responsibility",
      default: null,
    },

    // Official designation
    designation: {
      type: String,
      trim: true,
      maxlength: 100,
    },

    // Requested department
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      default: null,
    },

    // Requested jurisdiction level
    jurisdictionLevel: {
      type: String,
      enum: ["ward", "local_body", "constituency"],
      default: null,
    },

    // Requested constituency
    constituencyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Constituency",
      default: null,
    },

    // Requested local body
    localBodyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LocalBody",
      default: null,
    },

    // Requested wards
    requestedAreaIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Area",
      },
    ],

    // Requested complaint categories
    requestedCategoryIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Category",
      },
    ],

    // Supporting documents
    documents: {
      type: [documentSchema],
      default: [],
    },

    // Request approval status
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      required: true,
    },

    // Admin or MLA who reviewed the request
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: "reviewedByModel",
      default: null,
    },

    // Collection containing the reviewer
    reviewedByModel: {
      type: String,
      enum: ["Admin", "User"],
      default: null,
    },

    // Approval or rejection reason
    reviewReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    // Review date
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// VALIDATE REQUEST DETAILS
officialRequestSchema.pre("validate", function () {
  // Reset reviewer information for pending requests
  if (this.status === "pending") {
    if (
      this.reviewedBy ||
      this.reviewedByModel ||
      this.reviewedAt
    ) {
      this.invalidate(
        "status",
        "Pending requests cannot contain review information."
      );
    }
  }

  // Approved or rejected requests require reviewer details
  if (["approved", "rejected"].includes(this.status)) {
    if (!this.reviewedBy) {
      this.invalidate(
        "reviewedBy",
        "A reviewer is required for a reviewed request."
      );
    }

    if (!this.reviewedAt) {
      this.invalidate(
        "reviewedAt",
        "Review date is required."
      );
    }

    // Determine expected reviewer collection
    const expectedReviewer =
      this.requestType === "registration" &&
      this.requestedRole === "authorized_official"
        ? "Admin"
        : this.requestType === "role_change" &&
          this.requestedRole === "authorized_official"
        ? "Admin"
        : "User";

    if (
      this.reviewedByModel &&
      this.reviewedByModel !== expectedReviewer
    ) {
      this.invalidate(
        "reviewedByModel",
        `This request requires a ${expectedReviewer} reviewer.`
      );
    }

    if (!this.reviewedByModel) {
      this.invalidate(
        "reviewedByModel",
        "Reviewer collection is required."
      );
    }
  }

  // Rejected requests require a reason
  if (
    this.status === "rejected" &&
    !this.reviewReason
  ) {
    this.invalidate(
      "reviewReason",
      "A rejection reason is required."
    );
  }

  // Registration validation
  if (this.requestType === "registration") {
    if (this.requestedRole === "authorized_official") {
      if (!this.constituencyId) {
        this.invalidate(
          "constituencyId",
          "A constituency is required for MLA registration."
        );
      }
    }

    if (this.requestedRole === "authorized") {
      this.validateResponsibilityDetails();
    }
  }

  // Jurisdiction change validation
  if (this.requestType === "jurisdiction_change") {
    if (this.requestedRole !== "authorized") {
      this.invalidate(
        "requestedRole",
        "Jurisdiction changes are only available for authorized persons."
      );
    }

    if (!this.responsibilityId) {
      this.invalidate(
        "responsibilityId",
        "An existing responsibility is required."
      );
    }

    this.validateResponsibilityDetails();
  }

  // Permission change validation
  if (this.requestType === "permission_change") {
    if (this.requestedRole !== "authorized") {
      this.invalidate(
        "requestedRole",
        "Permission changes are only available for authorized persons."
      );
    }

    if (!this.responsibilityId) {
      this.invalidate(
        "responsibilityId",
        "An existing responsibility is required."
      );
    }

    if (!this.requestedCategoryIds.length) {
      this.invalidate(
        "requestedCategoryIds",
        "At least one complaint category is required."
      );
    }
  }

  // Role change validation
  if (this.requestType === "role_change") {
    if (!this.designation) {
      this.invalidate(
        "designation",
        "A designation is required for a role change."
      );
    }

    if (
      this.requestedRole === "authorized" &&
      !this.departmentId
    ) {
      this.invalidate(
        "departmentId",
        "A department is required when changing to an authorized role."
      );
    }

    if (
      this.requestedRole === "authorized" &&
      !this.jurisdictionLevel
    ) {
      this.invalidate(
        "jurisdictionLevel",
        "A jurisdiction level is required."
      );
    }

    if (
      this.requestedRole === "authorized_official" &&
      !this.constituencyId
    ) {
      this.invalidate(
        "constituencyId",
        "A constituency is required when changing to an authorized official."
      );
    }
  }
});

// RESPONSIBILITY DETAILS VALIDATION
officialRequestSchema.methods.validateResponsibilityDetails =
  function () {
    // Department is mandatory
    if (!this.departmentId) {
      this.invalidate(
        "departmentId",
        "A department is required."
      );
    }

    // Constituency is mandatory for every jurisdiction
    if (!this.constituencyId) {
      this.invalidate(
        "constituencyId",
        "A constituency is required."
      );
    }

    // Jurisdiction level is mandatory
    if (!this.jurisdictionLevel) {
      this.invalidate(
        "jurisdictionLevel",
        "A jurisdiction level is required."
      );

      return;
    }

    // Ward-level responsibility
    if (this.jurisdictionLevel === "ward") {
      if (!this.localBodyId) {
        this.invalidate(
          "localBodyId",
          "A local body is required for ward-level responsibility."
        );
      }

      if (!this.requestedAreaIds.length) {
        this.invalidate(
          "requestedAreaIds",
          "At least one ward is required."
        );
      }
    }

    // Local-body-level responsibility
    if (this.jurisdictionLevel === "local_body") {
      if (!this.localBodyId) {
        this.invalidate(
          "localBodyId",
          "A local body is required."
        );
      }

      if (this.requestedAreaIds.length > 0) {
        this.invalidate(
          "requestedAreaIds",
          "Local-body-level requests should not contain individual wards."
        );
      }
    }

    // Constituency-level responsibility
    if (this.jurisdictionLevel === "constituency") {
      if (this.localBodyId) {
        this.invalidate(
          "localBodyId",
          "Constituency-level requests cannot specify a local body."
        );
      }

      if (this.requestedAreaIds.length > 0) {
        this.invalidate(
          "requestedAreaIds",
          "Constituency-level requests cannot specify individual wards."
        );
      }
    }
  };

// DATABASE INDEXES

// Find requests submitted by a user
officialRequestSchema.index({
  userId: 1,
  status: 1,
});

// Find requests by role and status
officialRequestSchema.index({
  requestedRole: 1,
  status: 1,
});

// Find requests reviewed by an admin or official
officialRequestSchema.index({
  reviewedBy: 1,
  status: 1,
});

// Find requests related to an existing responsibility
officialRequestSchema.index({
  responsibilityId: 1,
  requestType: 1,
  status: 1,
});

// EXPORT MODEL
const OfficialRequest = mongoose.model(
  "OfficialRequest",
  officialRequestSchema
);

module.exports = OfficialRequest;
