const User = require("../models/User");
const LocalBody = require("../models/LocalBody");
const Issue = require("../models/Issue");
const IssueAssignment = require("../models/IssueAssignment");
const Category = require("../models/Category");
const Area = require("../models/Area");
const Department = require("../models/Department");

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
const PAGE_SIZE_DEFAULT = 10;
const PAGE_SIZE_MAX = 100;

const createHttpError = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const parsePositiveInteger = (value, fallback, max = Number.MAX_SAFE_INTEGER) => {
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(String(value))) {
    throw createHttpError(400, "Pagination values must be positive integers.");
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw createHttpError(400, "Pagination values must be positive integers.");
  }
  return Math.min(parsed, max);
};

const isObjectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getMlaLocalBodyIds = async (userId) => {
  const mla = await User.findOne({
    _id: userId,
    role: "authorized_official",
    accountStatus: "active",
    deletedAt: null,
    isBlacklisted: { $ne: true },
  }).select("localBodyId");

  if (!mla?.localBodyId) {
    throw createHttpError(403, "Your MLA account has no valid Local Body assignment.");
  }

  const assignedLocalBody = await LocalBody.findOne({
    _id: mla.localBodyId,
    isActive: true,
  }).select("_id constituencyId");
  if (!assignedLocalBody) {
    throw createHttpError(403, "Your MLA Local Body assignment is unavailable.");
  }

  let localBodyIds = [assignedLocalBody._id];
  if (assignedLocalBody.constituencyId) {
    const constituencyLocalBodies = await LocalBody.find({
      constituencyId: assignedLocalBody.constituencyId,
      isActive: true,
    }).select("_id");
    localBodyIds = [...localBodyIds, ...constituencyLocalBodies.map(({ _id }) => _id)];
  }

  return [...new Map(localBodyIds.map((id) => [String(id), id])).values()];
};

const withLocalBodyScope = (localBodyIds, extra = {}) => ({
  ...extra,
  localBodyId: { $in: localBodyIds },
});

const parseDateRange = (query = {}) => {
  const dateRange = {};
  const parseDate = (value, label) => {
    if (value === undefined) return null;
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw createHttpError(400, `${label} must use YYYY-MM-DD format.`);
    }
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      throw createHttpError(400, `${label} is not a valid date.`);
    }
    return date;
  };

  const startDate = parseDate(query.startDate, "startDate");
  const endDate = parseDate(query.endDate, "endDate");
  if (startDate && endDate && startDate > endDate) {
    throw createHttpError(400, "startDate must be on or before endDate.");
  }
  if (startDate) dateRange.$gte = startDate;
  if (endDate) {
    const endExclusive = new Date(endDate);
    endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
    dateRange.$lt = endExclusive;
  }
  return Object.keys(dateRange).length ? { submittedAt: dateRange } : {};
};

const analyticsMatch = (localBodyIds, dateFilter) =>
  withLocalBodyScope(localBodyIds, dateFilter);

const resolutionDaysExpression = {
  $divide: [{ $subtract: ["$resolvedAt", "$submittedAt"] }, 86_400_000],
};

const analyticsGroupStage = {
  $group: {
    _id: null,
    totalIssues: { $sum: 1 },
    resolvedIssues: { $sum: { $cond: [{ $eq: ["$status", "resolved"] }, 1, 0] } },
    pendingIssues: {
      $sum: {
        $cond: [
          { $in: ["$status", ["submitted", "under_review", "under_inspection", "awaiting_resources", "reopened"]] },
          1,
          0,
        ],
      },
    },
    inProgressIssues: { $sum: { $cond: [{ $eq: ["$status", "in_progress"] }, 1, 0] } },
    rejectedIssues: { $sum: { $cond: [{ $eq: ["$status", "rejected"] }, 1, 0] } },
    overdueIssues: {
      $sum: {
        $cond: [
          {
            $and: [
              { $ne: ["$dueDate", null] },
              { $lt: ["$dueDate", new Date()] },
              { $not: [{ $in: ["$status", ["resolved", "rejected", "expired"]] }] },
            ],
          },
          1,
          0,
        ],
      },
    },
    averageResolutionTime: {
      $avg: {
        $cond: [
          {
            $and: [
              { $eq: ["$status", "resolved"] },
              { $ne: ["$resolvedAt", null] },
              { $ne: ["$submittedAt", null] },
            ],
          },
          resolutionDaysExpression,
          null,
        ],
      },
    },
  },
};

const addResolutionRate = (stats) => ({
  totalIssues: stats.totalIssues || 0,
  resolvedIssues: stats.resolvedIssues || 0,
  pendingIssues: stats.pendingIssues || 0,
  inProgressIssues: stats.inProgressIssues || 0,
  rejectedIssues: stats.rejectedIssues || 0,
  resolutionRate: stats.totalIssues
    ? Number(((stats.resolvedIssues / stats.totalIssues) * 100).toFixed(2))
    : 0,
  averageResolutionTime:
    stats.averageResolutionTime == null
      ? null
      : Number(stats.averageResolutionTime.toFixed(2)),
  overdueIssues: stats.overdueIssues || 0,
});

const getOfficialReportSummary = async (req, res) => {
  try {
    const dateFilter = parseDateRange(req.query);
    const localBodyIds = await getMlaLocalBodyIds(req.user._id);
    const [stats = {}] = await Issue.aggregate([
      { $match: analyticsMatch(localBodyIds, dateFilter) },
      analyticsGroupStage,
    ]);
    return res.status(200).json({ success: true, data: addResolutionRate(stats) });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ success: false, message: error.message });
    }
    console.error("Official Report Summary Error:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch constituency report summary." });
  }
};

const getOfficialDepartmentReports = async (req, res) => {
  try {
    const dateFilter = parseDateRange(req.query);
    const localBodyIds = await getMlaLocalBodyIds(req.user._id);
    const departments = await Issue.aggregate([
      { $match: analyticsMatch(localBodyIds, dateFilter) },
      { $match: { departmentId: { $ne: null } } },
      {
        $group: {
          ...analyticsGroupStage.$group,
          _id: "$departmentId",
        },
      },
      {
        $lookup: {
          from: Department.collection.name,
          let: { departmentId: "$_id" },
          pipeline: [
            {
              $match: {
                isActive: true,
                $expr: { $eq: ["$_id", "$$departmentId"] },
              },
            },
            { $project: { _id: 1, name: 1 } },
          ],
          as: "department",
        },
      },
      { $unwind: "$department" },
      { $sort: { "department.name": 1 } },
      {
        $project: {
          _id: 0,
          departmentId: "$_id",
          departmentName: "$department.name",
          totalIssues: 1,
          resolvedIssues: 1,
          pendingIssues: 1,
          inProgressIssues: 1,
          rejectedIssues: 1,
          averageResolutionTime: 1,
        },
      },
    ]);
    return res.status(200).json({
      success: true,
      data: departments.map((department) => ({
        ...department,
        ...addResolutionRate(department),
      })),
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ success: false, message: error.message });
    }
    console.error("Official Department Reports Error:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch department reports." });
  }
};

const getOfficialDashboardStats = async (req, res) => {
  try {
    const localBodyIds = await getMlaLocalBodyIds(req.user._id);
    const now = new Date();
    const [stats = {}] = await Issue.aggregate([
      { $match: withLocalBodyScope(localBodyIds) },
      {
        $lookup: {
          from: IssueAssignment.collection.name,
          let: { issueId: "$_id" },
          pipeline: [
            {
              $match: {
                status: { $in: ["assigned", "accepted", "in_progress"] },
                $expr: { $eq: ["$issueId", "$$issueId"] },
              },
            },
            { $project: { _id: 1 } },
          ],
          as: "activeAssignments",
        },
      },
      {
        $group: {
          _id: null,
          totalIssues: { $sum: 1 },
          pending: {
            $sum: {
              $cond: [
                { $in: ["$status", ["submitted", "under_review", "under_inspection", "awaiting_resources", "reopened"]] },
                1,
                0,
              ],
            },
          },
          assigned: { $sum: { $cond: [{ $gt: [{ $size: "$activeAssignments" }, 0] }, 1, 0] } },
          submitted: { $sum: { $cond: [{ $eq: ["$status", "submitted"] }, 1, 0] } },
          underReview: { $sum: { $cond: [{ $eq: ["$status", "under_review"] }, 1, 0] } },
          underInspection: { $sum: { $cond: [{ $eq: ["$status", "under_inspection"] }, 1, 0] } },
          inProgress: { $sum: { $cond: [{ $eq: ["$status", "in_progress"] }, 1, 0] } },
          awaitingResources: { $sum: { $cond: [{ $eq: ["$status", "awaiting_resources"] }, 1, 0] } },
          resolved: { $sum: { $cond: [{ $eq: ["$status", "resolved"] }, 1, 0] } },
          rejected: { $sum: { $cond: [{ $eq: ["$status", "rejected"] }, 1, 0] } },
          expired: { $sum: { $cond: [{ $eq: ["$status", "expired"] }, 1, 0] } },
          overdue: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ["$dueDate", null] },
                    { $lt: ["$dueDate", now] },
                    { $not: [{ $in: ["$status", ["resolved", "rejected", "expired"]] }] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      data: {
        totalIssues: stats.totalIssues || 0,
        pending: stats.pending || 0,
        assigned: stats.assigned || 0,
        submitted: stats.submitted || 0,
        underReview: stats.underReview || 0,
        underInspection: stats.underInspection || 0,
        inProgress: stats.inProgress || 0,
        awaitingResources: stats.awaitingResources || 0,
        resolved: stats.resolved || 0,
        rejected: stats.rejected || 0,
        expired: stats.expired || 0,
        overdue: stats.overdue || 0,
      },
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ success: false, message: error.message });
    }
    console.error("Official Dashboard Stats Error:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch dashboard statistics." });
  }
};

const getOfficialIssues = async (req, res) => {
  try {
    const page = parsePositiveInteger(req.query.page, 1);
    const limit = parsePositiveInteger(req.query.limit, PAGE_SIZE_DEFAULT, PAGE_SIZE_MAX);
    const localBodyIds = await getMlaLocalBodyIds(req.user._id);
    const filter = withLocalBodyScope(localBodyIds);

    if (req.query.status !== undefined) {
      if (!ISSUE_STATUSES.includes(req.query.status)) {
        throw createHttpError(400, "Invalid complaint status filter.");
      }
      filter.status = req.query.status;
    }

    for (const [parameter, field] of [["categoryId", "categoryId"], ["localBodyId", "localBodyId"], ["areaId", "areaId"]]) {
      const value = req.query[parameter];
      if (value === undefined) continue;
      if (!isObjectId(value)) throw createHttpError(400, `Invalid ${parameter}.`);
      if (parameter === "localBodyId") {
        const matchingId = localBodyIds.find(
          (id) => String(id).toLowerCase() === value.toLowerCase()
        );
        if (!matchingId) {
          return res.status(200).json({
            success: true,
            data: { issues: [], pagination: { total: 0, page, limit, totalPages: 0 } },
          });
        }
        filter.localBodyId = { $in: [matchingId] };
      } else {
        filter[field] = value;
      }
    }

    if (req.query.search !== undefined) {
      if (typeof req.query.search !== "string" || req.query.search.trim().length > 100) {
        throw createHttpError(400, "Search must be a string of at most 100 characters.");
      }
      const search = escapeRegex(req.query.search.trim());
      if (search) {
        filter.$or = ["issueNumber", "title", "description", "address"].map((field) => ({
          [field]: { $regex: search, $options: "i" },
        }));
      }
    }

    const [issues, total, categoryIds, areaIds] = await Promise.all([
      Issue.find(filter)
        .select("issueNumber title description status categoryId localBodyId areaId address images submittedAt dueDate resolvedAt resolutionNote resolutionEvidence rejectionReason rejectedAt expiredAt")
        .populate("categoryId", "name")
        .populate("localBodyId", "name type district")
        .populate("areaId", "name wardNumber")
        .populate("reportedBy", "name email phone")
        .sort({ submittedAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Issue.countDocuments(filter),
      Issue.distinct("categoryId", withLocalBodyScope(localBodyIds)),
      Issue.distinct("areaId", withLocalBodyScope(localBodyIds)),
    ]);

    const [localBodies, categories, areas] = await Promise.all([
      LocalBody.find({ _id: { $in: localBodyIds }, isActive: true })
        .select("_id name type").sort({ name: 1 }).lean(),
      Category.find({ _id: { $in: categoryIds }, isActive: true })
        .select("_id name").sort({ name: 1 }).lean(),
      Area.find({ _id: { $in: areaIds }, isActive: true })
        .select("_id name wardNumber").sort({ wardNumber: 1, name: 1 }).lean(),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        issues,
        localBodies,
        categories,
        areas,
        pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
      },
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ success: false, message: error.message });
    }
    console.error("Get Official Issues Error:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch complaints." });
  }
};

module.exports = {
  getOfficialDashboardStats,
  getOfficialIssues,
  getOfficialReportSummary,
  getOfficialDepartmentReports,
};
