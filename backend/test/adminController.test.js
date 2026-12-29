const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const mongoose = require("mongoose");
const adminMasterDataRoutes = require("../src/routes/adminMasterDataRoutes");
const adminUserRoutes = require("../src/routes/adminUserRoutes");
const Area = require("../src/models/Area");
const AuditLog = require("../src/models/AuditLog");
const Constituency = require("../src/models/Constituency");
const LocalBody = require("../src/models/LocalBody");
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
  deactivateAdminMasterData,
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

test("admin ward search matches parent local body names and numeric ward numbers", async () => {
  const originals = [
    [Area, "find", Area.find],
    [Area, "countDocuments", Area.countDocuments],
    [LocalBody, "distinct", LocalBody.distinct],
  ];
  const localBodyId = new mongoose.Types.ObjectId();
  let localBodySearch;
  const areaFilters = [];
  LocalBody.distinct = async (field, filter) => {
    assert.equal(field, "_id");
    localBodySearch = filter;
    return [localBodyId];
  };
  Area.find = (filter) => {
    areaFilters.push(filter);
    return {
      sort() {
        return this;
      },
      populate() {
        return this;
      },
      skip() {
        return this;
      },
      limit() {
        return this;
      },
      lean: async () => [],
    };
  };
  Area.countDocuments = async () => 0;

  try {
    const parentResponse = createResponse();
    await getAdminMasterData(
      { query: { q: "Kondotty" } },
      parentResponse,
      "areas"
    );
    assert.equal(parentResponse.statusCode, 200);
    assert.equal(localBodySearch.name.$regex, "Kondotty");
    assert.deepEqual(areaFilters[0].$or[3].localBodyId.$in, [localBodyId]);

    const wardResponse = createResponse();
    await getAdminMasterData({ query: { q: "12" } }, wardResponse, "areas");
    assert.equal(wardResponse.statusCode, 200);
    assert.deepEqual(areaFilters[1].$or[4], { wardNumber: 12 });
  } finally {
    originals.forEach(([target, key, original]) => {
      target[key] = original;
    });
  }
});

test("creating a local body generates its configured ward records", async () => {
  const originals = [
    [mongoose, "startSession", mongoose.startSession],
    [LocalBody.prototype, "save", LocalBody.prototype.save],
    [Area, "bulkWrite", Area.bulkWrite],
    [AuditLog, "create", AuditLog.create],
  ];
  const captured = {};
  mongoose.startSession = async () => ({
    withTransaction: async (callback) => callback({}),
    endSession: async () => {},
  });
  LocalBody.prototype.save = async function saveLocalBody() {
    await this.validate();
    return this;
  };
  Area.bulkWrite = async (operations, options) => {
    captured.operations = operations;
    captured.options = options;
  };
  AuditLog.create = async () => {};

  try {
    const response = createResponse();
    await createAdminMasterData(
      {
        body: {
          name: "Example Municipality",
          type: "Municipality",
          wardCount: 3,
          district: "Malappuram",
          state: "Kerala",
        },
        user: { _id: new mongoose.Types.ObjectId() },
        get: () => "admin-test",
      },
      response,
      "local-bodies"
    );

    assert.equal(response.statusCode, 201);
    assert.equal(captured.operations.length, 4);
    assert.deepEqual(
      captured.operations.slice(0, 3).map(({ updateOne }) => ({
        parentId: updateOne.filter.localBodyId,
        wardNumber: updateOne.filter.wardNumber,
        upsert: updateOne.upsert,
      })),
      [1, 2, 3].map((wardNumber) => ({
        parentId: response.payload.data._id,
        wardNumber,
        upsert: true,
      }))
    );
  } finally {
    originals.forEach(([target, key, original]) => {
      target[key] = original;
    });
  }
});

test("constituencies with active ward mappings cannot be deactivated", async () => {
  const originals = [
    [mongoose, "startSession", mongoose.startSession],
    [Constituency, "findById", Constituency.findById],
    [LocalBody, "exists", LocalBody.exists],
    [Area, "exists", Area.exists],
  ];
  const constituencyId = new mongoose.Types.ObjectId();
  const record = {
    _id: constituencyId,
    isActive: true,
    isModified: (field) => field === "isActive",
    toObject: () => ({ _id: constituencyId, isActive: true }),
  };
  mongoose.startSession = async () => ({
    withTransaction: async (callback) => callback({}),
    endSession: async () => {},
  });
  Constituency.findById = () => ({
    session: async () => record,
  });
  LocalBody.exists = () => ({
    session: async () => null,
  });
  Area.exists = () => ({
    session: async () => ({ _id: new mongoose.Types.ObjectId() }),
  });

  try {
    const response = createResponse();
    await deactivateAdminMasterData(
      { params: { id: String(constituencyId) } },
      response,
      "constituencies"
    );
    assert.equal(response.statusCode, 409);
    assert.match(response.payload.message, /deactivate the areas/i);
  } finally {
    originals.forEach(([target, key, original]) => {
      target[key] = original;
    });
  }
});

test("audit log endpoint rejects unknown action filters", async () => {
  const response = createResponse();
  await getAdminAuditLogs({ query: { action: "made_up_action" } }, response);
  assert.equal(response.statusCode, 400);
  assert.match(response.payload.message, /audit action/i);
});
