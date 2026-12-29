const mongoose = require("mongoose");

const areaSchema = new mongoose.Schema(
  {
    // Area or ward name
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    // Ward number
    wardNumber: {
      type: Number,
      required: true,
      min: 1,
    },

    // Local body containing this ward
    localBodyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LocalBody",
      required: true,
    },

    // Kept optional for existing official-jurisdiction records.
    constituencyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Constituency",
      default: undefined,
    },

    // District information
    district: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    // State information
    state: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    // Postal code
    pincode: {
      type: String,
      trim: true,
      default: null,
      match: [/^\d{6}$/, "Enter a valid 6-digit PIN code."],
    },

    // Area status
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate ward numbers within a local body
areaSchema.index(
  { localBodyId: 1, wardNumber: 1 },
  { unique: true }
);

// Support legacy authority lookups that still use constituency mappings
areaSchema.index({
  constituencyId: 1,
  isActive: 1,
});

// EXPORT MODEL
const Area = mongoose.model("Area", areaSchema);

module.exports = Area;
