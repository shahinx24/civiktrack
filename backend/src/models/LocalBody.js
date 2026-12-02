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
        "Municipality",
        "Municipal Corporation",
      ],
    },

    // UNIQUE LOCAL BODY CODE
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 30,
    },

    // CONSTITUENCY
    constituencyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Constituency",
      required: true,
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

const LocalBody = mongoose.model("LocalBody", localBodySchema);

module.exports = LocalBody;
