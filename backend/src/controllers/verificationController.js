const { createHmac, randomInt, timingSafeEqual } = require("node:crypto");
const User = require("../models/User");
const VerificationChallenge = require("../models/VerificationChallenge");
const otpDelivery = require("../services/otpDelivery");

const OTP_LENGTH = 6;
const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const SEND_WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_SENDS_PER_WINDOW = 5;
const MAX_ATTEMPTS = 5;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const createHttpError = (status, message, retryAfterSeconds) => {
  const error = new Error(message);
  error.status = status;
  error.retryAfterSeconds = retryAfterSeconds;
  return error;
};

const normalizeEmail = (email) => email.trim().toLowerCase();

const logSafeError = (label, error) => {
  const name =
    typeof error?.name === "string" && /^[A-Za-z]+$/.test(error.name)
      ? error.name
      : "Error";
  const code =
    typeof error?.code === "string" && /^[A-Z0-9_-]{1,32}$/.test(error.code)
      ? error.code
      : undefined;
  console.error(label, { name, ...(code ? { code } : {}) });
};

const getOtpSecret = () => {
  const secret = (process.env.OTP_SECRET || "").trim();
  if (secret.length < 32) {
    throw createHttpError(
      503,
      "OTP_SECRET must be configured with at least 32 characters."
    );
  }
  return secret;
};

const assertOtpConfiguration = (developmentMode) => {
  const errors = [];
  let deliveryFailures;

  try {
    getOtpSecret();
  } catch (error) {
    errors.push(error.message);
  }

  try {
    otpDelivery.assertEmailConfigured();
  } catch (error) {
    errors.push(error.message);
    deliveryFailures = error.deliveryFailures;
  }

  if (errors.length) {
    const error = createHttpError(503, errors.join(" "));
    if (deliveryFailures) error.deliveryFailures = deliveryFailures;
    throw error;
  }
};

const hashOtp = (userId, code) =>
  createHmac("sha256", getOtpSecret())
    .update(`${userId}:email:${code}`)
    .digest("hex");

const matchesOtp = (expectedHash, suppliedHash) => {
  const expected = Buffer.from(expectedHash, "hex");
  const supplied = Buffer.from(suppliedHash, "hex");
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
};

const maskEmail = (email) => {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}***@${domain}`;
};

const setChallengeDeliveryStatus = async (userId, sentAt, deliveryStatus) => {
  const result = await VerificationChallenge.updateOne(
    { userId, sentAt, deliveryStatus: "pending" },
    { $set: { deliveryStatus } }
  );
  if (result.matchedCount !== 1) {
    throw createHttpError(
      503,
      "The verification request could not be finalized. Request a new code.",
      RESEND_COOLDOWN_MS / 1000
    );
  }
};

const sendVerificationCode = async (req, res) => {
  try {
    const { email } = req.body || {};
    if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
      throw createHttpError(400, "A valid email address is required.");
    }

    otpDelivery.assertDevelopmentModeAllowed();
    const developmentMode = otpDelivery.isDevelopmentOtpMode();
    assertOtpConfiguration(developmentMode);

    const user = await User.findOne({
      email: normalizeEmail(email),
      deletedAt: null,
    });
    if (!user || user.isEmailVerified) {
      return res.status(200).json({
        success: true,
        message:
          "If this account requires verification, a code has been sent to its registered email address.",
      });
    }

    const now = new Date();
    const existingChallenge = await VerificationChallenge.findOne({
      userId: user._id,
    }).lean();
    let sendCount = 1;
    let sendWindowStartedAt = now;
    if (existingChallenge) {
      const retryAt =
        new Date(existingChallenge.sentAt).getTime() + RESEND_COOLDOWN_MS;
      if (retryAt > now.getTime()) {
        throw createHttpError(
          429,
          "Please wait before requesting a new verification code.",
          Math.ceil((retryAt - now.getTime()) / 1000)
        );
      }

      sendWindowStartedAt = existingChallenge.sendWindowStartedAt
        ? new Date(existingChallenge.sendWindowStartedAt)
        : new Date(existingChallenge.sentAt);
      const currentSendCount = Number.isInteger(existingChallenge.sendCount)
        ? existingChallenge.sendCount
        : 1;
      if (now.getTime() - sendWindowStartedAt.getTime() >= SEND_WINDOW_MS) {
        sendWindowStartedAt = now;
      } else if (currentSendCount >= MAX_SENDS_PER_WINDOW) {
        const retryAt = sendWindowStartedAt.getTime() + SEND_WINDOW_MS;
        throw createHttpError(
          429,
          "Maximum verification code requests reached. Try again after the daily limit resets.",
          Math.ceil((retryAt - now.getTime()) / 1000)
        );
      } else {
        sendCount = currentSendCount + 1;
      }
    }

    const code = String(randomInt(0, 10 ** OTP_LENGTH)).padStart(
      OTP_LENGTH,
      "0"
    );
    const codeExpiresAt = new Date(now.getTime() + OTP_TTL_MS);
    const challengeUpdate = {
      $set: {
        emailOtpHash: hashOtp(user._id, code),
        deliveryStatus: "pending",
        attempts: 0,
        sendCount,
        sendWindowStartedAt,
        sentAt: now,
        codeExpiresAt,
        expiresAt: new Date(now.getTime() + SEND_WINDOW_MS),
      },
    };

    try {
      if (existingChallenge) {
        const updatedChallenge =
          await VerificationChallenge.findOneAndUpdate(
            {
              _id: existingChallenge._id,
              sentAt: existingChallenge.sentAt,
            },
            challengeUpdate,
            { new: true }
          );
        if (!updatedChallenge) {
          const currentChallenge = await VerificationChallenge.findOne({
            userId: user._id,
          }).lean();
          const retryAt = currentChallenge
            ? new Date(currentChallenge.sentAt).getTime() +
              RESEND_COOLDOWN_MS
            : now.getTime() + RESEND_COOLDOWN_MS;
          throw createHttpError(
            429,
            "Please wait before requesting a new verification code.",
            Math.max(1, Math.ceil((retryAt - now.getTime()) / 1000))
          );
        }
      } else {
        await VerificationChallenge.findOneAndUpdate(
          { userId: user._id },
          {
            ...challengeUpdate,
            $setOnInsert: { userId: user._id },
          },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
      }
    } catch (error) {
      if (error.code !== 11000) throw error;

      const currentChallenge = await VerificationChallenge.findOne({
        userId: user._id,
      }).lean();
      if (!currentChallenge) throw error;
      const retryAt =
        new Date(currentChallenge.sentAt).getTime() + RESEND_COOLDOWN_MS;
      if (retryAt > now.getTime()) {
        throw createHttpError(
          429,
          "Please wait before requesting a new verification code.",
          Math.ceil((retryAt - now.getTime()) / 1000)
        );
      }
      throw error;
    }

    try {
      await otpDelivery.sendEmailOtp(user.email, code);
    } catch (error) {
      const message =
        typeof error.safeMessage === "string"
          ? error.safeMessage
          : "Email delivery failed.";
      console.error("OTP email delivery failed:", message);
      try {
        await setChallengeDeliveryStatus(user._id, now, "failed");
      } catch (finalizeError) {
        logSafeError("Could not finalize failed OTP challenge:", finalizeError);
      }
      return res.status(503).json({
        success: false,
        message,
        failedChannels: ["email"],
        retryAfterSeconds: RESEND_COOLDOWN_MS / 1000,
      });
    }

    try {
      await setChallengeDeliveryStatus(
        user._id,
        now,
        developmentMode ? "development" : "delivered"
      );
    } catch (error) {
      logSafeError("Could not activate delivered OTP challenge:", error);
      return res.status(503).json({
        success: false,
        message:
          "Delivery could not be confirmed by the server. Request a new code after 60 seconds.",
        retryAfterSeconds: RESEND_COOLDOWN_MS / 1000,
      });
    }

    if (developmentMode) {
      console.info(
        `[OTP_DEV_MODE] Verification code for ${maskEmail(user.email)}: ${code}`
      );
    }
 
    return res.status(200).json({
      success: true,
      message: developmentMode
        ? "A verification code was sent to your registered email address and logged in the backend terminal."
        : "A verification code was sent to your registered email address.",
      data: {
        email: maskEmail(user.email),
        expiresInSeconds: OTP_TTL_MS / 1000,
        resendAfterSeconds: RESEND_COOLDOWN_MS / 1000,
      },
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
        ...(error.deliveryFailures
          ? {
              failedChannels: error.deliveryFailures.map(
                ({ channel }) => channel
              ),
            }
          : {}),
        ...(error.retryAfterSeconds
          ? { retryAfterSeconds: error.retryAfterSeconds }
          : {}),
      });
    }
    logSafeError("Send Verification Code Error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to send verification code.",
    });
  }
};

const verifyRegistration = async (req, res) => {
  try {
    const { email, code } = req.body || {};
    if (
      typeof email !== "string" ||
      !EMAIL_REGEX.test(email.trim()) ||
      typeof code !== "string" ||
      !new RegExp(`^\\d{${OTP_LENGTH}}$`).test(code)
    ) {
      throw createHttpError(
        400,
        "Enter your registered email and the six-digit verification code."
      );
    }

    const user = await User.findOne({
      email: normalizeEmail(email),
      deletedAt: null,
    });
    if (user && user.isEmailVerified) {
      return res.status(200).json({
        success: true,
        message: "Email address is already verified.",
      });
    }

    const now = new Date();
    const challenge = user
      ? await VerificationChallenge.findOne({ userId: user._id }).select(
          "+emailOtpHash"
        )
      : null;
    const invalidCode = () =>
      createHttpError(
        400,
        "Verification code is invalid, expired, or has exceeded the attempt limit."
      );

    if (
      !user ||
      !challenge ||
      (challenge.codeExpiresAt || challenge.expiresAt) <= now ||
      challenge.attempts >= MAX_ATTEMPTS ||
      !["delivered", "development"].includes(challenge.deliveryStatus)
    ) {
      throw invalidCode();
    }

    const validCode = matchesOtp(
      challenge.emailOtpHash,
      hashOtp(user._id, code)
    );
    if (!validCode) {
      await VerificationChallenge.updateOne(
        { _id: challenge._id, attempts: { $lt: MAX_ATTEMPTS } },
        { $inc: { attempts: 1 } }
      );
      throw invalidCode();
    }

    const claimFilter = {
      _id: challenge._id,
      attempts: challenge.attempts,
      sentAt: challenge.sentAt,
      deliveryStatus: challenge.deliveryStatus,
      $or: [
        { codeExpiresAt: { $gt: now } },
        { codeExpiresAt: { $exists: false }, expiresAt: { $gt: now } },
      ],
    };
    const claimedChallenge =
      await VerificationChallenge.findOneAndDelete(claimFilter);
    if (!claimedChallenge) throw invalidCode();

    user.isEmailVerified = true;
    await user.save();

    return res.status(200).json({
      success: true,
      message:
        "Email address verified. You can now sign in if your account is active.",
      data: {
        id: String(user._id),
        email: user.email,
        phone: user.phone,
        isEmailVerified: user.isEmailVerified,
        isPhoneVerified: user.isPhoneVerified,
      },
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
      });
    }
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }
    logSafeError("Verify Registration Error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to verify your account.",
    });
  }
};

module.exports = {
  sendVerificationCode,
  verifyRegistration,
};
