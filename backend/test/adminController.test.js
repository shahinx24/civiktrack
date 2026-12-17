const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const mongoose = require("mongoose");
const adminMasterDataRoutes = require("../src/routes/adminMasterDataRoutes");
const adminUserRoutes = require("../src/routes/adminUserRoutes");
const User = require("../src/models/User");
const {
  getAdminUsers,
  getAdminUserById,
  updateAdminUserStatus,
  updateAdminUserBlacklist,
} = require("../src/controllers/adminUserController");
const {
  getAdminMasterData,
  createAdminMasterData,
  getAdminAuditLogs,
} = require("../src/controllers/adminMasterDataController");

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

test("admin user and configuration routes require authentication", async () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-secret";
  const app = express();
  app.use("/api/admin/users", adminUserRoutes);
  app.use("/api/admin", adminMasterDataRoutes);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const address = server.address();
    const origin = `http://127.0.0.1:${address.port}`;
    for (const path of ["/api/admin/users", "/api/admin/departments"]) {
      const response = await fetch(`${origin}${path}`);
      assert.equal(response.status, 401);
    }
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

test("admin user directory validates filters and pagination before querying", async () => {
  const cases = [
    [{ query: { role: "admin" } }, /role filter/i],
    [{ query: { accountStatus: "deleted" } }, /status filter/i],
    [{ query: { isBlacklisted: "yes" } }, /blacklist filter/i],
    [{ query: { page: "0" } }, /positive integers/i],
  ];

  for (const [request, expectedMessage] of cases) {
    const response = createResponse();
    await getAdminUsers(request, response);
    assert.equal(response.statusCode, 400);
    assert.match(response.payload.message, expectedMessage);
  }
});

test("admin user actions reject invalid IDs and pending status values", async () => {
  const invalidIdResponse = createResponse();
  await getAdminUserById({ params: { id: "invalid" } }, invalidIdResponse);
  assert.equal(invalidIdResponse.statusCode, 400);

  const invalidStatusResponse = createResponse();
  await updateAdminUserStatus(
    { params: { id: "507f1f77bcf86cd799439011" }, body: { accountStatus: "pending" } },
    invalidStatusResponse
  );
  assert.equal(invalidStatusResponse.statusCode, 400);
  assert.match(invalidStatusResponse.payload.message, /active, blocked, or suspended/i);
});

test("pending users cannot be activated outside their approval workflow", async () => {
  const originalStartSession = mongoose.startSession;
  const originalFindOne = User.findOne;
  mongoose.startSession = async () => ({
    withTransaction: async (callback) => callback({}),
    endSession: async () => {},
  });
  User.findOne = () => ({
    session: async () => ({ accountStatus: "pending" }),
  });

  try {
    const response = createResponse();
    await updateAdminUserStatus(
      {
        params: { id: "507f1f77bcf86cd799439011" },
        body: { accountStatus: "active" },
      },
      response
    );
    assert.equal(response.statusCode, 409);
    assert.match(response.payload.message, /approval workflow/i);
  } finally {
    mongoose.startSession = originalStartSession;
    User.findOne = originalFindOne;
  }
});

test("blacklist updates require a bounded non-empty reason", async () => {
  for (const reason of [undefined, "", "   ", "x".repeat(501)]) {
    const response = createResponse();
    await updateAdminUserBlacklist(
      {
        params: { id: "507f1f77bcf86cd799439011" },
        body: { isBlacklisted: true, reason },
      },
      response
    );
    assert.equal(response.statusCode, 400);
    assert.match(response.payload.message, /reason/i);
  }
});

test("admin configuration routes reject unknown resources and malformed filters", async () => {
  const unknownResourceResponse = createResponse();
  await getAdminMasterData(
    { query: {} },
    unknownResourceResponse,
    "unknown-resource"
  );
  assert.equal(unknownResourceResponse.statusCode, 404);

  const invalidFilterResponse = createResponse();
  await getAdminMasterData(
    { query: { isActive: "sometimes" } },
    invalidFilterResponse,
    "departments"
  );
  assert.equal(invalidFilterResponse.statusCode, 400);

  const invalidCreateResponse = createResponse();
  await createAdminMasterData(
    { body: { unsupported: true } },
    invalidCreateResponse,
    "departments"
  );
  assert.equal(invalidCreateResponse.statusCode, 400);
  assert.match(invalidCreateResponse.payload.message, /unsupported configuration field/i);
});

test("audit log endpoint rejects unknown action filters", async () => {
  const response = createResponse();
  await getAdminAuditLogs({ query: { action: "made_up_action" } }, response);
  assert.equal(response.statusCode, 400);
  assert.match(response.payload.message, /audit action/i);
});
