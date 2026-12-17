const test = require("node:test");
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const express = require("express");
const jwt = require("jsonwebtoken");
const Admin = require("../src/models/Admin");
const User = require("../src/models/User");
const VerificationChallenge = require("../src/models/VerificationChallenge");
const registerResident = require("../src/services/registration/residentRegistration");
const issueRoutes = require("../src/routes/issueRoutes");
const otpDelivery = require("../src/services/otpDelivery");
const { registerUser, login } = require("../src/controllers/authController");
const {
  sendVerificationCodes,
  verifyRegistration,
} = require("../src/controllers/verificationController");
const originalOtpDevMode = process.env.OTP_DEV_MODE;
process.env.OTP_DEV_MODE = "false";

test.after(() => {
  if (originalOtpDevMode === undefined) {
    delete process.env.OTP_DEV_MODE;
  } else {
    process.env.OTP_DEV_MODE = originalOtpDevMode;
  }
});

const createResponse = () => ({
  statusCode: null,
  payload: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    this.payload = payload;
    return this;
  },
});

const restoreMethods = (methods) => {
  methods.forEach(([target, key, original]) => {
    target[key] = original;
  });
};

test("user registration requires a phone number", async () => {
  const response = createResponse();
  await registerUser(
    {
      body: {
        name: "Resident",
        email: "resident@example.com",
        password: "password123",
      },
    },
    response
  );

  assert.equal(response.statusCode, 400);
  assert.match(response.payload.message, /phone number.*required/i);
});

test("resident registration allows a phone number used by another account", async () => {
  const methods = [
    [Admin, "findOne"],
    [User, "findOne"],
    [User, "create"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  const filters = [];
  let createdUser;
  Admin.findOne = async (filter) => {
    filters.push(filter);
    return null;
  };
  User.findOne = async (filter) => {
    filters.push(filter);
    return null;
  };
  User.create = async (data) => {
    createdUser = data;
    return data;
  };

  try {
    await registerResident({
      name: "Another Resident",
      email: "another@example.com",
      phone: "9876543210",
      password: "password123",
    });
    assert.equal(createdUser.phone, "9876543210");
    assert.equal(filters.every((filter) => "email" in filter), true);
  } finally {
    restoreMethods(originals);
  }
});

test("login blocks unverified user accounts after checking the password", async () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-jwt-secret";
  const methods = [
    [Admin, "findOne"],
    [User, "findOne"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  const account = {
    _id: "507f1f77bcf86cd799439011",
    email: "resident@example.com",
    role: "resident",
    accountStatus: "active",
    isBlacklisted: false,
    isEmailVerified: false,
    isPhoneVerified: false,
    comparePassword: async () => true,
  };
  Admin.findOne = () => ({ select: async () => null });
  User.findOne = () => ({ select: async () => account });

  try {
    const response = createResponse();
    await login(
      { body: { email: account.email, password: "password123" } },
      response
    );
    assert.equal(response.statusCode, 403);
    assert.equal(response.payload.code, "VERIFICATION_REQUIRED");
  } finally {
    restoreMethods(originals);
    if (previousSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousSecret;
    }
  }
});

test("protected user APIs reject accounts until both contacts are verified", async () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-jwt-secret";
  const originalFindById = User.findById;
  const userId = "507f1f77bcf86cd799439011";
  User.findById = async () => ({
    _id: userId,
    role: "resident",
    accountStatus: "active",
    isBlacklisted: false,
    isEmailVerified: true,
    isPhoneVerified: false,
  });
  const app = express();
  app.use("/api/issues", issueRoutes);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const address = server.address();
    const token = jwt.sign(
      { id: userId, role: "resident", accountType: "user" },
      process.env.JWT_SECRET
    );
    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/issues/my`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const payload = await response.json();

    assert.equal(response.status, 403);
    assert.equal(payload.code, "VERIFICATION_REQUIRED");
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
    User.findById = originalFindById;
    if (previousSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousSecret;
    }
  }
});

test("sending verification codes stores hashes and never returns the codes", async () => {
  const previousSecret = process.env.OTP_SECRET;
  process.env.OTP_SECRET = "test-otp-secret-that-is-at-least-32-characters";
  const methods = [
    [User, "findOne"],
    [VerificationChallenge, "findOne"],
    [VerificationChallenge, "findOneAndUpdate"],
    [VerificationChallenge, "updateOne"],
    [otpDelivery, "assertDeliveryConfigured"],
    [otpDelivery, "sendEmailOtp"],
    [otpDelivery, "sendPhoneOtp"],
    [otpDelivery, "sendEmailOtp"],
    [otpDelivery, "sendPhoneOtp"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  const captured = {};
  User.findOne = async () => ({
    _id: "507f1f77bcf86cd799439011",
    email: "resident@example.com",
    phone: "9876543210",
    isEmailVerified: false,
    isPhoneVerified: false,
  });
  VerificationChallenge.findOne = () => ({
    lean: async () => null,
  });
  VerificationChallenge.findOneAndUpdate = async (_filter, update) => {
    captured.challenge = update.$set;
  };
  VerificationChallenge.updateOne = async (_filter, update) => {
    captured.deliveryStatus = update.$set.deliveryStatus;
    return { matchedCount: 1 };
  };
  otpDelivery.assertDeliveryConfigured = () => {};
  otpDelivery.sendEmailOtp = async (_email, code) => {
    captured.sentToEmail = code;
  };
  otpDelivery.sendPhoneOtp = async (_phone, code) => {
    captured.sentToPhone = code;
  };

  try {
    const response = createResponse();
    await sendVerificationCodes(
      {
        body: {
          email: "resident@example.com",
          phone: "+919876543210",
        },
      },
      response
    );

    assert.equal(response.statusCode, 200);
    assert.match(captured.sentToEmail, /^\d{6}$/);
    assert.equal(captured.sentToPhone, captured.sentToEmail);
    assert.notEqual(captured.challenge.emailOtpHash, captured.sentToEmail);
    assert.notEqual(captured.challenge.phoneOtpHash, captured.sentToPhone);
    assert.equal(captured.challenge.deliveryStatus, "pending");
    assert.equal(captured.deliveryStatus, "delivered");
    assert.equal("emailCode" in response.payload, false);
    assert.equal("phoneCode" in response.payload, false);
    assert.deepEqual(response.payload.data, {
      email: "r***@example.com",
      phone: "*********3210",
      expiresInSeconds: 600,
      resendAfterSeconds: 60,
    });
  } finally {
    restoreMethods(originals);
    if (previousSecret === undefined) {
      delete process.env.OTP_SECRET;
    } else {
      process.env.OTP_SECRET = previousSecret;
    }
  }
});

test("send preflight reports missing OTP, email, and SMS configuration together", async () => {
  const names = [
    "OTP_SECRET",
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_SECURE",
    "SMTP_FROM",
    "SMTP_USER",
    "SMTP_PASS",
    "TWILIO_ACCOUNT_SID",
    "TWILIO_AUTH_TOKEN",
    "TWILIO_FROM_NUMBER",
  ];
  const previous = Object.fromEntries(
    names.map((name) => [name, process.env[name]])
  );
  names.forEach((name) => delete process.env[name]);

  try {
    const response = createResponse();
    await sendVerificationCodes(
      { body: { email: "resident@example.com", phone: "9876543210" } },
      response
    );

    assert.equal(response.statusCode, 503);
    assert.match(response.payload.message, /OTP_SECRET/);
    assert.match(response.payload.message, /SMTP_HOST/);
    assert.match(response.payload.message, /TWILIO_ACCOUNT_SID/);
    assert.deepEqual(response.payload.failedChannels, ["email", "sms"]);
  } finally {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = value;
      }
    }
  }
});

test("partial delivery reports the failed channel and invalidates the OTP", async () => {
  const previousSecret = process.env.OTP_SECRET;
  process.env.OTP_SECRET = "test-otp-secret-that-is-at-least-32-characters";
  const methods = [
    [User, "findOne"],
    [VerificationChallenge, "findOne"],
    [VerificationChallenge, "findOneAndUpdate"],
    [VerificationChallenge, "updateOne"],
    [otpDelivery, "assertDeliveryConfigured"],
    [otpDelivery, "sendEmailOtp"],
    [otpDelivery, "sendPhoneOtp"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  const originalConsoleError = console.error;
  const logs = [];
  const captured = {};
  User.findOne = async () => ({
    _id: "507f1f77bcf86cd799439011",
    email: "resident@example.com",
    phone: "9876543210",
    isEmailVerified: false,
    isPhoneVerified: false,
  });
  VerificationChallenge.findOne = () => ({ lean: async () => null });
  VerificationChallenge.findOneAndUpdate = async (_filter, update) => {
    captured.challenge = update.$set;
    return {};
  };
  VerificationChallenge.updateOne = async (_filter, update) => {
    captured.deliveryStatus = update.$set.deliveryStatus;
    return { matchedCount: 1 };
  };
  otpDelivery.assertDeliveryConfigured = () => {};
  otpDelivery.sendEmailOtp = async (_email, code) => {
    captured.emailCode = code;
    const error = new Error("private provider response");
    error.safeMessage =
      "Email delivery failed: SMTP authentication was rejected; check SMTP_USER and SMTP_PASS.";
    throw error;
  };
  otpDelivery.sendPhoneOtp = async (_phone, code) => {
    captured.phoneCode = code;
  };
  console.error = (...args) => logs.push(args.join(" "));

  try {
    const response = createResponse();
    await sendVerificationCodes(
      { body: { email: "resident@example.com", phone: "9876543210" } },
      response
    );

    assert.equal(response.statusCode, 503);
    assert.deepEqual(response.payload.failedChannels, ["email"]);
    assert.match(response.payload.message, /SMTP authentication/);
    assert.equal(captured.phoneCode, captured.emailCode);
    assert.equal(captured.deliveryStatus, "failed");
    assert.equal(JSON.stringify(response.payload).includes(captured.emailCode), false);
    assert.equal(logs.join(" ").includes(captured.emailCode), false);
    assert.equal(logs.join(" ").includes("private provider response"), false);
  } finally {
    restoreMethods(originals);
    console.error = originalConsoleError;
    if (previousSecret === undefined) {
      delete process.env.OTP_SECRET;
    } else {
      process.env.OTP_SECRET = previousSecret;
    }
  }
});

test("development mode logs one OTP without sending or returning it", async () => {
  const previousSecret = process.env.OTP_SECRET;
  const previousMode = process.env.OTP_DEV_MODE;
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.OTP_SECRET = "test-otp-secret-that-is-at-least-32-characters";
  process.env.OTP_DEV_MODE = "true";
  process.env.NODE_ENV = "development";
  const methods = [
    [User, "findOne"],
    [VerificationChallenge, "findOne"],
    [VerificationChallenge, "findOneAndUpdate"],
    [VerificationChallenge, "updateOne"],
    [otpDelivery, "assertDeliveryConfigured"],
    [otpDelivery, "sendEmailOtp"],
    [otpDelivery, "sendPhoneOtp"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  const originalConsoleInfo = console.info;
  const captured = {};
  User.findOne = async () => ({
    _id: "507f1f77bcf86cd799439011",
    email: "resident@example.com",
    phone: "9876543210",
    isEmailVerified: false,
    isPhoneVerified: false,
  });
  VerificationChallenge.findOne = () => ({ lean: async () => null });
  VerificationChallenge.findOneAndUpdate = async (_filter, update) => {
    captured.challenge = update.$set;
    return {};
  };
  VerificationChallenge.updateOne = async (_filter, update) => {
    captured.deliveryStatus = update.$set.deliveryStatus;
    return { matchedCount: 1 };
  };
  otpDelivery.assertDeliveryConfigured = () => {
    throw new Error("Development mode must not require delivery providers.");
  };
  otpDelivery.sendEmailOtp = async () => {
    throw new Error("Development mode must not send email.");
  };
  otpDelivery.sendPhoneOtp = async () => {
    throw new Error("Development mode must not send SMS.");
  };
  console.info = (message) => {
    captured.terminalMessage = message;
  };

  try {
    const response = createResponse();
    await sendVerificationCodes(
      { body: { email: "resident@example.com", phone: "9876543210" } },
      response
    );

    const code = captured.terminalMessage.match(/: (\d{6})$/)?.[1];
    assert.equal(response.statusCode, 200);
    assert.match(response.payload.message, /no email or SMS was sent/);
    assert.ok(code);
    assert.equal(captured.deliveryStatus, "development");
    assert.equal(JSON.stringify(response.payload).includes(code), false);
    assert.notEqual(captured.challenge.emailOtpHash, code);
    assert.notEqual(captured.challenge.phoneOtpHash, code);
  } finally {
    restoreMethods(originals);
    console.info = originalConsoleInfo;
    if (previousSecret === undefined) {
      delete process.env.OTP_SECRET;
    } else {
      process.env.OTP_SECRET = previousSecret;
    }
    if (previousMode === undefined) {
      delete process.env.OTP_DEV_MODE;
    } else {
      process.env.OTP_DEV_MODE = previousMode;
    }
    if (previousNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousNodeEnv;
    }
  }
});

test("development mode is rejected in production", () => {
  const previousMode = process.env.OTP_DEV_MODE;
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.OTP_DEV_MODE = "true";
  process.env.NODE_ENV = "production";

  try {
    assert.throws(
      () => otpDelivery.assertDevelopmentModeAllowed(),
      /OTP_DEV_MODE cannot be enabled in production/
    );
  } finally {
    if (previousMode === undefined) {
      delete process.env.OTP_DEV_MODE;
    } else {
      process.env.OTP_DEV_MODE = previousMode;
    }
    if (previousNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousNodeEnv;
    }
  }
});

test("verification code resend is rate limited", async () => {
  const previousSecret = process.env.OTP_SECRET;
  process.env.OTP_SECRET = "test-otp-secret-that-is-at-least-32-characters";
  const methods = [
    [User, "findOne"],
    [VerificationChallenge, "findOne"],
    [VerificationChallenge, "findOneAndUpdate"],
    [otpDelivery, "assertDeliveryConfigured"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  User.findOne = async () => ({
    _id: "507f1f77bcf86cd799439011",
    email: "resident@example.com",
    phone: "9876543210",
    isEmailVerified: false,
    isPhoneVerified: false,
  });
  VerificationChallenge.findOne = () => ({
    lean: async () => ({
      sentAt: new Date(Date.now() - 2_000),
      sendCount: 1,
      sendWindowStartedAt: new Date(),
    }),
  });
  VerificationChallenge.findOneAndUpdate = async () => {
    const error = new Error("Duplicate challenge upsert.");
    error.code = 11000;
    throw error;
  };
  otpDelivery.assertDeliveryConfigured = () => {};

  try {
    const response = createResponse();
    await sendVerificationCodes(
      { body: { email: "resident@example.com", phone: "9876543210" } },
      response
    );
    assert.equal(response.statusCode, 429);
    assert.ok(response.payload.retryAfterSeconds > 0);
  } finally {
    restoreMethods(originals);
    if (previousSecret === undefined) {
      delete process.env.OTP_SECRET;
    } else {
      process.env.OTP_SECRET = previousSecret;
    }
  }
});

test("verification code sends are limited to five per 24-hour window", async () => {
  const previousSecret = process.env.OTP_SECRET;
  process.env.OTP_SECRET = "test-otp-secret-that-is-at-least-32-characters";
  const methods = [
    [User, "findOne"],
    [VerificationChallenge, "findOne"],
    [VerificationChallenge, "findOneAndUpdate"],
    [otpDelivery, "assertDeliveryConfigured"],
    [otpDelivery, "sendEmailOtp"],
    [otpDelivery, "sendPhoneOtp"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  const now = Date.now();
  User.findOne = async () => ({
    _id: "507f1f77bcf86cd799439011",
    email: "resident@example.com",
    phone: "9876543210",
    isEmailVerified: false,
    isPhoneVerified: false,
  });
  VerificationChallenge.findOne = () => ({
    lean: async () => ({
      sentAt: new Date(now - 2 * 60 * 1000),
      sendCount: 5,
      sendWindowStartedAt: new Date(now - 12 * 60 * 60 * 1000),
    }),
  });
  VerificationChallenge.findOneAndUpdate = async () => {
    throw new Error("A rate-limited challenge must not be updated.");
  };
  otpDelivery.assertDeliveryConfigured = () => {};
  otpDelivery.sendEmailOtp = async () => {
    throw new Error("A rate-limited OTP must not be delivered.");
  };
  otpDelivery.sendPhoneOtp = otpDelivery.sendEmailOtp;

  try {
    const response = createResponse();
    await sendVerificationCodes(
      { body: { email: "resident@example.com", phone: "9876543210" } },
      response
    );
    assert.equal(response.statusCode, 429);
    assert.ok(response.payload.retryAfterSeconds > 11 * 60 * 60);
  } finally {
    restoreMethods(originals);
    if (previousSecret === undefined) {
      delete process.env.OTP_SECRET;
    } else {
      process.env.OTP_SECRET = previousSecret;
    }
  }
});

test("verification accepts one shared code and consumes the challenge", async () => {
  const previousSecret = process.env.OTP_SECRET;
  process.env.OTP_SECRET = "test-otp-secret-that-is-at-least-32-characters";
  const userId = "507f1f77bcf86cd799439011";
  const code = "123456";
  const hashCode = (channel, code) =>
    createHmac("sha256", process.env.OTP_SECRET)
      .update(`${userId}:${channel}:${code}`)
      .digest("hex");
  const methods = [
    [User, "findOne"],
    [VerificationChallenge, "findOne"],
    [VerificationChallenge, "findOneAndDelete"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  const user = {
    _id: userId,
    email: "resident@example.com",
    phone: undefined,
    isEmailVerified: false,
    isPhoneVerified: false,
    save: async () => {},
  };
  const challenge = {
    _id: "607f1f77bcf86cd799439011",
    phone: "+919876543210",
    deliveryStatus: "delivered",
    emailOtpHash: hashCode("email", code),
    phoneOtpHash: hashCode("phone", code),
    attempts: 0,
    sentAt: new Date(),
    codeExpiresAt: new Date(Date.now() + 60_000),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  };
  let consumed = false;
  User.findOne = async () => user;
  VerificationChallenge.findOne = () => ({
    select: async () => challenge,
  });
  VerificationChallenge.findOneAndDelete = async () => {
    consumed = true;
    return challenge;
  };

  try {
    const response = createResponse();
    await verifyRegistration(
      {
        body: {
          email: user.email,
          phone: "9876543210",
          code,
        },
      },
      response
    );

    assert.equal(response.statusCode, 200);
    assert.equal(response.payload.data.isEmailVerified, true);
    assert.equal(response.payload.data.isPhoneVerified, true);
    assert.equal(user.phone, challenge.phone);
    assert.equal(consumed, true);
  } finally {
    restoreMethods(originals);
    if (previousSecret === undefined) {
      delete process.env.OTP_SECRET;
    } else {
      process.env.OTP_SECRET = previousSecret;
    }
  }
});

test("incorrect verification codes increment the attempt counter", async () => {
  const previousSecret = process.env.OTP_SECRET;
  process.env.OTP_SECRET = "test-otp-secret-that-is-at-least-32-characters";
  const methods = [
    [User, "findOne"],
    [VerificationChallenge, "findOne"],
    [VerificationChallenge, "updateOne"],
    [VerificationChallenge, "findOneAndDelete"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  let attemptsIncremented = false;
  User.findOne = async () => ({
    _id: "507f1f77bcf86cd799439011",
    isEmailVerified: false,
    isPhoneVerified: false,
  });
  VerificationChallenge.findOne = () => ({
    select: async () => ({
      _id: "607f1f77bcf86cd799439011",
      phone: "9876543210",
      deliveryStatus: "delivered",
      emailOtpHash: "0".repeat(64),
      phoneOtpHash: "1".repeat(64),
      attempts: 0,
      sentAt: new Date(),
      codeExpiresAt: new Date(Date.now() + 60_000),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    }),
  });
  VerificationChallenge.updateOne = async () => {
    attemptsIncremented = true;
  };
  VerificationChallenge.findOneAndDelete = async () => {
    throw new Error("Invalid codes must not consume the challenge.");
  };

  try {
    const response = createResponse();
    await verifyRegistration(
      {
        body: {
          email: "resident@example.com",
          phone: "9876543210",
          code: "111111",
        },
      },
      response
    );
    assert.equal(response.statusCode, 400);
    assert.equal(attemptsIncremented, true);
  } finally {
    restoreMethods(originals);
    if (previousSecret === undefined) {
      delete process.env.OTP_SECRET;
    } else {
      process.env.OTP_SECRET = previousSecret;
    }
  }
});

test("expired or undelivered codes cannot verify either contact", async () => {
  const previousSecret = process.env.OTP_SECRET;
  process.env.OTP_SECRET = "test-otp-secret-that-is-at-least-32-characters";
  const userId = "507f1f77bcf86cd799439011";
  const code = "123456";
  const hashCode = (channel) =>
    createHmac("sha256", process.env.OTP_SECRET)
      .update(`${userId}:${channel}:${code}`)
      .digest("hex");
  const methods = [
    [User, "findOne"],
    [VerificationChallenge, "findOne"],
    [VerificationChallenge, "findOneAndDelete"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  let consumed = false;
  const user = {
    _id: userId,
    email: "resident@example.com",
    isEmailVerified: false,
    isPhoneVerified: false,
  };
  const challenge = {
    _id: "607f1f77bcf86cd799439011",
    phone: "+919876543210",
    emailOtpHash: hashCode("email"),
    phoneOtpHash: hashCode("phone"),
    attempts: 0,
    sentAt: new Date(),
    codeExpiresAt: new Date(Date.now() + 60_000),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    deliveryStatus: "failed",
  };
  User.findOne = async () => user;
  VerificationChallenge.findOne = () => ({
    select: async () => challenge,
  });
  VerificationChallenge.findOneAndDelete = async () => {
    consumed = true;
    return challenge;
  };

  try {
    const request = {
      body: {
        email: user.email,
        phone: "9876543210",
        code,
      },
    };
    const failedDeliveryResponse = createResponse();
    await verifyRegistration(request, failedDeliveryResponse);
    assert.equal(failedDeliveryResponse.statusCode, 400);
    assert.equal(consumed, false);

    challenge.deliveryStatus = "delivered";
    challenge.codeExpiresAt = new Date(Date.now() - 1);
    const expiredResponse = createResponse();
    await verifyRegistration(request, expiredResponse);
    assert.equal(expiredResponse.statusCode, 400);
    assert.equal(consumed, false);
  } finally {
    restoreMethods(originals);
    if (previousSecret === undefined) {
      delete process.env.OTP_SECRET;
    } else {
      process.env.OTP_SECRET = previousSecret;
    }
  }
});
