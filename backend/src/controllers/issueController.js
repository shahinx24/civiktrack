const { randomBytes } = require("node:crypto");
const mongoose = require("mongoose");
const Area = require("../models/Area");
const AuditLog = require("../models/AuditLog");
const Category = require("../models/Category");
const Constituency = require("../models/Constituency");
const Department = require("../models/Department");
const Issue = require("../models/Issue");
const IssueUpdate = require("../models/IssueUpdate");
const LocalBody = require("../models/LocalBody");
const Notification = require("../models/Notification");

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
    "constituencyId",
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
  validateObjectId(body.constituencyId, "constituency ID");
  validateObjectId(body.localBodyId, "local body ID");
  validateObjectId(body.areaId, "area ID");

  return {
    title,
    description,
    address,
    categoryId: body.categoryId,
    constituencyId: body.constituencyId,
    localBodyId: body.localBodyId,
    areaId: body.areaId,
  };
};

const validateIssueReferences = async (payload, session) => {
  const [category, constituency, localBody, area] = await Promise.all([
    Category.findOne({ _id: payload.categoryId, isActive: true })
      .session(session)
      .select("departmentId resolutionTime resolutionTimeUnit"),
    Constituency.findOne({
      _id: payload.constituencyId,
      isActive: true,
    })
      .session(session)
      .select("_id"),
    LocalBody.findOne({
      _id: payload.localBodyId,
      constituencyId: payload.constituencyId,
      isActive: true,
    })
      .session(session)
      .select("_id constituencyId"),
    Area.findOne({
      _id: payload.areaId,
      localBodyId: payload.localBodyId,
      constituencyId: payload.constituencyId,
      isActive: true,
    })
      .session(session)
      .select("_id"),
  ]);

  if (!category || !constituency || !localBody || !area) {
    throw createHttpError(
      400,
      "Select an active category, constituency, local body, and ward that belong together."
    );
  }

  const department = await Department.findOne({
    _id: category.departmentId,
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

  return { category, department };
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
    await session.withTransaction(async () => {
      const { category } = await validateIssueReferences(payload, session);
      const submittedAt = new Date();
      const duration =
        category.resolutionTimeUnit === "hours"
          ? category.resolutionTime * 60 * 60 * 1000
          : category.resolutionTime * 24 * 60 * 60 * 1000;

      issue = new Issue({
        ...payload,
        issueNumber: generateIssueNumber(submittedAt),
        reportedBy: req.user._id,
        departmentId: category.departmentId,
        status: "submitted",
        submittedAt,
        dueDate: new Date(submittedAt.getTime() + duration),
      });
      await issue.save({ session });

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
        { session }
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
        ],
        { session }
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
        { session }
      );
    });

    return res.status(201).json({
      success: true,
      message: "Complaint submitted successfully.",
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
    const issue = await Issue.exists({
      _id: req.params.id,
      reportedBy: req.user._id,
    });
    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found.",
      });
    }

    const data = await IssueUpdate.find({
      issueId: req.params.id,
      isPublic: true,
    })
      .populate("updatedBy", "name role")
      .sort({ createdAt: 1, _id: 1 })
      .lean();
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
