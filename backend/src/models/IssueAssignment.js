const mongoose = require("mongoose");

// ASSIGNMENT EVIDENCE SCHEMA
const evidenceSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      trim: true,
      required: true,
    },

    publicId: {
      type: String,
      trim: true,
      default: null,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 300,
    },
  },
  {
    _id: false,
  }
);

// ISSUE ASSIGNMENT SCHEMA
const issueAssignmentSchema = new mongoose.Schema(
  {
    // Complaint being assigned
    issueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Issue",
      required: true,
    },

    // Responsibility record used for this assignment
    responsibilityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Responsibility",
      required: true,
    },

    // Responsible person receiving the complaint
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Person or administrator who created the assignment
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: "assignedByModel",
      required: true,
    },

    assignedByModel: {
      type: String,
      enum: ["Admin", "User"],
      required: true,
    },

    // Assignment method
    assignmentType: {
      type: String,
      enum: ["automatic", "manual", "reassignment"],
      default: "automatic",
      required: true,
    },

    // Previous assignment when reassigned
    previousAssignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "IssueAssignment",
      default: null,
    },

    // Assignment status
    status: {
      type: String,
      enum: [
        "assigned",
        "accepted",
        "in_progress",
        "completed",
        "rejected",
        "reassigned",
        "cancelled",
        "expired",
      ],
      default: "assigned",
      required: true,
    },

    // Assignment date
    assignedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },

    // Date when responsible person accepted
    acceptedAt: {
      type: Date,
      default: null,
    },

    // Date when work started
    startedAt: {
      type: Date,
      default: null,
    },

    // Date when work was completed
    completedAt: {
      type: Date,
      default: null,
    },

    // Date when assignment was closed
    closedAt: {
      type: Date,
      default: null,
    },

    // Snapshot of complaint deadline at assignment time
    dueDate: {
      type: Date,
      default: null,
    },

    // Reason for rejecting the assignment
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    // Reason for reassignment or cancellation
    closureReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    // Work progress or completion notes
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: 2000,
    },

    // Evidence uploaded by the responsible person
    resolutionEvidence: {
      type: [evidenceSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// VALIDATE ASSIGNMENT DETAILS
issueAssignmentSchema.pre("validate", function () {
  // Accepted assignments need an acceptance date
  if (
    ["accepted", "in_progress", "completed"].includes(this.status) &&
    !this.acceptedAt
  ) {
    this.invalidate(
      "acceptedAt",
      "Acceptance date is required for this assignment status."
    );
  }

  // Work must have started before progress or completion
  if (
    ["in_progress", "completed"].includes(this.status) &&
    !this.startedAt
  ) {
    this.invalidate(
      "startedAt",
      "Work start date is required."
    );
  }

  // Completed assignments need completion information
  if (this.status === "completed") {
    if (!this.completedAt) {
      this.invalidate(
        "completedAt",
        "Completion date is required."
      );
    }

    if (!this.resolutionNote) {
      this.invalidate(
        "resolutionNote",
        "A resolution note is required."
      );
    }
  }

  // Rejected assignments need a reason
  if (
    this.status === "rejected" &&
    !this.rejectionReason
  ) {
    this.invalidate(
      "rejectionReason",
      "A rejection reason is required."
    );
  }

  // Closed assignments need a closure date
  if (
    ["reassigned", "cancelled", "expired"].includes(this.status) &&
    !this.closedAt
  ) {
    this.invalidate(
      "closedAt",
      "Closure date is required."
    );
  }

  // Reassignments must reference the previous assignment
  if (
    this.assignmentType === "reassignment" &&
    !this.previousAssignmentId
  ) {
    this.invalidate(
      "previousAssignmentId",
      "Previous assignment is required for reassignment."
    );
  }

  // Validate assignment dates
  if (this.acceptedAt && this.acceptedAt < this.assignedAt) {
    this.invalidate(
      "acceptedAt",
      "Acceptance date cannot be before assignment date."
    );
  }

  if (
    this.completedAt &&
    this.startedAt &&
    this.completedAt < this.startedAt
  ) {
    this.invalidate(
      "completedAt",
      "Completion date cannot be before work start date."
    );
  }
});

// DATABASE INDEXES

// Find assignments for a particular complaint
issueAssignmentSchema.index({
  issueId: 1,
  assignedAt: -1,
});

// Find complaints assigned to a responsible person
issueAssignmentSchema.index({
  assignedTo: 1,
  status: 1,
});

// Find assignments belonging to a responsibility
issueAssignmentSchema.index({
  responsibilityId: 1,
  status: 1,
});

// Find assignments created by an administrator or MLA
issueAssignmentSchema.index({
  assignedBy: 1,
  assignedAt: -1,
});

// Find previous and reassigned assignments
issueAssignmentSchema.index({
  previousAssignmentId: 1,
});

// Find assignments approaching their deadlines
issueAssignmentSchema.index({
  status: 1,
  dueDate: 1,
});

// EXPORT MODEL
const IssueAssignment = mongoose.model(
  "IssueAssignment",
  issueAssignmentSchema
);

module.exports = IssueAssignment;
