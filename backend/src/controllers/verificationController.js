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
const PHONE_REGEX = /^\+?[0-9]{10,15}$/;
const DELIVERY_CHANNELS = ["email", "sms"];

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

const normalizePhone = (phone) => {
  const trimmedPhone = phone.trim();
  const digits = trimmedPhone.replace(/\D/g, "");
  let normalizedPhone;
  if (trimmedPhone.startsWith("+")) {
    normalizedPhone = `+${digits}`;
  } else if (digits.length === 10) {
    const countryCode = process.env.OTP_DEFAULT_COUNTRY_CODE || "+91";
    if (!/^\+[1-9]\d{0,2}$/.test(countryCode)) {
      throw createHttpError(
        503,
        "OTP_DEFAULT_COUNTRY_CODE must be an E.164 country code."
      );
    }
    normalizedPhone = `${countryCode}${digits}`;
  } else {
    normalizedPhone = `+${digits}`;
  }

  if (!/^\+[1-9]\d{9,14}$/.test(normalizedPhone)) {
    throw createHttpError(
      400,
      "Enter a valid phone number in international E.164 format."
    );
  }
  return normalizedPhone;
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

  if (!developmentMode) {
    try {
      otpDelivery.assertDeliveryConfigured();
    } catch (error) {
      errors.push(error.message);
      deliveryFailures = error.deliveryFailures;
    }
  }

  if (errors.length) {
    const error = createHttpError(503, errors.join(" "));
    if (deliveryFailures) error.deliveryFailures = deliveryFailures;
    throw error;
  }
};

const hashOtp = (userId, channel, code) =>
  createHmac("sha256", getOtpSecret())
    .update(`${userId}:${channel}:${code}`)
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

const maskPhone = (phone) => `${"*".repeat(Math.max(phone.length - 4, 4))}${phone.slice(-4)}`;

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

const sendVerificationCodes = async (req, res) => {
  try {
    const { email, phone } = req.body || {};
    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof phone !== "string" ||
      !PHONE_REGEX.test(phone.trim())
    ) {
      throw createHttpError(
        400,
        "A valid email address and phone number are required."
      );
    }

    otpDelivery.assertDevelopmentModeAllowed();
    const developmentMode = otpDelivery.isDevelopmentOtpMode();
    assertOtpConfiguration(developmentMode);

    const user = await User.findOne({
      email: normalizeEmail(email),
      deletedAt: null,
    });
    if (!user || (user.isEmailVerified && user.isPhoneVerified)) {
      return res.status(200).json({
        success: true,
        message:
          "If this account requires verification, codes have been sent to its registered contacts.",
      });
    }

    const normalizedPhone = normalizePhone(phone);
    if (user.phone && normalizePhone(user.phone) !== normalizedPhone) {
      throw createHttpError(
        400,
        "Enter the phone number currently associated with this account."
      );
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
          "Please wait before requesting new verification codes.",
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
    const challengeExpiresAt = new Date(now.getTime() + SEND_WINDOW_MS);
    const challengeUpdate = {
      $set: {
        phone: normalizedPhone,
        emailOtpHash: hashOtp(user._id, "email", code),
        phoneOtpHash: hashOtp(user._id, "phone", code),
        deliveryStatus: "pending",
        attempts: 0,
        sendCount,
        sendWindowStartedAt,
        sentAt: now,
        codeExpiresAt,
        expiresAt: challengeExpiresAt,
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
            "Please wait before requesting new verification codes.",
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
          "Please wait before requesting new verification codes.",
          Math.ceil((retryAt - now.getTime()) / 1000)
        );
      }
      throw error;
    }

    if (developmentMode) {
      try {
        await setChallengeDeliveryStatus(user._id, now, "development");
      } catch (error) {
        logSafeError("Could not finalize development OTP challenge:", error);
        throw error;
      }
      console.info(
        `[OTP_DEV_MODE] Verification code for ${maskEmail(user.email)} and ${maskPhone(normalizedPhone)}: ${code}`
      );
      return res.status(200).json({
        success: true,
        message:
          "Development OTP is ready. Check the backend terminal; no email or SMS was sent.",
        data: {
          email: maskEmail(user.email),
          phone: maskPhone(normalizedPhone),
          expiresInSeconds: OTP_TTL_MS / 1000,
          resendAfterSeconds: RESEND_COOLDOWN_MS / 1000,
        },
      });
    }

    const deliveries = await Promise.allSettled([
      otpDelivery.sendEmailOtp(user.email, code),
      otpDelivery.sendPhoneOtp(normalizedPhone, code),
    ]);
    const failures = deliveries.flatMap((delivery, index) => {
      if (delivery.status !== "rejected") return [];
      const channel = DELIVERY_CHANNELS[index];
      return [
        {
          channel,
          message:
            typeof delivery.reason?.safeMessage === "string"
              ? delivery.reason.safeMessage
              : `${channel === "sms" ? "SMS" : "Email"} delivery failed.`,
        },
      ];
    });

    if (failures.length) {
      console.error(
        "OTP delivery failed:",
        failures.map(({ message }) => message).join(" ")
      );
      try {
        await setChallengeDeliveryStatus(user._id, now, "failed");
      } catch (error) {
        logSafeError("Could not finalize failed OTP challenge:", error);
      }
      return res.status(503).json({
        success: false,
        message: failures.map(({ message }) => message).join(" "),
        failedChannels: failures.map(({ channel }) => channel),
        retryAfterSeconds: RESEND_COOLDOWN_MS / 1000,
      });
    }

    try {
      await setChallengeDeliveryStatus(user._id, now, "delivered");
    } catch (error) {
      logSafeError("Could not activate delivered OTP challenge:", error);
      return res.status(503).json({
        success: false,
        message:
          "Delivery could not be confirmed by the server. Request a new code after 60 seconds.",
        retryAfterSeconds: RESEND_COOLDOWN_MS / 1000,
      });
    }

    return res.status(200).json({
      success: true,
      message: "A verification code was sent to both registered contacts.",
      data: {
        email: maskEmail(user.email),
        phone: maskPhone(normalizedPhone),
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
    logSafeError("Send Verification Codes Error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to send verification codes.",
    });
  }
};

const verifyRegistration = async (req, res) => {
  try {
    const { email, phone, code } = req.body || {};
    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof phone !== "string" ||
      !PHONE_REGEX.test(phone.trim()) ||
      typeof code !== "string" ||
      !new RegExp(`^\\d{${OTP_LENGTH}}$`).test(code)
    ) {
      throw createHttpError(
        400,
        "Enter your registered email, phone number, and the six-digit verification code."
      );
    }

    const user = await User.findOne({
      email: normalizeEmail(email),
      deletedAt: null,
    });
    const now = new Date();
    const challenge = user
      ? await VerificationChallenge.findOne({ userId: user._id }).select(
          "+emailOtpHash +phoneOtpHash"
        )
      : null;

    if (user && user.isEmailVerified && user.isPhoneVerified) {
      return res.status(200).json({
        success: true,
        message: "Email and phone number are already verified.",
      });
    }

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

    const validCodes =
      challenge.phone === normalizePhone(phone) &&
      matchesOtp(challenge.emailOtpHash, hashOtp(user._id, "email", code)) &&
      matchesOtp(challenge.phoneOtpHash, hashOtp(user._id, "phone", code));

    if (!validCodes) {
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

    user.phone = challenge.phone;
    user.isEmailVerified = true;
    user.isPhoneVerified = true;
    await user.save();

    return res.status(200).json({
      success: true,
      message:
        "Email and phone number verified. You can now sign in if your account is active.",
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
  sendVerificationCodes,
  verifyRegistration,
};
