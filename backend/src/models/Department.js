const mongoose = require("mongoose");

// DEPARTMENT SCHEMA
const departmentSchema = new mongoose.Schema(
  {
    // Department name
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 100,
    },

    // Unique department code
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 20,
    },

    // Department description
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },

    // Department status
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// DATABASE INDEXES
departmentSchema.index({
  isActive: 1,
});

// EXPORT MODEL
const Department = mongoose.model("Department", departmentSchema);

module.exports = Department;
