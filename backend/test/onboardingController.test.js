const test = require("node:test");
const assert = require("node:assert/strict");
const User = require("../src/models/User");
const Admin = require("../src/models/Admin");
const { getTutorialStatus, completeTutorial } = require("../src/controllers/onboardingController");

const response = () => ({
  statusCode: null,
  payload: null,
  status(code) { this.statusCode = code; return this; },
  json(payload) { this.payload = payload; return this; },
});

const withStub = async (target, key, replacement, callback) => {
  const original = target[key];
  target[key] = replacement;
  try { await callback(); } finally { target[key] = original; }
};

test("tutorial status reads completion state from the authenticated resident account", async () => {
  const completedAt = new Date("2026-12-30T00:00:00.000Z");
  let selectedFields;
  const query = {
    select(fields) { selectedFields = fields; return this; },
    lean: async () => ({ tutorialCompletedAt: completedAt }),
  };
  await withStub(User, "findById", (id) => {
    assert.equal(id, "resident-id");
    return query;
  }, async () => {
    const res = response();
    await getTutorialStatus({ user: { _id: "resident-id", accountType: "user" } }, res);
    assert.equal(selectedFields, "tutorialCompletedAt");
    assert.equal(res.statusCode, 200);
    assert.equal(res.payload.data.completedAt, completedAt);
  });
});

test("tutorial completion is stored on the authenticated admin account", async () => {
  const completedAt = new Date("2026-12-30T00:00:00.000Z");
  let updateArgs;
  const query = { lean: async () => ({ tutorialCompletedAt: completedAt }) };
  await withStub(Admin, "findByIdAndUpdate", (...args) => {
    updateArgs = args;
    return query;
  }, async () => {
    const res = response();
    await completeTutorial({ user: { _id: "admin-id", accountType: "admin" } }, res);
    assert.equal(updateArgs[0], "admin-id");
    assert.ok(updateArgs[1].$set.tutorialCompletedAt instanceof Date);
    assert.equal(updateArgs[2].new, true);
    assert.equal(res.statusCode, 200);
    assert.equal(res.payload.data.completedAt, completedAt);
  });
});

test("first-time user status becomes complete after skipping and stays complete on later checks", async () => {
  let savedAt = null;
  const query = {
    select() { return this; },
    lean: async () => ({ tutorialCompletedAt: savedAt }),
  };
  await withStub(User, "findById", () => query, async () => {
    await withStub(User, "findByIdAndUpdate", (_id, update) => {
      savedAt = update.$set.tutorialCompletedAt;
      return { lean: async () => ({ tutorialCompletedAt: savedAt }) };
    }, async () => {
      const user = { _id: "personnel-id", accountType: "user", role: "authorized" };
      const firstLoginStatus = response();
      await getTutorialStatus({ user }, firstLoginStatus);
      assert.equal(firstLoginStatus.payload.data.completedAt, null);

      const skipped = response();
      await completeTutorial({ user }, skipped);
      assert.ok(skipped.payload.data.completedAt instanceof Date);

      for (const role of ["resident", "authorized", "authorized_official"]) {
        user.role = role;
        const laterLoginStatus = response();
        await getTutorialStatus({ user }, laterLoginStatus);
        assert.equal(laterLoginStatus.payload.data.completedAt, savedAt);
      }
    });
  });
});

test("tutorial completion cannot be read or changed without authentication", async () => {
  const express = require("express");
  const authRoutes = require("../src/routes/authRoutes");
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "tutorial-test-secret";
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoutes);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    const getResponse = await fetch(`${origin}/api/auth/tutorial`);
    const patchResponse = await fetch(`${origin}/api/auth/tutorial`, { method: "PATCH" });
    assert.equal(getResponse.status, 401);
    assert.equal(patchResponse.status, 401);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});
