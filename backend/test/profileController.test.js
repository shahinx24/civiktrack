const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const authRoutes = require("../src/routes/authRoutes");
const { getMyProfile, updateMyProfile } = require("../src/controllers/profileController");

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

test("profile routes require authentication", async () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-secret";
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoutes);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const address = server.address();
    const origin = `http://127.0.0.1:${address.port}`;

    const getResponse = await fetch(`${origin}/api/auth/me`);
    const updateResponse = await fetch(`${origin}/api/auth/profile`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Updated Name" }),
    });

    assert.equal(getResponse.status, 401);
    assert.equal(updateResponse.status, 401);
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
    if (previousSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousSecret;
    }
  }
});

test("profile fetch returns safe authenticated account fields", async () => {
  const response = createResponse();
  await getMyProfile(
    {
      user: {
        _id: "507f1f77bcf86cd799439011",
        name: "Resident",
        email: "resident@example.com",
        phone: "9876543210",
        role: "resident",
        accountType: "user",
        accountStatus: "active",
        isEmailVerified: true,
        isPhoneVerified: false,
        profileImage: "https://example.test/profile.png",
      },
    },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.payload.data, {
    id: "507f1f77bcf86cd799439011",
    name: "Resident",
    email: "resident@example.com",
    role: "resident",
    accountType: "user",
    phone: "9876543210",
    profileImage: "https://example.test/profile.png",
    accountStatus: "active",
    isEmailVerified: true,
    isPhoneVerified: false,
  });
  assert.equal("passwordHash" in response.payload.data, false);
});

test("profile fetch returns saved resident location references", async () => {
  const response = createResponse();
  await getMyProfile(
    {
      user: {
        _id: "507f1f77bcf86cd799439011",
        name: "Resident",
        email: "resident@example.com",
        role: "resident",
        accountType: "user",
        localBodyId: "507f1f77bcf86cd799439012",
        areaId: "507f1f77bcf86cd799439013",
      },
    },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.payload.data.localBodyId, "507f1f77bcf86cd799439012");
  assert.equal(response.payload.data.areaId, "507f1f77bcf86cd799439013");
});

test("profile updates are disabled for name, email, and phone", async () => {
  const user = {
    _id: "507f1f77bcf86cd799439011",
    accountType: "user",
    name: "Resident",
    email: "resident@example.com",
    phone: "9876543210",
  };
  const original = { ...user };
  const bodies = [
    { name: "Updated Name" },
    { email: "updated@example.com" },
    { phone: "+919876543210" },
    { name: "Updated Name", phone: "+919876543210" },
  ];

  for (const body of bodies) {
    const response = createResponse();
    await updateMyProfile({ body, user }, response);
    assert.equal(response.statusCode, 403);
    assert.match(response.payload.message, /temporarily disabled/i);
    assert.deepEqual(user, original);
  }
});
