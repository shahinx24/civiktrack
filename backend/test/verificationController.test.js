const test = require("node:test");
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const jwt = require("jsonwebtoken");
const Admin = require("../src/models/Admin");
const Area = require("../src/models/Area");
const LocalBody = require("../src/models/LocalBody");
const User = require("../src/models/User");
const VerificationChallenge = require("../src/models/VerificationChallenge");
const registerResident = require("../src/services/registration/residentRegistration");
const otpDelivery = require("../src/services/otpDelivery");
const {
  registerUser,
  login,
} = require("../src/controllers/authController");
const {
  sendVerificationCode,
  verifyRegistration,
} = require("../src/controllers/verificationController");
const { protect } = require("../src/middleware/authMiddleware");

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

const saveEnvironment = (names) =>
  Object.fromEntries(names.map((name) => [name, process.env[name]]));

const restoreEnvironment = (saved) => {
  for (const [name, value] of Object.entries(saved)) {
    if (value === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = value;
    }
  }
};

const TEST_OTP_SECRET = "test-otp-secret-that-is-at-least-32-characters";
const createOtpHash = (userId, code) =>
  createHmac("sha256", process.env.OTP_SECRET)
    .update(`${userId}:email:${code}`)
    .digest("hex");

test("registration still requires a phone number as profile information", async () => {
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

test("resident registration stores profile phone data and requires email verification", async () => {
  const methods = [
    [Admin, "findOne"],
    [LocalBody, "findOne"],
    [Area, "findOne"],
    [User, "findOne"],
    [User, "create"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  const localBodyId = "507f1f77bcf86cd799439012";
  const areaId = "507f1f77bcf86cd799439013";
  const user = {
    _id: "507f1f77bcf86cd799439011",
    name: "Resident",
    email: "resident@example.com",
    phone: "9876543210",
    role: "resident",
    accountStatus: "active",
    isEmailVerified: false,
    isPhoneVerified: false,
    localBodyId,
    areaId,
  };
  let createdUser;
  Admin.findOne = async () => null;
  LocalBody.findOne = async (filter) => {
    assert.deepEqual(filter, { _id: localBodyId, isActive: true });
    return { _id: localBodyId };
  };
  Area.findOne = async (filter) => {
    assert.deepEqual(filter, {
      _id: areaId,
      localBodyId,
      isActive: true,
    });
    return { _id: areaId };
  };
  User.findOne = async () => null;
  User.create = async (data) => {
    createdUser = data;
    return user;
  };

  try {
    const response = createResponse();
    await registerUser(
      {
        body: {
          name: user.name,
          email: user.email,
          phone: user.phone,
          password: "password123",
          localBodyId,
          areaId,
        },
      },
      response
    );

    assert.equal(response.statusCode, 201);
    assert.equal(createdUser.phone, user.phone);
    assert.equal(String(createdUser.localBodyId), localBodyId);
    assert.equal(String(createdUser.areaId), areaId);
    assert.equal(response.payload.user.isEmailVerified, false);
    assert.equal(response.payload.user.localBodyId, localBodyId);
    assert.equal(response.payload.user.areaId, areaId);
    assert.match(response.payload.message, /verify your email/i);
  } finally {
    restoreMethods(originals);
  }
});

test("resident registration rejects an area outside the selected local body", async () => {
  const methods = [
    [Admin, "findOne"],
    [LocalBody, "findOne"],
    [Area, "findOne"],
    [User, "findOne"],
    [User, "create"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  const localBodyId = "507f1f77bcf86cd799439012";
  const areaId = "507f1f77bcf86cd799439013";
  LocalBody.findOne = async () => ({ _id: localBodyId });
  Area.findOne = async (filter) => {
    assert.equal(filter.localBodyId, localBodyId);
    return null;
  };
  User.findOne = async () => null;
  Admin.findOne = async () => null;
  User.create = async () => {
    throw new Error("User must not be created for an unrelated area.");
  };

  try {
    const response = createResponse();
    await registerUser(
      {
        body: {
          name: "Resident",
          email: "resident@example.com",
          phone: "9876543210",
          password: "password123",
          localBodyId,
          areaId,
        },
      },
      response
    );

    assert.equal(response.statusCode, 400);
    assert.match(response.payload.message, /does not belong to the selected Local Body/i);
  } finally {
    restoreMethods(originals);
  }
});

test("sending email OTP stores a keyed hash and never returns the code", async () => {
  const savedEnvironment = saveEnvironment(["OTP_SECRET"]);
  process.env.OTP_SECRET = TEST_OTP_SECRET;
  const methods = [
    [User, "findOne"],
    [VerificationChallenge, "findOne"],
    [VerificationChallenge, "findOneAndUpdate"],
    [VerificationChallenge, "updateOne"],
    [otpDelivery, "assertEmailConfigured"],
    [otpDelivery, "sendEmailOtp"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  const userId = "507f1f77bcf86cd799439011";
  const captured = {};

  User.findOne = async () => ({
    _id: userId,
    email: "resident@example.com",
    isEmailVerified: false,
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
  otpDelivery.assertEmailConfigured = () => {};
  otpDelivery.sendEmailOtp = async (email, code) => {
    captured.email = email;
    captured.code = code;
  };

  try {
    const response = createResponse();
    await sendVerificationCode(
      { body: { email: "Resident@example.com" } },
      response
    );

    assert.equal(response.statusCode, 200);
    assert.equal(captured.email, "resident@example.com");
    assert.match(captured.code, /^\d{6}$/);
    assert.equal(
      captured.challenge.emailOtpHash,
      createOtpHash(userId, captured.code)
    );
    assert.equal(captured.challenge.deliveryStatus, "pending");
    assert.equal(captured.deliveryStatus, "delivered");
    assert.equal("phoneOtpHash" in captured.challenge, false);
    assert.equal(JSON.stringify(response.payload).includes(captured.code), false);
    assert.deepEqual(response.payload.data, {
      email: "r***@example.com",
      expiresInSeconds: 600,
      resendAfterSeconds: 60,
    });
  } finally {
    restoreMethods(originals);
    restoreEnvironment(savedEnvironment);
  }
});

test("email verification preflight reports missing OTP and SMTP configuration", async () => {
  const names = [
    "OTP_SECRET",
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_SECURE",
    "SMTP_FROM",
    "SMTP_USER",
    "SMTP_PASS",
  ];
  const savedEnvironment = saveEnvironment(names);
  names.forEach((name) => delete process.env[name]);

  try {
    const response = createResponse();
    await sendVerificationCode(
      { body: { email: "resident@example.com" } },
      response
    );

    assert.equal(response.statusCode, 503);
    assert.match(response.payload.message, /OTP_SECRET/);
    assert.match(response.payload.message, /SMTP_HOST/);
    assert.deepEqual(response.payload.failedChannels, ["email"]);
  } finally {
    restoreEnvironment(savedEnvironment);
  }
});

test("resend requests honor the cooldown", async () => {
  const savedEnvironment = saveEnvironment(["OTP_SECRET"]);
  process.env.OTP_SECRET = TEST_OTP_SECRET;
  const methods = [
    [User, "findOne"],
    [VerificationChallenge, "findOne"],
    [VerificationChallenge, "findOneAndUpdate"],
    [otpDelivery, "assertEmailConfigured"],
    [otpDelivery, "sendEmailOtp"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  User.findOne = async () => ({
    _id: "507f1f77bcf86cd799439011",
    email: "resident@example.com",
    isEmailVerified: false,
  });
  VerificationChallenge.findOne = () => ({
    lean: async () => ({
      sentAt: new Date(Date.now() - 2_000),
      sendCount: 1,
      sendWindowStartedAt: new Date(),
    }),
  });
  VerificationChallenge.findOneAndUpdate = async () => {
    throw new Error("A cooldown-limited challenge must not be updated.");
  };
  otpDelivery.assertEmailConfigured = () => {};
  otpDelivery.sendEmailOtp = async () => {
    throw new Error("A cooldown-limited code must not be sent.");
  };

  try {
    const response = createResponse();
    await sendVerificationCode(
      { body: { email: "resident@example.com" } },
      response
    );
    assert.equal(response.statusCode, 429);
    assert.ok(response.payload.retryAfterSeconds > 0);
  } finally {
    restoreMethods(originals);
    restoreEnvironment(savedEnvironment);
  }
});

test("resend requests remain limited to five per 24-hour window", async () => {
  const savedEnvironment = saveEnvironment(["OTP_SECRET"]);
  process.env.OTP_SECRET = TEST_OTP_SECRET;
  const methods = [
    [User, "findOne"],
    [VerificationChallenge, "findOne"],
    [VerificationChallenge, "findOneAndUpdate"],
    [otpDelivery, "assertEmailConfigured"],
    [otpDelivery, "sendEmailOtp"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  const now = Date.now();
  User.findOne = async () => ({
    _id: "507f1f77bcf86cd799439011",
    email: "resident@example.com",
    isEmailVerified: false,
  });
  VerificationChallenge.findOne = () => ({
    lean: async () => ({
      sentAt: new Date(now - 2 * 60 * 1000),
      sendCount: 5,
      sendWindowStartedAt: new Date(now - 12 * 60 * 60 * 1000),
    }),
  });
  VerificationChallenge.findOneAndUpdate = async () => {
    throw new Error("A daily-limited challenge must not be updated.");
  };
  otpDelivery.assertEmailConfigured = () => {};
  otpDelivery.sendEmailOtp = async () => {
    throw new Error("A daily-limited code must not be sent.");
  };

  try {
    const response = createResponse();
    await sendVerificationCode(
      { body: { email: "resident@example.com" } },
      response
    );
    assert.equal(response.statusCode, 429);
    assert.ok(response.payload.retryAfterSeconds > 11 * 60 * 60);
  } finally {
    restoreMethods(originals);
    restoreEnvironment(savedEnvironment);
  }
});

test("a valid email code verifies the email and consumes the challenge", async () => {
  const savedEnvironment = saveEnvironment(["OTP_SECRET"]);
  process.env.OTP_SECRET = TEST_OTP_SECRET;
  const userId = "507f1f77bcf86cd799439011";
  const code = "123456";
  const methods = [
    [User, "findOne"],
    [VerificationChallenge, "findOne"],
    [VerificationChallenge, "findOneAndDelete"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  let consumed = false;
  let userSaved = false;
  const user = {
    _id: userId,
    email: "resident@example.com",
    phone: "9876543210",
    isEmailVerified: false,
    isPhoneVerified: false,
    save: async function () {
      userSaved = true;
    },
  };
  const challenge = {
    _id: "607f1f77bcf86cd799439011",
    emailOtpHash: createOtpHash(userId, code),
    deliveryStatus: "delivered",
    attempts: 0,
    sentAt: new Date(Date.now() - 1_000),
    codeExpiresAt: new Date(Date.now() + 60_000),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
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
    const response = createResponse();
    await verifyRegistration(
      { body: { email: user.email, code } },
      response
    );

    assert.equal(response.statusCode, 200);
    assert.equal(response.payload.data.isEmailVerified, true);
    assert.equal(response.payload.data.isPhoneVerified, false);
    assert.equal(user.isEmailVerified, true);
    assert.equal(userSaved, true);
    assert.equal(consumed, true);
  } finally {
    restoreMethods(originals);
    restoreEnvironment(savedEnvironment);
  }
});

test("incorrect email codes increment the attempt counter", async () => {
  const savedEnvironment = saveEnvironment(["OTP_SECRET"]);
  process.env.OTP_SECRET = TEST_OTP_SECRET;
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
  });
  VerificationChallenge.findOne = () => ({
    select: async () => ({
      _id: "607f1f77bcf86cd799439011",
      emailOtpHash: "0".repeat(64),
      deliveryStatus: "delivered",
      attempts: 0,
      sentAt: new Date(),
      codeExpiresAt: new Date(Date.now() + 60_000),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    }),
  });
  VerificationChallenge.updateOne = async (_filter, update) => {
    attemptsIncremented = update.$inc.attempts === 1;
  };
  VerificationChallenge.findOneAndDelete = async () => {
    throw new Error("An invalid code must not consume the challenge.");
  };

  try {
    const response = createResponse();
    await verifyRegistration(
      { body: { email: "resident@example.com", code: "111111" } },
      response
    );
    assert.equal(response.statusCode, 400);
    assert.equal(attemptsIncremented, true);
  } finally {
    restoreMethods(originals);
    restoreEnvironment(savedEnvironment);
  }
});

test("expired and attempt-limited email codes cannot verify an account", async () => {
  const savedEnvironment = saveEnvironment(["OTP_SECRET"]);
  process.env.OTP_SECRET = TEST_OTP_SECRET;
  const methods = [
    [User, "findOne"],
    [VerificationChallenge, "findOne"],
    [VerificationChallenge, "findOneAndDelete"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  const user = {
    _id: "507f1f77bcf86cd799439011",
    email: "resident@example.com",
    isEmailVerified: false,
  };
  User.findOne = async () => user;
  const expiredChallenge = {
    _id: "607f1f77bcf86cd799439011",
    emailOtpHash: createOtpHash(user._id, "123456"),
    deliveryStatus: "delivered",
    attempts: 0,
    sentAt: new Date(),
    codeExpiresAt: new Date(Date.now() - 1),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  };
  let challenge = expiredChallenge;
  VerificationChallenge.findOne = () => ({
    select: async () => challenge,
  });
  VerificationChallenge.findOneAndDelete = async () => {
    throw new Error("An expired or locked code must not be consumed.");
  };

  try {
    const request = {
      body: { email: user.email, code: "123456" },
    };
    const expiredResponse = createResponse();
    await verifyRegistration(request, expiredResponse);
    assert.equal(expiredResponse.statusCode, 400);

    challenge = {
      ...expiredChallenge,
      codeExpiresAt: new Date(Date.now() + 60_000),
      attempts: 5,
    };
    const limitedResponse = createResponse();
    await verifyRegistration(request, limitedResponse);
    assert.equal(limitedResponse.statusCode, 400);
  } finally {
    restoreMethods(originals);
    restoreEnvironment(savedEnvironment);
  }
});

test("login permits an email-verified account without phone verification", async () => {
  const savedEnvironment = saveEnvironment(["JWT_SECRET"]);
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
    isEmailVerified: true,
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
    assert.equal(response.statusCode, 200);
    assert.equal(response.payload.accountType, "user");
    assert.ok(response.payload.token);
  } finally {
    restoreMethods(originals);
    restoreEnvironment(savedEnvironment);
  }
});

test("protected user APIs require email verification, not phone verification", async () => {
  const savedEnvironment = saveEnvironment(["JWT_SECRET"]);
  process.env.JWT_SECRET = "test-jwt-secret";
  const originalFindById = User.findById;
  const userId = "507f1f77bcf86cd799439011";
  const token = jwt.sign(
    { id: userId, role: "resident", accountType: "user" },
    process.env.JWT_SECRET
  );
  let nextCalled = false;
  User.findById = async () => ({
    _id: userId,
    role: "resident",
    accountStatus: "active",
    isBlacklisted: false,
    isEmailVerified: true,
    isPhoneVerified: false,
  });

  try {
    const response = createResponse();
    await protect(
      { headers: { authorization: `Bearer ${token}` } },
      response,
      () => {
        nextCalled = true;
      }
    );
    assert.equal(nextCalled, true);
    assert.equal(response.statusCode, null);
  } finally {
    User.findById = originalFindById;
    restoreEnvironment(savedEnvironment);
  }
});
