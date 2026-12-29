const mongoose = require("mongoose");

const localBodySchema = new mongoose.Schema(
  {
    // LOCAL BODY NAME
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    // LOCAL BODY TYPE
    type: {
      type: String,
      required: true,
      enum: [
        "Grama Panchayat",
        "Block Panchayat",
        "District Panchayat",
        "Municipality",
        "Municipal Corporation",
      ],
    },

    // Official code when available
    code: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 30,
    },

    // Optional legacy link retained for existing authority workflows.
    constituencyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Constituency",
      default: undefined,
    },

    wardCount: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: "Ward count must be a positive integer.",
      },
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

    // STATUS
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
localBodySchema.index({
  constituencyId: 1,
  isActive: 1,
});
localBodySchema.index(
  { code: 1 },
  { unique: true, sparse: true, name: "code_1_sparse" }
);
localBodySchema.index(
  { district: 1, state: 1, name: 1 },
  { unique: true, name: "district_1_state_1_name_1" }
);

const LocalBody = mongoose.model("LocalBody", localBodySchema);

module.exports = LocalBody;
