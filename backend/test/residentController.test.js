const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const mongoose = require("mongoose");
const Area = require("../src/models/Area");
const AuditLog = require("../src/models/AuditLog");
const Category = require("../src/models/Category");
const Department = require("../src/models/Department");
const Issue = require("../src/models/Issue");
const IssueAssignment = require("../src/models/IssueAssignment");
const IssueUpdate = require("../src/models/IssueUpdate");
const LocalBody = require("../src/models/LocalBody");
const Notification = require("../src/models/Notification");
const Responsibility = require("../src/models/Responsibility");
const User = require("../src/models/User");
const issueRoutes = require("../src/routes/issueRoutes");
const notificationRoutes = require("../src/routes/notificationRoutes");
const {
  getMyIssues,
  createIssue,
  getMyIssueById,
  getMyIssueUpdates,
} = require("../src/controllers/issueController");
const {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} = require("../src/controllers/notificationController");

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

test("issue and notification routes reject unauthenticated requests", async () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-secret";
  const app = express();
  app.use("/api/issues", issueRoutes);
  app.use("/api/notifications", notificationRoutes);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const address = server.address();
    const origin = `http://127.0.0.1:${address.port}`;
    const cases = [
      ["/api/issues/my", "GET"],
      ["/api/issues", "POST"],
      ["/api/notifications", "GET"],
      ["/api/notifications/read-all", "PATCH"],
    ];
    for (const [path, method] of cases) {
      const response = await fetch(`${origin}${path}`, { method });
      assert.equal(response.status, 401, `${method} ${path} should require authentication`);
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

test("resident issue listing validates filters before database access", async () => {
  const cases = [
    [{ status: "unrecognized" }, /status filter/i],
    [{ categoryId: "invalid" }, /category ID/i],
    [{ page: "0" }, /positive integers/i],
    [{ q: "x".repeat(101) }, /100 characters/i],
  ];

  for (const [query, expectedMessage] of cases) {
    const response = createResponse();
    await getMyIssues({ query, user: { _id: "507f1f77bcf86cd799439011" } }, response);
    assert.equal(response.statusCode, 400);
    assert.match(response.payload.message, expectedMessage);
  }
});

test("resident issue list filters by the selected category", async () => {
  const originalFind = Issue.find;
  const originalCountDocuments = Issue.countDocuments;
  const originalAggregate = Issue.aggregate;
  const categoryId = "507f1f77bcf86cd799439011";
  let issueFilter;
  const query = {
    select() {
      return this;
    },
    populate() {
      return this;
    },
    sort() {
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
  Issue.find = (filter) => {
    issueFilter = filter;
    return query;
  };
  Issue.countDocuments = async () => 0;
  Issue.aggregate = async () => [];

  try {
    const response = createResponse();
    await getMyIssues(
      {
        query: { categoryId },
        user: { _id: "507f1f77bcf86cd799439012" },
      },
      response
    );
    assert.equal(response.statusCode, 200);
    assert.equal(issueFilter.categoryId, categoryId);
  } finally {
    Issue.find = originalFind;
    Issue.countDocuments = originalCountDocuments;
    Issue.aggregate = originalAggregate;
  }
});

test("issue submission validates required fields, references, and rejects coordinates", async () => {
  const invalidCases = [
    [{}, /title is required/i],
    [
      {
        title: "Blocked drain",
        description: "Water is overflowing.",
        address: "Main Road",
        categoryId: "507f1f77bcf86cd799439011",
        localBodyId: "507f1f77bcf86cd799439011",
        areaId: "invalid",
      },
      /area ID/i,
    ],
    [
      {
        title: "Blocked drain",
        description: "Water is overflowing.",
        address: "Main Road",
        categoryId: "507f1f77bcf86cd799439011",
        localBodyId: "507f1f77bcf86cd799439011",
        areaId: "507f1f77bcf86cd799439011",
        coordinates: { latitude: 10, longitude: 76 },
      },
      /unsupported issue field: coordinates/i,
    ],
    [
      {
        title: "Blocked drain",
        description: "Water is overflowing.",
        address: "Main Road",
        categoryId: "507f1f77bcf86cd799439011",
        localBodyId: "507f1f77bcf86cd799439011",
        areaId: "507f1f77bcf86cd799439011",
        latitude: 10,
      },
      /unsupported issue field: latitude/i,
    ],
    [
      {
        title: "Blocked drain",
        description: "Water is overflowing.",
        address: "Main Road",
        categoryId: "507f1f77bcf86cd799439011",
        constituencyId: "507f1f77bcf86cd799439011",
        localBodyId: "507f1f77bcf86cd799439011",
        areaId: "507f1f77bcf86cd799439011",
      },
      /unsupported issue field: constituencyId/i,
    ],
  ];

  for (const [body, expectedMessage] of invalidCases) {
    const response = createResponse();
    await createIssue({ body }, response);
    assert.equal(response.statusCode, 400);
    assert.match(response.payload.message, expectedMessage);
  }
});

test("issue schema no longer defines coordinate fields", () => {
  assert.equal(Issue.schema.path("coordinates"), undefined);
  assert.equal(Issue.schema.path("latitude"), undefined);
  assert.equal(Issue.schema.path("longitude"), undefined);
});

test("issue submission creates an owned issue, initial timeline, notification, and audit log", async () => {
  const responsibleUserId = new mongoose.Types.ObjectId();
  const responsibilityId = new mongoose.Types.ObjectId();
  const localBodyResponsibilityId = new mongoose.Types.ObjectId();
  const localBodyResponsibleUserId = new mongoose.Types.ObjectId();
  const methods = [
    [mongoose, "startSession"],
    [Category, "findOne"],
    [LocalBody, "findOne"],
    [Area, "findOne"],
    [Department, "findOne"],
    [Responsibility, "find"],
    [User, "find"],
    [Issue.prototype, "save"],
    [IssueAssignment, "create"],
    [IssueUpdate, "create"],
    [Notification, "create"],
    [AuditLog, "create"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  const departmentId = new mongoose.Types.ObjectId();
  const residentId = new mongoose.Types.ObjectId();
  const session = {
    withTransaction: async (callback) => callback(session),
    endSession: async () => {},
  };
  const category = {
    departmentId,
    resolutionTime: 24,
    resolutionTimeUnit: "hours",
  };
  const responsibilityQuery = {
    select() {
      return this;
    },
    session() {
      return this;
    },
    lean: async () => [
      {
        _id: responsibilityId,
        responsibleUserId,
        jurisdictionLevel: "ward",
        categoryIds: [],
      },
      {
        _id: localBodyResponsibilityId,
        responsibleUserId: localBodyResponsibleUserId,
        jurisdictionLevel: "local_body",
        categoryIds: [],
      },
    ],
  };
  const userQuery = {
    select() {
      return this;
    },
    session() {
      return this;
    },
    lean: async () => [
      { _id: responsibleUserId },
      { _id: localBodyResponsibleUserId },
    ],
  };
  const captured = {};
  let activeReferenceQueries = 0;
  let maxConcurrentReferenceQueries = 0;
  const selectedLocalBodyId = "507f1f77bcf86cd799439013";
  const selectedAreaId = "507f1f77bcf86cd799439014";
  const referenceQuery = (result) => ({
    session() {
      return this;
    },
    select: async () => {
      activeReferenceQueries += 1;
      maxConcurrentReferenceQueries = Math.max(
        maxConcurrentReferenceQueries,
        activeReferenceQueries
      );
      await new Promise((resolve) => setTimeout(resolve, 5));
      activeReferenceQueries -= 1;
      return result;
    },
  });

  mongoose.startSession = async () => session;
  Category.findOne = () => referenceQuery(category);
  LocalBody.findOne = () =>
    referenceQuery({ _id: new mongoose.Types.ObjectId() });
  Area.findOne = (filter) => {
    captured.areaFilter = filter;
    return referenceQuery({ _id: new mongoose.Types.ObjectId() });
  };
  Department.findOne = () => referenceQuery({ _id: departmentId });
  Responsibility.find = (filter) => {
    captured.responsibilityFilter = filter;
    return responsibilityQuery;
  };
  User.find = () => userQuery;
  Issue.prototype.save = async function saveIssue() {
    await this.validate();
    return this;
  };
  IssueAssignment.create = async (documents, options) => {
    captured.assignments = documents;
    captured.assignmentOptions = options;
  };
  IssueUpdate.create = async (documents, options) => {
    captured.updates = documents;
    captured.updateOptions = options;
  };
  Notification.create = async (documents, options) => {
    captured.notifications = documents;
    captured.notificationOptions = options;
  };
  AuditLog.create = async (documents, options) => {
    captured.auditLogs = documents;
    captured.auditOptions = options;
  };

  try {
    const response = createResponse();
    await createIssue(
      {
        body: {
          title: "Blocked drain",
          description: "Water is overflowing onto the road.",
          address: "Main Road near the bus stop",
          categoryId: "507f1f77bcf86cd799439011",
          localBodyId: selectedLocalBodyId,
          areaId: selectedAreaId,
        },
        user: { _id: residentId },
        ip: "127.0.0.1",
        get: () => "resident-test",
      },
      response
    );

    assert.equal(response.statusCode, 201);
    assert.match(response.payload.message, /routed to the responsible person/i);
    assert.equal(response.payload.routing.status, "assigned");
    assert.equal(
      response.payload.routing.assignedTo,
      String(responsibleUserId)
    );
    assert.equal(String(response.payload.data.reportedBy), String(residentId));
    assert.equal(response.payload.data.address, "Main Road near the bus stop");
    assert.equal(String(response.payload.data.departmentId), String(departmentId));
    assert.equal(
      String(response.payload.data.localBodyId),
      selectedLocalBodyId
    );
    assert.equal(
      String(response.payload.data.areaId),
      selectedAreaId
    );
    assert.equal(response.payload.data.status, "submitted");
    assert.match(response.payload.data.issueNumber, /^CT-\d{8}-[A-F0-9]{12}$/);
    assert.equal(
      response.payload.data.dueDate.getTime() -
        response.payload.data.submittedAt.getTime(),
      24 * 60 * 60 * 1000
    );
    assert.equal(captured.updates[0].status, "submitted");
    assert.equal(captured.notifications[0].type, "issue_submitted");
    assert.equal(captured.notifications[1].type, "issue_routed");
    assert.equal(
      String(captured.assignments[0].assignedTo),
      String(responsibleUserId)
    );
    assert.equal(
      String(captured.assignments[0].responsibilityId),
      String(responsibilityId)
    );
    assert.equal(captured.assignments[0].assignmentType, "automatic");
    assert.equal(
      String(captured.responsibilityFilter.departmentId),
      String(departmentId)
    );
    assert.equal(captured.areaFilter.localBodyId, selectedLocalBodyId);
    assert.equal(captured.areaFilter._id, selectedAreaId);
    assert.equal(captured.areaFilter.isActive, true);
    assert.equal(maxConcurrentReferenceQueries, 1);
    assert.equal(captured.responsibilityFilter.$and[1].$or.length, 2);
    assert.equal(captured.auditLogs[0].action, "issue_submitted");
    assert.equal(captured.updateOptions.session, session);
    assert.equal(captured.notificationOptions.session, session);
    assert.equal(captured.auditOptions.session, session);
    assert.equal(captured.assignmentOptions.session, session);
    assert.equal("coordinates" in response.payload.data, false);
  } finally {
    originals.forEach(([target, key, original]) => {
      target[key] = original;
    });
  }
});

test("issue remains submitted when no active responsibility matches", async () => {
  const methods = [
    [mongoose, "startSession"],
    [Category, "findOne"],
    [LocalBody, "findOne"],
    [Area, "findOne"],
    [Department, "findOne"],
    [Responsibility, "find"],
    [User, "find"],
    [Issue.prototype, "save"],
    [IssueAssignment, "create"],
    [IssueUpdate, "create"],
    [Notification, "create"],
    [AuditLog, "create"],
  ];
  const originals = methods.map(([target, key]) => [target, key, target[key]]);
  const session = {
    withTransaction: async (callback) => callback(session),
    endSession: async () => {},
  };
  const referenceQuery = (result) => ({
    session() {
      return this;
    },
    select: async () => result,
  });
  let notifications;

  mongoose.startSession = async () => session;
  Category.findOne = () =>
    referenceQuery({
      departmentId: new mongoose.Types.ObjectId(),
      resolutionTime: 7,
      resolutionTimeUnit: "days",
    });
  LocalBody.findOne = () =>
    referenceQuery({ _id: new mongoose.Types.ObjectId() });
  Area.findOne = () =>
    referenceQuery({ _id: new mongoose.Types.ObjectId() });
  Department.findOne = () =>
    referenceQuery({ _id: new mongoose.Types.ObjectId() });
  Responsibility.find = () => ({
    select() {
      return this;
    },
    session() {
      return this;
    },
    lean: async () => [],
  });
  User.find = async () => {
    throw new Error("No user lookup is needed without responsibilities.");
  };
  Issue.prototype.save = async function saveIssue() {
    await this.validate();
    return this;
  };
  IssueAssignment.create = async () => {
    throw new Error("An unmatched issue must not create an assignment.");
  };
  IssueUpdate.create = async () => {};
  Notification.create = async (documents) => {
    notifications = documents;
  };
  AuditLog.create = async () => {};

  try {
    const response = createResponse();
    await createIssue(
      {
        body: {
          title: "Blocked drain",
          description: "Water is overflowing onto the road.",
          address: "Main Road near the bus stop",
          categoryId: "507f1f77bcf86cd799439011",
          localBodyId: "507f1f77bcf86cd799439013",
          areaId: "507f1f77bcf86cd799439014",
        },
        user: { _id: new mongoose.Types.ObjectId() },
        ip: "127.0.0.1",
        get: () => "resident-test",
      },
      response
    );

    assert.equal(response.statusCode, 201);
    assert.match(response.payload.message, /remains unassigned/i);
    assert.equal(response.payload.routing.status, "unassigned");
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].type, "issue_submitted");
  } finally {
    originals.forEach(([target, key, original]) => {
      target[key] = original;
    });
  }
});

test("resident issue detail and timeline validate IDs and enforce ownership", async () => {
  const invalidIdResponse = createResponse();
  await getMyIssueById(
    { params: { id: "invalid" }, user: { _id: "507f1f77bcf86cd799439011" } },
    invalidIdResponse
  );
  assert.equal(invalidIdResponse.statusCode, 400);

  const invalidUpdatesIdResponse = createResponse();
  await getMyIssueUpdates(
    { params: { id: "invalid" }, user: { _id: "507f1f77bcf86cd799439011" } },
    invalidUpdatesIdResponse
  );
  assert.equal(invalidUpdatesIdResponse.statusCode, 400);

  const originalFindOne = Issue.findOne;
  let detailFilter;
  let updatesFilter;
  let detailProjection;
  let issueFindCount = 0;
  const detailQuery = {
    populate() {
      return this;
    },
    lean: async () => null,
    select(projection) {
      detailProjection = projection;
      return this;
    },
  };
  Issue.findOne = (filter) => {
    if (issueFindCount++ === 0) detailFilter = filter;
    else updatesFilter = filter;
    return detailQuery;
  };

  try {
    const userId = "507f1f77bcf86cd799439012";
    const issueId = "507f1f77bcf86cd799439011";
    const detailResponse = createResponse();
    await getMyIssueById(
      { params: { id: issueId }, user: { _id: userId } },
      detailResponse
    );
    assert.equal(detailResponse.statusCode, 404);
    assert.equal(String(detailFilter.reportedBy), userId);
    assert.equal(detailProjection, "-coordinates -latitude -longitude");

    const updatesResponse = createResponse();
    await getMyIssueUpdates(
      { params: { id: issueId }, user: { _id: userId } },
      updatesResponse
    );
    assert.equal(updatesResponse.statusCode, 404);
    assert.equal(String(updatesFilter.reportedBy), userId);
  } finally {
    Issue.findOne = originalFindOne;
  }
});

test("resident timeline includes rejection reason without exposing private updates", async () => {
  const userId = "507f1f77bcf86cd799439012";
  const issueId = "507f1f77bcf86cd799439011";
  let issueFilter;
  let updateFilter;
  const originalFindOne = Issue.findOne;
  const originalUpdateFind = IssueUpdate.find;
  Issue.findOne = (filter) => {
    issueFilter = filter;
    return {
      select() { return this; },
      lean: async () => ({ status: "rejected", rejectionReason: "Duplicate report" }),
    };
  };
  IssueUpdate.find = (filter) => {
    updateFilter = filter;
    return {
      populate() { return this; },
      sort() { return this; },
      lean: async () => [{ updateType: "rejection", status: "rejected", description: "Complaint status changed to rejected." }],
    };
  };
  try {
    const res = createResponse();
    await getMyIssueUpdates({ params: { id: issueId }, user: { _id: userId } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(String(issueFilter.reportedBy), userId);
    assert.deepEqual(updateFilter, { issueId, isPublic: true });
    assert.equal(res.payload.data[0].description, "Rejection reason: Duplicate report");
  } finally {
    Issue.findOne = originalFindOne;
    IssueUpdate.find = originalUpdateFind;
  }
});

test("resident complaint details return the saved rejection reason to its owner", async () => {
  const originalFindOne = Issue.findOne;
  let filter;
  const issue = {
    _id: "507f1f77bcf86cd799439011",
    status: "rejected",
    rejectionReason: "Duplicate report",
  };
  Issue.findOne = (query) => {
    filter = query;
    return {
      select() { return this; },
      populate() { return this; },
      lean: async () => issue,
    };
  };
  try {
    const res = createResponse();
    await getMyIssueById({
      params: { id: issue._id },
      user: { _id: "507f1f77bcf86cd799439012" },
    }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(String(filter.reportedBy), "507f1f77bcf86cd799439012");
    assert.equal(res.payload.data.rejectionReason, "Duplicate report");
  } finally {
    Issue.findOne = originalFindOne;
  }
});

test("resident timeline uses the missing-reason fallback for older rejected complaints", async () => {
  const originalFindOne = Issue.findOne;
  const originalUpdateFind = IssueUpdate.find;
  Issue.findOne = () => ({
    select() { return this; },
    lean: async () => ({ status: "rejected", rejectionReason: null }),
  });
  IssueUpdate.find = () => ({
    populate() { return this; },
    sort() { return this; },
    lean: async () => [{ updateType: "rejection", status: "rejected", description: "Complaint status changed to rejected." }],
  });
  try {
    const res = createResponse();
    await getMyIssueUpdates({
      params: { id: "507f1f77bcf86cd799439011" },
      user: { _id: "507f1f77bcf86cd799439012" },
    }, res);
    assert.equal(res.payload.data[0].description, "No rejection reason was provided.");
  } finally {
    Issue.findOne = originalFindOne;
    IssueUpdate.find = originalUpdateFind;
  }
});

test("notification actions validate IDs and scope reads to the authenticated recipient", async () => {
  const invalidIdResponse = createResponse();
  await markNotificationRead(
    {
      params: { id: "invalid" },
      user: {
        _id: "507f1f77bcf86cd799439011",
        accountType: "user",
      },
    },
    invalidIdResponse
  );
  assert.equal(invalidIdResponse.statusCode, 400);

  const invalidFilterResponse = createResponse();
  await getNotifications(
    {
      query: { isRead: "sometimes" },
      user: {
        _id: "507f1f77bcf86cd799439011",
        accountType: "user",
      },
    },
    invalidFilterResponse
  );
  assert.equal(invalidFilterResponse.statusCode, 400);

  const originalFindOne = Notification.findOne;
  let findFilter;
  Notification.findOne = async (filter) => {
    findFilter = filter;
    return null;
  };
  try {
    const userId = "507f1f77bcf86cd799439012";
    const response = createResponse();
    await markNotificationRead(
      {
        params: { id: "507f1f77bcf86cd799439011" },
        user: { _id: userId, accountType: "user" },
      },
      response
    );
    assert.equal(response.statusCode, 404);
    assert.equal(String(findFilter.recipientId), userId);
    assert.equal(findFilter.recipientModel, "User");
  } finally {
    Notification.findOne = originalFindOne;
  }
});

test("mark-all notifications only updates the authenticated recipient", async () => {
  const originalUpdateMany = Notification.updateMany;
  let updateFilter;
  Notification.updateMany = async (filter) => {
    updateFilter = filter;
    return { modifiedCount: 2 };
  };
  try {
    const userId = "507f1f77bcf86cd799439012";
    const response = createResponse();
    await markAllNotificationsRead(
      { user: { _id: userId, accountType: "user" } },
      response
    );
    assert.equal(response.statusCode, 200);
    assert.equal(response.payload.modifiedCount, 2);
    assert.equal(String(updateFilter.recipientId), userId);
    assert.equal(updateFilter.recipientModel, "User");
    assert.equal(updateFilter.isRead, false);
  } finally {
    Notification.updateMany = originalUpdateMany;
  }
});
