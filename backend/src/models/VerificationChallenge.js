const mongoose = require("mongoose");

const verificationChallengeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    phone: {
      type: String,
      required: true,
    },
    emailOtpHash: {
      type: String,
      required: true,
      select: false,
    },
    phoneOtpHash: {
      type: String,
      required: true,
      select: false,
    },
    deliveryStatus: {
      type: String,
      enum: ["pending", "delivered", "development", "failed"],
    },
    codeExpiresAt: {
      type: Date,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    sendCount: {
      type: Number,
      default: 1,
      min: 1,
    },
    sendWindowStartedAt: {
      type: Date,
      required: true,
    },
    sentAt: {
      type: Date,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { versionKey: false }
);

verificationChallengeSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

module.exports = mongoose.model(
  "VerificationChallenge",
  verificationChallengeSchema
);
