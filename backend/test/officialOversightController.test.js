const test = require("node:test");
const assert = require("node:assert/strict");
const User = require("../src/models/User");
const LocalBody = require("../src/models/LocalBody");
const Issue = require("../src/models/Issue");
const Category = require("../src/models/Category");
const Area = require("../src/models/Area");
const IssueAssignment = require("../src/models/IssueAssignment");
const Department = require("../src/models/Department");
const {
  getOfficialDashboardStats,
  getOfficialIssues,
  getOfficialReportSummary,
  getOfficialDepartmentReports,
} = require("../src/controllers/officialOversightController");

const createResponse = () => ({
  statusCode: null,
  payload: null,
  status(code) { this.statusCode = code; return this; },
  json(payload) { this.payload = payload; return this; },
});

const withStubs = async (stubs, callback) => {
  const originals = stubs.map(([target, key, implementation]) => {
    const original = target[key];
    target[key] = implementation;
    return [target, key, original];
  });
  try { await callback(); } finally {
    originals.forEach(([target, key, original]) => { target[key] = original; });
  }
};

const configureMlaScope = (localBodyIds) => [
  [User, "findOne", () => ({ select: async () => ({ localBodyId: localBodyIds[0] }) })],
  [LocalBody, "findOne", () => ({ select: async () => ({ _id: localBodyIds[0], constituencyId: null }) })],
];

test("official dashboard aggregates only issues in the authenticated MLA local body scope", async () => {
  const scopeId = "507f1f77bcf86cd799439011";
  let pipeline;
  await withStubs([
    ...configureMlaScope([scopeId]),
    [Issue, "aggregate", async (value) => { pipeline = value; return []; }],
  ], async () => {
    const response = createResponse();
    await getOfficialDashboardStats({ user: { _id: "mla-user" } }, response);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.payload.data, {
      totalIssues: 0, pending: 0, submitted: 0, underReview: 0, underInspection: 0,
      assigned: 0,
      inProgress: 0, awaitingResources: 0, resolved: 0, rejected: 0,
      expired: 0, overdue: 0,
    });
    assert.deepEqual(pipeline[0].$match.localBodyId, { $in: [scopeId] });
    assert.equal(pipeline[1].$lookup.from, IssueAssignment.collection.name);
    assert.deepEqual(
      pipeline[1].$lookup.pipeline[0].$match.status.$in,
      ["assigned", "accepted", "in_progress"]
    );
  });
});

test("official issue list keeps the MLA scope while applying supported filters", async () => {
  const scopeId = "507f1f77bcf86cd799439011";
  let listFilter;
  let countFilter;
  const query = {
    select() { return this; }, populate() { return this; }, sort() { return this; },
    skip() { return this; }, limit() { return this; }, lean: async () => [],
  };
  const listQuery = { select() { return this; }, sort() { return this; }, lean: async () => [] };
  await withStubs([
    ...configureMlaScope([scopeId]),
    [Issue, "find", (filter) => { listFilter = filter; return query; }],
    [Issue, "countDocuments", async (filter) => { countFilter = filter; return 0; }],
    [Issue, "distinct", async () => []],
    [LocalBody, "find", () => listQuery],
    [Category, "find", () => listQuery],
    [Area, "find", () => listQuery],
  ], async () => {
    const response = createResponse();
    await getOfficialIssues({
      user: { _id: "mla-user" },
      query: { page: "2", limit: "5", status: "submitted", localBodyId: scopeId, search: "road" },
    }, response);
    assert.equal(response.statusCode, 200);
    assert.equal(response.payload.data.pagination.page, 2);
    assert.equal(response.payload.data.pagination.totalPages, 0);
    for (const filter of [listFilter, countFilter]) {
      assert.deepEqual(filter.localBodyId, { $in: [scopeId] });
      assert.equal(filter.status, "submitted");
      assert.ok(filter.$or.some((entry) => entry.title));
    }
  });
});

test("official issue list rejects invalid status and pagination values", async () => {
  for (const query of [{ status: "invented" }, { page: "0" }]) {
    await withStubs(configureMlaScope(["507f1f77bcf86cd799439011"]), async () => {
      const response = createResponse();
      await getOfficialIssues({ user: { _id: "mla-user" }, query }, response);
      assert.equal(response.statusCode, 400);
      assert.equal(response.payload.success, false);
    });
  }
});

test("official oversight denies an MLA without an assigned local body", async () => {
  await withStubs([
    [User, "findOne", () => ({ select: async () => ({ localBodyId: null }) })],
  ], async () => {
    const response = createResponse();
    await getOfficialDashboardStats({ user: { _id: "mla-user" } }, response);
    assert.equal(response.statusCode, 403);
    assert.match(response.payload.message, /assignment/i);
  });
});

test("a Local Body query cannot widen the authenticated MLA scope", async () => {
  const scopeId = "507f1f77bcf86cd799439011";
  const outsideScopeId = "507f1f77bcf86cd799439022";
  await withStubs(configureMlaScope([scopeId]), async () => {
    const response = createResponse();
    await getOfficialIssues({
      user: { _id: "mla-user" },
      query: { localBodyId: outsideScopeId },
    }, response);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.payload.data.issues, []);
    assert.equal(response.payload.data.pagination.total, 0);
  });
});

test("official report summary calculates rates and resolution duration after jurisdiction filtering", async () => {
  const scopeId = "507f1f77bcf86cd799439011";
  let pipeline;
  await withStubs([
    ...configureMlaScope([scopeId]),
    [Issue, "aggregate", async (value) => {
      pipeline = value;
      return [{
        totalIssues: 4,
        resolvedIssues: 2,
        pendingIssues: 1,
        inProgressIssues: 1,
        rejectedIssues: 0,
        overdueIssues: 1,
        averageResolutionTime: 3.25,
      }];
    }],
  ], async () => {
    const response = createResponse();
    await getOfficialReportSummary({
      user: { _id: "mla-user" },
      query: { startDate: "2026-01-01", endDate: "2026-01-31", constituencyId: "507f1f77bcf86cd799439099" },
    }, response);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.payload.data, {
      totalIssues: 4,
      resolvedIssues: 2,
      pendingIssues: 1,
      inProgressIssues: 1,
      rejectedIssues: 0,
      resolutionRate: 50,
      averageResolutionTime: 3.25,
      overdueIssues: 1,
    });
    assert.deepEqual(pipeline[0].$match.localBodyId, { $in: [scopeId] });
    assert.deepEqual(pipeline[0].$match.submittedAt, {
      $gte: new Date("2026-01-01T00:00:00.000Z"),
      $lt: new Date("2026-02-01T00:00:00.000Z"),
    });
  });
});

test("department reports group direct Issue.departmentId values and join active departments", async () => {
  const scopeId = "507f1f77bcf86cd799439011";
  let pipeline;
  await withStubs([
    ...configureMlaScope([scopeId]),
    [Issue, "aggregate", async (value) => {
      pipeline = value;
      return [{
        departmentId: "507f1f77bcf86cd799439022",
        departmentName: "Public Works",
        totalIssues: 2,
        resolvedIssues: 1,
        pendingIssues: 1,
        inProgressIssues: 0,
        rejectedIssues: 0,
        averageResolutionTime: 2,
      }];
    }],
  ], async () => {
    const response = createResponse();
    await getOfficialDepartmentReports({ user: { _id: "mla-user" }, query: {} }, response);
    assert.equal(response.statusCode, 200);
    assert.equal(response.payload.data[0].departmentName, "Public Works");
    assert.equal(response.payload.data[0].resolutionRate, 50);
    assert.deepEqual(pipeline[0].$match.localBodyId, { $in: [scopeId] });
    assert.equal(pipeline[2].$group._id, "$departmentId");
    assert.equal(pipeline[3].$lookup.from, Department.collection.name);
    assert.equal(pipeline[3].$lookup.pipeline[0].$match.isActive, true);
  });
});

test("official report endpoints reject invalid date ranges and return zero summary for no data", async () => {
  const invalid = createResponse();
  await getOfficialReportSummary({
    user: { _id: "mla-user" },
    query: { startDate: "2026-02-01", endDate: "2026-01-01" },
  }, invalid);
  assert.equal(invalid.statusCode, 400);

  await withStubs([
    ...configureMlaScope(["507f1f77bcf86cd799439011"]),
    [Issue, "aggregate", async () => []],
  ], async () => {
    const empty = createResponse();
    await getOfficialReportSummary({ user: { _id: "mla-user" }, query: {} }, empty);
    assert.equal(empty.statusCode, 200);
    assert.deepEqual(empty.payload.data, {
      totalIssues: 0,
      resolvedIssues: 0,
      pendingIssues: 0,
      inProgressIssues: 0,
      rejectedIssues: 0,
      resolutionRate: 0,
      averageResolutionTime: null,
      overdueIssues: 0,
    });
  });
});
