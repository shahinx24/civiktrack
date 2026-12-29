const test = require("node:test");
const assert = require("node:assert/strict");
const OfficialRequest = require("../src/models/OfficialRequest");
const User = require("../src/models/User");
const AuditLog = require("../src/models/AuditLog");
const mongoose = require("mongoose");
const LocalBody = require("../src/models/LocalBody");
const Department = require("../src/models/Department");
const Area = require("../src/models/Area");
const Category = require("../src/models/Category");
const Responsibility = require("../src/models/Responsibility");
const Notification = require("../src/models/Notification");
const {
  approveOfficialRequest,
  rejectOfficialRequest,
} = require("../src/controllers/adminOfficialController");

const response = () => ({
  statusCode: null,
  payload: null,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.payload = body; return this; },
});

const withStubs = async (stubs, callback) => {
  const originals = stubs.map(([object, key]) => [object, key, object[key]]);
  for (const [object, key, value] of stubs) object[key] = value;
  try { await callback(); }
  finally { for (const [object, key, value] of originals) object[key] = value; }
};

test("Admin can approve an authorized official registration and audit authenticated reviewer", async () => {
  const request = {
    _id: "507f1f77bcf86cd799439011", userId: "507f1f77bcf86cd799439012",
    requestedRole: "authorized_official", requestType: "registration", status: "pending", localBodyId: "507f1f77bcf86cd799439016",
    designation: "MLA", async save() {},
  };
  const user = { deletedAt: null, officialDetails: {}, async save() {} };
  let audit;
  await withStubs([
    [OfficialRequest, "findById", async () => request],
    [User, "findById", async () => user],
    [LocalBody, "findOne", async () => ({ _id: request.localBodyId })],
    [AuditLog, "create", async (record) => { audit = record; }],
  ], async () => {
    const res = response();
    await approveOfficialRequest({ params: { id: request._id }, body: { reviewedBy: "spoofed" }, user: { _id: "507f1f77bcf86cd799439013", role: "admin" } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(request.reviewedBy, "507f1f77bcf86cd799439013");
    assert.equal(request.reviewedByModel, "Admin");
    assert.equal(audit.performedBy, "507f1f77bcf86cd799439013");
  });
});

test("Admin cannot approve Authorized Personnel registration", async () => {
  const request = { requestedRole: "authorized", requestType: "registration", status: "pending" };
  await withStubs([[OfficialRequest, "findById", async () => request]], async () => {
    const res = response();
    await approveOfficialRequest({ params: { id: "507f1f77bcf86cd799439011" }, user: { _id: "507f1f77bcf86cd799439013", role: "admin" } }, res);
    assert.equal(res.statusCode, 403);
  });
});

test("Admin cannot approve a request that has already been reviewed", async () => {
  const request = { requestedRole: "authorized_official", requestType: "registration", status: "approved" };
  await withStubs([[OfficialRequest, "findById", async () => request]], async () => {
    const res = response();
    await approveOfficialRequest({ params: { id: "507f1f77bcf86cd799439011" }, user: { _id: "507f1f77bcf86cd799439013", role: "admin" } }, res);
    assert.equal(res.statusCode, 400);
  });
});

test("non-admin reviewer cannot use the admin approval controller", async () => {
  const res = response();
  await approveOfficialRequest({ params: { id: "507f1f77bcf86cd799439011" }, user: { _id: "507f1f77bcf86cd799439013", role: "authorized_official" } }, res);
  assert.equal(res.statusCode, 403);
});

test("non-MLA reviewer cannot use personnel approval controller", async () => {
  const { approvePersonnelRequest } = require("../src/controllers/officialController");
  const res = response();
  await approvePersonnelRequest({ params: { id: "507f1f77bcf86cd799439011" }, user: { _id: "507f1f77bcf86cd799439013", role: "resident" } }, res);
  assert.equal(res.statusCode, 403);
});

test("MLA approval contains session-start failures and returns a service unavailable response", async () => {
  const originalStartSession = mongoose.startSession;
  mongoose.startSession = async () => {
    throw new Error("database session initialization failed");
  };
  try {
    const res = response();
    await require("../src/controllers/officialController").approvePersonnelRequest(
      {
        params: { id: "507f1f77bcf86cd799439011" },
        user: { _id: "507f1f77bcf86cd799439017", role: "authorized_official" },
      },
      res
    );
    assert.equal(res.statusCode, 503);
    assert.match(res.payload.message, /temporarily unavailable/i);
  } finally {
    mongoose.startSession = originalStartSession;
  }
});

const withMlaReviewStubs = async (request, applicant, responsibility = null, callback) => {
  const { approvePersonnelRequest, rejectPersonnelRequest } = require("../src/controllers/officialController");
  const localBodyId = "507f1f77bcf86cd799439015";
  const session = { withTransaction: async (fn) => fn(), endSession: async () => {} };
  const chain = (value) => ({ select() { return this; }, session: async () => value });
  const requestQuery = () => ({
    populate() { return this; },
    session: async () => request,
    lean: async () => request,
  });
  const originalSave = Responsibility.prototype.save;
  const historyWrites = [];
  const notificationWrites = [];
  let responsibilitySaveCount = 0;
  Responsibility.prototype.save = async function () {
    responsibilitySaveCount += 1;
    return this;
  };
  await withStubs([
    [mongoose, "startSession", async () => session],
    [User, "findOne", () => chain({ localBodyId })],
    [LocalBody, "findOne", () => chain({ _id: localBodyId })],
    [OfficialRequest, "findById", () => requestQuery()],
    [User, "findById", () => chain(applicant)],
    [Department, "findOne", () => chain({ _id: request.departmentId })],
    [Area, "find", () => ({ select() { return this; }, session: async () => (request.requestedAreaIds || []).map((_id) => ({ _id })) })],
    [Category, "find", () => ({ select() { return this; }, session: async () => (request.requestedCategoryIds || []).map((_id) => ({ _id })) })],
    [Responsibility, "findOne", (filter) => chain(filter.status === "active" ? null : responsibility)],
    [AuditLog, "create", async (documents, options) => {
      historyWrites.push({ documents, options });
      return documents;
    }],
    [Notification, "create", async (documents, options) => {
      notificationWrites.push({ documents, options });
      return documents;
    }],
  ], async () => {
    try {
      const res = response();
      const action = request.requestType === "registration" ? approvePersonnelRequest : approvePersonnelRequest;
      await callback({
        action,
        rejectPersonnelRequest,
        res,
        localBodyId,
        historyWrites,
        notificationWrites,
        get responsibilitySaveCount() { return responsibilitySaveCount; },
      });
    } finally {
      Responsibility.prototype.save = originalSave;
    }
  });
};

test("MLA can approve Authorized Personnel registration in assigned Local Body", async () => {
  const request = {
    _id: "507f1f77bcf86cd799439011", userId: "507f1f77bcf86cd799439012",
    requestedRole: "authorized", requestType: "registration", status: "pending",
    localBodyId: "507f1f77bcf86cd799439015", departmentId: "507f1f77bcf86cd799439016",
    jurisdictionLevel: "local_body", requestedAreaIds: [], requestedCategoryIds: [],
    designation: "Officer", async save() {},
  };
  const applicant = { _id: request.userId, role: "authorized", accountStatus: "pending", officialDetails: { toObject: () => ({}) }, async save() {} };
  await withMlaReviewStubs(request, applicant, null, async ({
    action,
    res,
    historyWrites,
    notificationWrites,
  }) => {
    await action({ params: { id: request._id }, body: {}, user: { _id: "507f1f77bcf86cd799439017", role: "authorized_official" }, ip: "127.0.0.1", get: () => "test" }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(request.status, "approved");
    assert.equal(request.reviewReason, undefined);
    assert.ok(request.reviewedAt);
    assert.equal(request.reviewReason, undefined);
    assert.equal(applicant.role, "authorized");
    assert.equal(applicant.accountStatus, "active");
    assert.equal(applicant.managedBy, "507f1f77bcf86cd799439017");
    assert.equal(applicant.officialDetails.approvedByModel, "User");
    assert.equal(request.reviewedByModel, "User");
    assert.equal(historyWrites.length, 1);
    assert.equal(historyWrites[0].documents.length, 2);
    assert.equal(historyWrites[0].documents[0].action, "official_request_approved");
    assert.equal(historyWrites[0].documents[1].action, "responsibility_created");
    assert.equal(historyWrites[0].options.ordered, true);
    assert.equal(notificationWrites.length, 1);
    assert.equal(notificationWrites[0].documents.length, 1);
    assert.equal(notificationWrites[0].options.ordered, true);
  });
});

test("MLA can reject Authorized Personnel registration in assigned Local Body", async () => {
  const request = {
    _id: "507f1f77bcf86cd799439011", userId: "507f1f77bcf86cd799439012",
    requestedRole: "authorized", requestType: "registration", status: "pending",
    localBodyId: "507f1f77bcf86cd799439015", async save() {},
  };
  const applicant = { _id: request.userId, role: "authorized", accountStatus: "pending" };
  await withMlaReviewStubs(request, applicant, null, async ({ rejectPersonnelRequest, res }) => {
    await rejectPersonnelRequest({ params: { id: request._id }, body: { reason: "Incomplete credentials" }, user: { _id: "507f1f77bcf86cd799439017", role: "authorized_official" }, ip: "127.0.0.1", get: () => "test" }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(request.status, "rejected");
    assert.equal(request.reviewReason, "Incomplete credentials");
  });
});

test("MLA can approve Local Body jurisdiction and permission changes", async () => {
  for (const requestType of ["jurisdiction_change", "permission_change"]) {
    const request = {
      _id: "507f1f77bcf86cd799439011", userId: "507f1f77bcf86cd799439012",
      requestedRole: "authorized", requestType, status: "pending",
      responsibilityId: "507f1f77bcf86cd799439018", localBodyId: "507f1f77bcf86cd799439015",
      departmentId: "507f1f77bcf86cd799439016", jurisdictionLevel: "local_body",
      requestedAreaIds: [], requestedCategoryIds: ["507f1f77bcf86cd799439019"], async save() {},
    };
    const applicant = { _id: request.userId, role: "authorized", accountStatus: "active" };
    const responsibility = { _id: request.responsibilityId, departmentId: request.departmentId, localBodyId: request.localBodyId, status: "active", async save() {} };
    await withMlaReviewStubs(request, applicant, responsibility, async ({ action, res }) => {
      await action({ params: { id: request._id }, body: {}, user: { _id: "507f1f77bcf86cd799439017", role: "authorized_official" }, ip: "127.0.0.1", get: () => "test" }, res);
      assert.equal(res.statusCode, 200, `${requestType} should be approved`);
      assert.equal(request.status, "approved");
    });
  }
});

test("MLA cannot review a personnel request assigned to another Local Body", async () => {
  const { approvePersonnelRequest } = require("../src/controllers/officialController");
  const request = {
    _id: "507f1f77bcf86cd799439011", requestedRole: "authorized",
    requestType: "registration", status: "pending",
    localBodyId: "507f1f77bcf86cd799439014", userId: "507f1f77bcf86cd799439012",
    async save() {},
  };
  const applicant = { _id: request.userId, deletedAt: null };
  await withMlaReviewStubs(request, applicant, null, async ({ action, res }) => {
    await action({ params: { id: request._id }, body: {}, user: { _id: "507f1f77bcf86cd799439017", role: "authorized_official" } }, res);
    assert.equal(res.statusCode, 403);
  });
});

test("MLA cannot review an already reviewed personnel request", async () => {
  const request = {
    _id: "507f1f77bcf86cd799439011", userId: "507f1f77bcf86cd799439012",
    requestedRole: "authorized", requestType: "registration", status: "approved",
    localBodyId: "507f1f77bcf86cd799439015", async save() {},
  };
  await withMlaReviewStubs(request, { _id: request.userId }, null, async ({ action, res }) => {
    await action({ params: { id: request._id }, body: {}, user: { _id: "507f1f77bcf86cd799439017", role: "authorized_official" } }, res);
    assert.equal(res.statusCode, 409);
  });
});

test("MLA without a Local Body assignment cannot access personnel approval", async () => {
  const { approvePersonnelRequest } = require("../src/controllers/officialController");
  const session = { withTransaction: async (fn) => fn(), endSession: async () => {} };
  const userQuery = { select() { return this; }, session: async () => null };
  await withStubs([
    [mongoose, "startSession", async () => session],
    [User, "findOne", () => userQuery],
  ], async () => {
    const res = response();
    await approvePersonnelRequest({ params: { id: "507f1f77bcf86cd799439011" }, body: {}, user: { _id: "507f1f77bcf86cd799439017", role: "authorized_official" } }, res);
    assert.equal(res.statusCode, 403);
  });
});

test("MLA safely rejects a request with a missing Local Body reference", async () => {
  const request = {
    _id: "507f1f77bcf86cd799439011", userId: "507f1f77bcf86cd799439012",
    requestedRole: "authorized", requestType: "registration", status: "pending",
    localBodyId: null, async save() {},
  };
  await withMlaReviewStubs(request, { _id: request.userId }, null, async ({ action, res }) => {
    await action({ params: { id: request._id }, body: {}, user: { _id: "507f1f77bcf86cd799439017", role: "authorized_official" } }, res);
    assert.equal(res.statusCode, 400);
  });
});
