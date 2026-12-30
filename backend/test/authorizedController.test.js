const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const AuditLog = require("../src/models/AuditLog");
const Issue = require("../src/models/Issue");
const IssueAssignment = require("../src/models/IssueAssignment");
const IssueUpdate = require("../src/models/IssueUpdate");
const Notification = require("../src/models/Notification");
const Responsibility = require("../src/models/Responsibility");
const User = require("../src/models/User");
const authorizedRoutes = require("../src/routes/authorizedRoutes");
const {
  getResponsibilities,
  getAuthorizedDashboardStats,
  getAuthorizedIssues,
  getAuthorizedUpdates,
  updateAssignedIssueStatus,
} = require("../src/controllers/authorizedController");

const response = () => ({
  statusCode: null,
  payload: null,
  status(code) { this.statusCode = code; return this; },
  json(payload) { this.payload = payload; return this; },
});

const withStubs = async (stubs, callback) => {
  const original = stubs.map(([target, key, implementation]) => {
    const value = target[key];
    target[key] = implementation;
    return [target, key, value];
  });
  try { await callback(); } finally {
    original.forEach(([target, key, value]) => { target[key] = value; });
  }
};

test("authorized routes require authentication and deny non-authorized roles", async () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "authorized-route-test-secret";
  const app = express();
  app.use("/api/authorized", authorizedRoutes);
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    const anonymous = await fetch(`${origin}/api/authorized/updates`);
    assert.equal(anonymous.status, 401);
    const residentToken = jwt.sign(
      { id: "507f1f77bcf86cd799439011", role: "resident", accountType: "user" },
      process.env.JWT_SECRET
    );
    const originalFindById = User.findById;
    User.findById = async () => ({
      _id: "507f1f77bcf86cd799439011", role: "resident", accountStatus: "active",
      isBlacklisted: false, isEmailVerified: true, deletedAt: null,
    });
    try {
      const denied = await fetch(`${origin}/api/authorized/updates`, {
        headers: { authorization: `Bearer ${residentToken}` },
      });
      assert.equal(denied.status, 403);
    } finally {
      User.findById = originalFindById;
    }
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});

test("responsibilities are queried only for the authenticated personnel account", async () => {
  const userId = "507f1f77bcf86cd799439011";
  let filter;
  const query = {
    populate() { return this; }, sort() { return this; }, skip() { return this; },
    limit() { return this; }, lean: async () => [],
  };
  await withStubs([
    [Responsibility, "find", (value) => { filter = value; return query; }],
    [Responsibility, "countDocuments", async () => 0],
  ], async () => {
    const res = response();
    await getResponsibilities({ user: { _id: userId }, query: {} }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(filter, { responsibleUserId: userId });
    assert.deepEqual(res.payload.data, []);
  });
});

test("personnel dashboard statistics use only the authenticated user's complaint assignments", async () => {
  const userId = "507f1f77bcf86cd799439011";
  let assignmentFilter;
  let issuePipeline;
  let responsibilityFilter;
  await withStubs([
    [IssueAssignment, "distinct", async (_field, filter) => { assignmentFilter = filter; return ["issue-1", "issue-2", "issue-3", "issue-4", "issue-5"]; }],
    [Issue, "aggregate", async (pipeline) => { issuePipeline = pipeline; return [
      { _id: "submitted", count: 1 },
      { _id: "under_review", count: 1 },
      { _id: "in_progress", count: 1 },
      { _id: "rejected", count: 1 },
      { _id: "resolved", count: 1 },
    ]; }],
    [Responsibility, "countDocuments", async (filter) => { responsibilityFilter = filter; return 2; }],
  ], async () => {
    const res = response();
    await getAuthorizedDashboardStats({ user: { _id: userId } }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(assignmentFilter, { assignedTo: userId });
    assert.deepEqual(issuePipeline[0].$match._id.$in, ["issue-1", "issue-2", "issue-3", "issue-4", "issue-5"]);
    assert.deepEqual(responsibilityFilter, { responsibleUserId: userId, status: "active" });
    assert.deepEqual(res.payload.data, {
      total: 5,
      pending: 2,
      inProgress: 1,
      resolved: 1,
      rejected: 1,
      expired: 0,
      activeResponsibilities: 2,
    });
  });
});

test("assigned issue listing scopes by IssueAssignment assignedTo and supports filters", async () => {
  const userId = "507f1f77bcf86cd799439011";
  const assignedIds = ["507f1f77bcf86cd799439012"];
  let assignmentFilter;
  let issueFilter;
  let issueProjection;
  const query = {
    select(value) { issueProjection = value; return this; }, populate() { return this; }, sort() { return this; },
    skip() { return this; }, limit() { return this; },
    lean: async () => [{ _id: assignedIds[0], address: "Main Road near the bus stop" }],
  };
  await withStubs([
    [IssueAssignment, "distinct", async (_field, filter) => { assignmentFilter = filter; return assignedIds; }],
    [Issue, "find", (filter) => { issueFilter = filter; return query; }],
    [Issue, "countDocuments", async () => 0],
  ], async () => {
    const res = response();
    await getAuthorizedIssues({
      user: { _id: userId },
      query: { status: "submitted", categoryId: "507f1f77bcf86cd799439013", search: "drain" },
    }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(assignmentFilter.assignedTo, userId);
    assert.deepEqual(assignmentFilter.status.$in, ["assigned", "accepted", "in_progress"]);
    assert.deepEqual(issueFilter._id.$in, assignedIds);
    assert.equal(issueFilter.status, "submitted");
    assert.equal(issueFilter.categoryId, "507f1f77bcf86cd799439013");
    assert.ok(issueFilter.$or.some((part) => part.title));
    assert.equal(issueProjection, "-coordinates -latitude -longitude");
    assert.equal(res.payload.data[0].address, "Main Road near the bus stop");
  });
});

test("authorized update history uses only the authenticated author and paginates newest-first", async () => {
  const userId = "507f1f77bcf86cd799439011";
  const issueId = "507f1f77bcf86cd799439022";
  let pipeline;
  let issueFilter;
  let timelineFilter;
  let timelineSort;
  const issueQuery = {
    select() { return this; }, populate() { return this; },
    lean: async () => [{ _id: issueId, issueNumber: "CT-1", title: "Road" }],
  };
  const timelineQuery = {
    select() { return this; }, populate() { return this; },
    sort(value) { timelineSort = value; return this; },
    lean: async () => [{ _id: "update-1", issueId, status: "under_review" }],
  };
  await withStubs([
    [IssueUpdate, "aggregate", async (value) => { pipeline = value; return [{ metadata: [{ total: 11 }], issues: [{ _id: issueId }] }]; }],
    [Issue, "find", (value) => { issueFilter = value; return issueQuery; }],
    [IssueUpdate, "find", (value) => { timelineFilter = value; return timelineQuery; }],
  ], async () => {
    const res = response();
    await getAuthorizedUpdates({
      user: { _id: userId },
      query: { page: "2", limit: "5", userId: "507f1f77bcf86cd799439099" },
    }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(pipeline[0].$match, { updatedBy: userId, updatedByModel: "User" });
    assert.deepEqual(pipeline[1].$sort, { createdAt: -1, _id: -1 });
    assert.deepEqual(pipeline[2].$group, { _id: "$issueId", latestActionAt: { $first: "$createdAt" } });
    assert.deepEqual(pipeline[4].$facet.issues, [{ $skip: 5 }, { $limit: 5 }]);
    assert.deepEqual(issueFilter, { _id: { $in: [issueId] } });
    assert.deepEqual(timelineFilter, { issueId: { $in: [issueId] } });
    assert.deepEqual(timelineSort, { createdAt: 1, _id: 1 });
    assert.equal(res.payload.data.length, 1);
    assert.equal(res.payload.data[0].timeline.length, 1);
    assert.deepEqual(res.payload.pagination, { total: 11, page: 2, limit: 5, totalPages: 3 });
  });
});

test("authorized update history returns an empty page when no authored records exist", async () => {
  await withStubs([
    [IssueUpdate, "aggregate", async () => [{ metadata: [], issues: [] }]],
  ], async () => {
    const res = response();
    await getAuthorizedUpdates({ user: { _id: "507f1f77bcf86cd799439011" }, query: {} }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.payload.data, []);
    assert.equal(res.payload.pagination.totalPages, 1);
  });
});

test("authorized status change updates issue and records history, notification and audit in the transaction", async () => {
  const userId = "507f1f77bcf86cd799439011";
  const issueId = "507f1f77bcf86cd799439012";
  const issue = {
    _id: issueId, issueNumber: "CT-10", status: "submitted", reportedBy: "507f1f77bcf86cd799439013",
    async save() {},
  };
  const assignment = { status: "assigned", async save() {} };
  const writes = { updates: [], notifications: [], audit: [] };
  let transactionCount = 0;
  const session = { withTransaction: async (fn) => { transactionCount += 1; await fn(); }, endSession: async () => {} };
  const query = (value) => ({ session: async () => value });
  await withStubs([
    [mongoose, "startSession", async () => session],
    [IssueAssignment, "findOne", () => query(assignment)],
    [Issue, "findById", () => query(issue)],
    [IssueUpdate, "create", async (docs, options) => { writes.updates.push({ docs, options }); }],
    [Notification, "create", async (docs, options) => { writes.notifications.push({ docs, options }); }],
    [AuditLog, "create", async (docs, options) => { writes.audit.push({ docs, options }); }],
  ], async () => {
    const res = response();
    await updateAssignedIssueStatus({
      params: { id: issueId },
      body: { status: "under_review" },
      user: { _id: userId },
      ip: "127.0.0.1",
      get: () => "test",
    }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(transactionCount, 1);
    assert.equal(issue.status, "under_review");
    assert.equal(assignment.status, "accepted");
    assert.equal(writes.updates.length, 1);
    assert.equal(writes.updates[0].docs[0].status, "under_review");
    assert.equal(writes.notifications[0].docs[0].recipientId, issue.reportedBy);
    assert.equal(writes.audit[0].docs[0].oldData.status, "submitted");
    for (const write of [writes.updates[0], writes.notifications[0], writes.audit[0]]) {
      assert.equal(write.options.session, session);
      assert.equal(write.options.ordered, true);
    }
  });
});

test("status updates reject invalid transitions and complaints not assigned to this user", async () => {
  const issueId = "507f1f77bcf86cd799439012";
  for (const { assignment, currentStatus, nextStatus, expected } of [
    { assignment: null, currentStatus: "submitted", nextStatus: "under_review", expected: 404 },
    { assignment: {}, currentStatus: "resolved", nextStatus: "under_review", expected: 409 },
  ]) {
    const session = { withTransaction: async (fn) => fn(), endSession: async () => {} };
    const query = (value) => ({ session: async () => value });
    const issue = { _id: issueId, status: currentStatus };
    await withStubs([
      [mongoose, "startSession", async () => session],
      [IssueAssignment, "findOne", () => query(assignment)],
      [Issue, "findById", () => query(issue)],
    ], async () => {
      const res = response();
      await updateAssignedIssueStatus({
        params: { id: issueId }, body: { status: nextStatus },
        user: { _id: "507f1f77bcf86cd799439011" }, get: () => "test",
      }, res);
      assert.equal(res.statusCode, expected);
      assert.equal(res.payload.success, false);
    });
  }
});

test("rejecting an assigned complaint saves and publishes the required reason", async () => {
  const userId = "507f1f77bcf86cd799439011";
  const issueId = "507f1f77bcf86cd799439012";
  const issue = {
    _id: issueId,
    issueNumber: "CT-REJECT-1",
    status: "under_review",
    reportedBy: "507f1f77bcf86cd799439013",
    async save() {},
  };
  const assignment = { status: "accepted", async save() {} };
  const writes = { updates: [], notifications: [] };
  const session = { withTransaction: async (fn) => fn(), endSession: async () => {} };
  const query = (value) => ({ session: async () => value });
  await withStubs([
    [mongoose, "startSession", async () => session],
    [IssueAssignment, "findOne", () => query(assignment)],
    [Issue, "findById", () => query(issue)],
    [IssueUpdate, "create", async (docs) => { writes.updates.push(...docs); }],
    [Notification, "create", async (docs) => { writes.notifications.push(...docs); }],
    [AuditLog, "create", async () => {}],
  ], async () => {
    const res = response();
    await updateAssignedIssueStatus({
      params: { id: issueId },
      body: { status: "rejected", rejectionReason: "Duplicate report" },
      user: { _id: userId },
      get: () => "test",
    }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.payload.data.rejectionReason, "Duplicate report");
    assert.equal(issue.status, "rejected");
    assert.equal(assignment.rejectionReason, "Duplicate report");
    assert.equal(writes.updates[0].notes, undefined);
    assert.equal(writes.updates[0].description, "Rejection reason: Duplicate report");
    assert.equal(writes.updates[0].isPublic, true);
    assert.equal(writes.notifications[0].type, "issue_rejected");
    assert.equal(writes.notifications[0].recipientId, issue.reportedBy);
  });
});

test("rejecting an assigned complaint rejects a missing reason and reports save failures", async () => {
  const issueId = "507f1f77bcf86cd799439012";
  const userId = "507f1f77bcf86cd799439011";
  const session = { withTransaction: async (fn) => fn(), endSession: async () => {} };
  const query = (value) => ({ session: async () => value });
  const assignment = { status: "accepted", async save() {} };
  const issue = { _id: issueId, status: "under_review", async save() { throw new Error("database write failed"); } };

  await withStubs([
    [mongoose, "startSession", async () => session],
    [IssueAssignment, "findOne", () => query(assignment)],
    [Issue, "findById", () => query(issue)],
  ], async () => {
    const res = response();
    await updateAssignedIssueStatus({
      params: { id: issueId }, body: { status: "rejected", rejectionReason: "   " },
      user: { _id: userId }, get: () => "test",
    }, res);
    assert.equal(res.statusCode, 400);
    assert.match(res.payload.message, /rejection reason/i);
  });

  await withStubs([
    [mongoose, "startSession", async () => session],
    [IssueAssignment, "findOne", () => query(assignment)],
    [Issue, "findById", () => query(issue)],
  ], async () => {
    const res = response();
    await updateAssignedIssueStatus({
      params: { id: issueId }, body: { status: "rejected", rejectionReason: "Valid reason" },
      user: { _id: userId }, get: () => "test",
    }, res);
    assert.equal(res.statusCode, 500);
    assert.equal(res.payload.success, false);
  });
});
