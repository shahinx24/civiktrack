const { randomBytes } = require("node:crypto");
const mongoose = require("mongoose");
const Area = require("../models/Area");
const AuditLog = require("../models/AuditLog");
const Category = require("../models/Category");
const Department = require("../models/Department");
const Issue = require("../models/Issue");
const IssueAssignment = require("../models/IssueAssignment");
const IssueUpdate = require("../models/IssueUpdate");
const LocalBody = require("../models/LocalBody");
const Notification = require("../models/Notification");
const Responsibility = require("../models/Responsibility");
const User = require("../models/User");

const ISSUE_STATUSES = [
  "submitted",
  "under_review",
  "under_inspection",
  "in_progress",
  "awaiting_resources",
  "resolved",
  "rejected",
  "expired",
  "reopened",
];

const createHttpError = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const validateObjectId = (value, label) => {
  if (typeof value !== "string" || !/^[a-f\d]{24}$/i.test(value)) {
    throw createHttpError(400, `A valid ${label} is required.`);
  }
};

const parsePositiveInteger = (value, fallback, maximum) => {
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(String(value))) {
    throw createHttpError(400, "Pagination values must be positive integers.");
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw createHttpError(400, "Pagination values must be positive integers.");
  }
  return Math.min(parsed, maximum);
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const populateIssue = (query) =>
  query
    .select("-coordinates -latitude -longitude")
    .populate("categoryId", "name icon")
    .populate("departmentId", "name")
    .populate("constituencyId", "name district")
    .populate("localBodyId", "name type")
    .populate("areaId", "name wardNumber");

const validateIssuePayload = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw createHttpError(400, "A JSON object is required.");
  }

  const allowedFields = [
    "title",
    "description",
    "categoryId",
    "departmentId",
    "localBodyId",
    "areaId",
    "address",
  ];
  const unsupportedField = Object.keys(body).find(
    (field) => !allowedFields.includes(field)
  );
  if (unsupportedField) {
    throw createHttpError(400, `Unsupported issue field: ${unsupportedField}.`);
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const address = typeof body.address === "string" ? body.address.trim() : "";
  if (!title || title.length > 150) {
    throw createHttpError(400, "Issue title is required and must be 150 characters or fewer.");
  }
  if (!description || description.length > 5000) {
    throw createHttpError(400, "Issue description is required and must be 5000 characters or fewer.");
  }
  if (!address || address.length > 500) {
    throw createHttpError(400, "A street address of 500 characters or fewer is required.");
  }

  validateObjectId(body.categoryId, "category ID");
  if (body.departmentId !== undefined) {
    validateObjectId(body.departmentId, "responsible department ID");
  }
  validateObjectId(body.localBodyId, "local body ID");
  validateObjectId(body.areaId, "area ID");

  return {
    title,
    description,
    address,
    categoryId: body.categoryId,
    ...(body.departmentId ? { departmentId: body.departmentId } : {}),
    localBodyId: body.localBodyId,
    areaId: body.areaId,
  };
};

const validateIssueReferences = async (payload, session) => {
  // MongoDB sessions cannot execute operations in parallel. Keep each lookup
  // sequential so only one command starts on this transaction at a time.
  const category = await Category.findOne({
    _id: payload.categoryId,
    isActive: true,
  })
    .session(session)
    .select("departmentId sharedDepartmentIds resolutionTime resolutionTimeUnit");
  const localBody = await LocalBody.findOne({
    _id: payload.localBodyId,
    isActive: true,
  })
    .session(session)
    .select("_id");
  const area = await Area.findOne({
    _id: payload.areaId,
    localBodyId: payload.localBodyId,
    isActive: true,
  })
    .session(session)
    .select("_id constituencyId");

  if (!category || !localBody || !area) {
    throw createHttpError(
      400,
      "Select an active category, local body, and ward that belong together."
    );
  }

  const validDepartmentIds = [category.departmentId, ...(category.sharedDepartmentIds || [])];
  const selectedDepartmentId = payload.departmentId || (
    validDepartmentIds.length === 1 ? category.departmentId : null
  );
  if (!selectedDepartmentId) {
    throw createHttpError(400, "Select the responsible authority for this category.");
  }
  if (!validDepartmentIds.some((id) => String(id) === String(selectedDepartmentId))) {
    throw createHttpError(400, "Select a responsible authority configured for this category.");
  }
  const department = await Department.findOne({
    _id: selectedDepartmentId,
    isActive: true,
  })
    .session(session)
    .select("_id");
  if (!department) {
    throw createHttpError(
      400,
      "The selected issue category has no active responsible department."
    );
  }

  return { category, department, area };
};

const findResponsiblePersonnel = async (payload, submittedAt, session) => {
  const responsibilities = await Responsibility.find({
    departmentId: payload.departmentId,
    status: "active",
    effectiveFrom: { $lte: submittedAt },
    $and: [
      {
        $or: [
          { effectiveUntil: null },
          { effectiveUntil: { $gt: submittedAt } },
        ],
      },
      {
        $or: [
          {
            jurisdictionLevel: "ward",
            localBodyId: payload.localBodyId,
            areaIds: payload.areaId,
          },
          {
            jurisdictionLevel: "local_body",
            localBodyId: payload.localBodyId,
          },
          ...(payload.constituencyId
            ? [
                {
                  jurisdictionLevel: "constituency",
                  constituencyId: payload.constituencyId,
                },
              ]
            : []),
        ],
      },
    ],
  })
    .select("_id responsibleUserId jurisdictionLevel categoryIds")
    .session(session)
    .lean();

  const categoryMatches = responsibilities.filter(
    (responsibility) =>
      (responsibility.categoryIds || []).length === 0 ||
      responsibility.categoryIds.some(
        (categoryId) => String(categoryId) === String(payload.categoryId)
      )
  );
  if (!categoryMatches.length) return null;

  const users = await User.find({
    _id: {
      $in: categoryMatches.map(({ responsibleUserId }) => responsibleUserId),
    },
    role: "authorized",
    accountStatus: "active",
    isBlacklisted: { $ne: true },
    deletedAt: null,
  })
    .select("_id")
    .session(session)
    .lean();
  const activeUserIds = new Set(users.map(({ _id }) => String(_id)));
  const rank = { ward: 0, local_body: 1, constituency: 2 };
  const eligible = categoryMatches.filter((responsibility) =>
    activeUserIds.has(String(responsibility.responsibleUserId))
  );
  if (!eligible.length) return null;

  const mostSpecificRank = Math.min(
    ...eligible.map(({ jurisdictionLevel }) => rank[jurisdictionLevel])
  );
  const mostSpecific = eligible.filter(
    ({ jurisdictionLevel }) => rank[jurisdictionLevel] === mostSpecificRank
  );
  const responsibleUserIds = new Set(
    mostSpecific.map(({ responsibleUserId }) => String(responsibleUserId))
  );

  if (responsibleUserIds.size !== 1) return null;
  return mostSpecific[0];
};

const generateIssueNumber = (date = new Date()) =>
  `CT-${date.toISOString().slice(0, 10).replace(/-/g, "")}-${randomBytes(6)
    .toString("hex")
    .toUpperCase()}`;

const sendReadError = (error, res, label) => {
  if (error.status) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
    });
  }
  console.error(`${label} Error:`, error);
  return res.status(500).json({
    success: false,
    message: `${label} failed.`,
  });
};

const sendMutationError = (error, res) => {
  if (error.status) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
    });
  }
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A complaint with this reference already exists. Please submit again.",
    });
  }
  if (
    error.code === 20 ||
    /Transaction numbers are only allowed|does not support transactions/i.test(
      error.message
    )
  ) {
    return res.status(503).json({
      success: false,
      message:
        "The database does not support transactions; no complaint was submitted.",
    });
  }
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
  console.error("Create Resident Issue Error:", error);
  return res.status(500).json({
    success: false,
    message: "Failed to submit complaint.",
  });
};

const getMyIssues = async (req, res) => {
  try {
    const {
      status,
      categoryId,
      q,
      page: pageValue,
      limit: limitValue,
    } = req.query;
    if (status && !ISSUE_STATUSES.includes(status)) {
      throw createHttpError(400, "Invalid issue status filter.");
    }
    if (categoryId) validateObjectId(categoryId, "category ID");
    if (q !== undefined && (typeof q !== "string" || q.trim().length > 100)) {
      throw createHttpError(400, "Search text must be 100 characters or fewer.");
    }

    const page = parsePositiveInteger(pageValue, 1, 1000000);
    const limit = parsePositiveInteger(limitValue, 10, 50);
    const search = typeof q === "string" ? q.trim() : "";
    const filter = {
      reportedBy: req.user._id,
      ...(status ? { status } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(search
        ? {
            $or: [
              { issueNumber: { $regex: escapeRegex(search), $options: "i" } },
              { title: { $regex: escapeRegex(search), $options: "i" } },
            ],
          }
        : {}),
    };

    const [data, total, statusCounts] = await Promise.all([
      populateIssue(
        Issue.find(filter)
          .sort({ submittedAt: -1, _id: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
      ).lean(),
      Issue.countDocuments(filter),
      Issue.aggregate([
        { $match: { reportedBy: req.user._id } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);

    const counts = Object.fromEntries(ISSUE_STATUSES.map((value) => [value, 0]));
    statusCounts.forEach(({ _id, count }) => {
      counts[_id] = count;
    });

    return res.status(200).json({
      success: true,
      count: data.length,
      total,
      currentPage: page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      summary: {
        total: Object.values(counts).reduce((sum, count) => sum + count, 0),
        inProgress:
          counts.under_review +
          counts.under_inspection +
          counts.in_progress +
          counts.awaiting_resources,
        resolved: counts.resolved,
        expired: counts.expired,
        statusCounts: counts,
      },
      data,
    });
  } catch (error) {
    return sendReadError(error, res, "Get Resident Issues");
  }
};

const createIssue = async (req, res) => {
  let session;
  try {
    const payload = validateIssuePayload(req.body);
    session = await mongoose.startSession();
    let issue;
    let assignment;
    await session.withTransaction(async () => {
      assignment = null;
      const { category, department, area } = await validateIssueReferences(payload, session);
      payload.departmentId = String(department._id);
      const submittedAt = new Date();
      const duration =
        category.resolutionTimeUnit === "hours"
          ? category.resolutionTime * 60 * 60 * 1000
          : category.resolutionTime * 24 * 60 * 60 * 1000;

      issue = new Issue({
        ...payload,
        ...(area.constituencyId ? { constituencyId: area.constituencyId } : {}),
        issueNumber: generateIssueNumber(submittedAt),
        reportedBy: req.user._id,
        departmentId: department._id,
        status: "submitted",
        submittedAt,
        dueDate: new Date(submittedAt.getTime() + duration),
      });
      await issue.save({ session });

      const responsibility = await findResponsiblePersonnel(
        {
          ...payload,
          ...(area.constituencyId
            ? { constituencyId: String(area.constituencyId) }
            : {}),
        },
        submittedAt,
        session
      );
      if (responsibility) {
        assignment = {
          issueId: issue._id,
          responsibilityId: responsibility._id,
          assignedTo: responsibility.responsibleUserId,
          assignedBy: req.user._id,
          assignedByModel: "User",
          assignmentType: "automatic",
          status: "assigned",
          assignedAt: submittedAt,
          dueDate: issue.dueDate,
        };
        await IssueAssignment.create([assignment], { session, ordered: true });
      }

      await IssueUpdate.create(
        [
          {
            issueId: issue._id,
            updatedBy: req.user._id,
            updatedByModel: "User",
            updateType: "status_change",
            status: "submitted",
            description: "Complaint submitted and awaiting review.",
            isPublic: true,
          },
        ],
        { session, ordered: true }
      );

      await Notification.create(
        [
          {
            recipientId: req.user._id,
            recipientModel: "User",
            type: "issue_submitted",
            title: "Complaint submitted",
            message: `Your complaint ${issue.issueNumber} was submitted successfully.`,
            issueId: issue._id,
          },
          ...(assignment
            ? [
                {
                  recipientId: assignment.assignedTo,
                  recipientModel: "User",
                  type: "issue_routed",
                  title: "New issue assigned",
                  message: `Complaint ${issue.issueNumber} was routed to your department responsibility.`,
                  issueId: issue._id,
                  responsibilityId: assignment.responsibilityId,
                },
              ]
            : []),
        ],
        { session, ordered: true }
      );

      await AuditLog.create(
        [
          {
            performedBy: req.user._id,
            performedByModel: "User",
            action: "issue_submitted",
            targetId: issue._id,
            targetModel: "Issue",
            description: `Resident submitted complaint ${issue.issueNumber}.`,
            newData: {
              issueNumber: issue.issueNumber,
              title: issue.title,
              categoryId: issue.categoryId,
              status: issue.status,
            },
            ipAddress: req.ip,
            userAgent: req.get("user-agent"),
          },
        ],
        { session, ordered: true }
      );
    });

    return res.status(201).json({
      success: true,
      message: assignment
        ? "Complaint submitted and routed to the responsible person."
        : "Complaint submitted. It remains unassigned until a responsible person is configured.",
      routing: assignment
        ? {
            status: "assigned",
            assignedTo: String(assignment.assignedTo),
          }
        : { status: "unassigned" },
      data: issue,
    });
  } catch (error) {
    return sendMutationError(error, res);
  } finally {
    if (session) await session.endSession();
  }
};

const getMyIssueById = async (req, res) => {
  try {
    validateObjectId(req.params.id, "issue ID");
    const issue = await populateIssue(
      Issue.findOne({
        _id: req.params.id,
        reportedBy: req.user._id,
      })
    ).lean();
    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found.",
      });
    }
    return res.status(200).json({ success: true, data: issue });
  } catch (error) {
    return sendReadError(error, res, "Get Resident Issue");
  }
};

const getMyIssueUpdates = async (req, res) => {
  try {
    validateObjectId(req.params.id, "issue ID");
    const issue = await Issue.findOne({
      _id: req.params.id,
      reportedBy: req.user._id,
    })
      .select("status rejectionReason")
      .lean();
    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found.",
      });
    }

    const updates = await IssueUpdate.find({
      issueId: req.params.id,
      isPublic: true,
    })
      .populate("updatedBy", "name role")
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    const data = updates.map((update) => {
      if (update.updateType !== "rejection") return update;
      const reasonPrefix = "Rejection reason:";
      if (update.description?.startsWith(reasonPrefix) && update.description.slice(reasonPrefix.length).trim()) {
        return update;
      }
      if (update.description?.trim() && !/^Complaint status changed to rejected\.?$/i.test(update.description.trim())) {
        return update;
      }
      return {
        ...update,
        description: issue.rejectionReason
          ? `${reasonPrefix} ${issue.rejectionReason}`
          : "No rejection reason was provided.",
      };
    });
    return res.status(200).json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    return sendReadError(error, res, "Get Resident Issue Updates");
  }
};

module.exports = {
  getMyIssues,
  createIssue,
  getMyIssueById,
  getMyIssueUpdates,
};
