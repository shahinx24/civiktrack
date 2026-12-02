const mongoose = require("mongoose");

const constituencySchema = new mongoose.Schema(
  {
    // CONSTITUENCY NAME
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    // DISTRICT
    district: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    // STATE
    state: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    // UNIQUE CONSTITUENCY CODE
    constituencyCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 30,
    },

    // ASSIGNED MLA
    mla: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // CONSTITUENCY STATUS
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// INDEXES
const Constituency = mongoose.model(
  "Constituency",
  constituencySchema
);

module.exports = Constituency;
