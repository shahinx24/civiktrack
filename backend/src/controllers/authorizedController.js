const mongoose = require("mongoose");
const AuditLog = require("../models/AuditLog");
const Issue = require("../models/Issue");
const IssueAssignment = require("../models/IssueAssignment");
const IssueUpdate = require("../models/IssueUpdate");
const Notification = require("../models/Notification");
const Responsibility = require("../models/Responsibility");

const ACTIVE_ASSIGNMENT_STATUSES = ["assigned", "accepted", "in_progress"];
const ISSUE_STATUSES = Issue.schema.path("status").enumValues;
const TRANSITIONS = {
  submitted: ["under_review", "rejected"],
  reopened: ["under_review", "rejected"],
  under_review: ["under_inspection", "rejected"],
  under_inspection: ["in_progress", "rejected"],
  in_progress: ["awaiting_resources", "resolved", "rejected"],
  awaiting_resources: ["in_progress", "resolved", "rejected"],
};

const httpError = (status, message) => Object.assign(new Error(message), { status });
const fail = (error, res, label) => {
  if (error.status) return res.status(error.status).json({ success: false, message: error.message });
  console.error(`${label} Error:`, error);
  return res.status(500).json({ success: false, message: `${label} failed.` });
};
const validId = (value) => typeof value === "string" && /^[a-f\d]{24}$/i.test(value);
const positiveInt = (value, fallback, max) => {
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(String(value)) || Number(value) < 1) {
    throw httpError(400, "Pagination values must be positive integers.");
  }
  return Math.min(Number(value), max);
};
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const populatedIssue = (query) => query
  .select("-coordinates -latitude -longitude")
  .populate("categoryId", "name icon")
  .populate("departmentId", "name")
  .populate("localBodyId", "name type")
  .populate("areaId", "name wardNumber")
  .populate("reportedBy", "name");

const getResponsibilities = async (req, res) => {
  try {
    const status = req.query.status;
    if (status && !Responsibility.schema.path("status").enumValues.includes(status)) {
      throw httpError(400, "Invalid responsibility status filter.");
    }
    const page = positiveInt(req.query.page, 1, 1000000);
    const limit = positiveInt(req.query.limit, 20, 100);
    const filter = {
      responsibleUserId: req.user._id,
      ...(status ? { status } : {}),
    };
    const [data, total] = await Promise.all([
      Responsibility.find(filter)
        .populate("departmentId", "name")
        .populate("localBodyId", "name type district")
        .populate("constituencyId", "name district")
        .populate("areaIds", "name wardNumber")
        .populate("categoryIds", "name")
        .sort({ status: 1, createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Responsibility.countDocuments(filter),
    ]);
    return res.status(200).json({
      success: true,
      data,
      pagination: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    return fail(error, res, "Get Responsibilities");
  }
};

const getAuthorizedDashboardStats = async (req, res) => {
  try {
    const [issueIds, activeResponsibilities] = await Promise.all([
      IssueAssignment.distinct("issueId", { assignedTo: req.user._id }),
      Responsibility.countDocuments({ responsibleUserId: req.user._id, status: "active" }),
    ]);
    const counts = await Issue.aggregate([
      { $match: { _id: { $in: issueIds } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);
    const statusCounts = Object.fromEntries(counts.map(({ _id, count }) => [_id, count]));
    const pending = ["submitted", "under_review", "under_inspection", "awaiting_resources", "reopened"]
      .reduce((total, status) => total + (statusCounts[status] || 0), 0);
    return res.status(200).json({
      success: true,
      data: {
        total: Object.values(statusCounts).reduce((total, count) => total + count, 0),
        pending,
        inProgress: statusCounts.in_progress || 0,
        resolved: statusCounts.resolved || 0,
        rejected: statusCounts.rejected || 0,
        expired: statusCounts.expired || 0,
        activeResponsibilities,
      },
    });
  } catch (error) {
    return fail(error, res, "Get Authorized Dashboard Stats");
  }
};

const getAuthorizedIssues = async (req, res) => {
  try {
    const { status, categoryId, areaId, search } = req.query;
    if (status && !ISSUE_STATUSES.includes(status)) throw httpError(400, "Invalid issue status filter.");
    for (const [value, label] of [[categoryId, "category"], [areaId, "area"]]) {
      if (value && !validId(value)) throw httpError(400, `Invalid ${label} ID filter.`);
    }
    if (search !== undefined && (typeof search !== "string" || search.trim().length > 100)) {
      throw httpError(400, "Search must be 100 characters or fewer.");
    }
    const page = positiveInt(req.query.page, 1, 1000000);
    const limit = positiveInt(req.query.limit, 20, 100);
    const issueIds = await IssueAssignment.distinct("issueId", {
      assignedTo: req.user._id,
      status: { $in: ACTIVE_ASSIGNMENT_STATUSES },
    });
    const filter = {
      _id: { $in: issueIds },
      ...(status ? { status } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(areaId ? { areaId } : {}),
      ...(search?.trim()
        ? { $or: [
            { issueNumber: new RegExp(escapeRegex(search.trim()), "i") },
            { title: new RegExp(escapeRegex(search.trim()), "i") },
          ] }
        : {}),
    };
    const [issues, total] = await Promise.all([
      populatedIssue(Issue.find(filter))
        .sort({ submittedAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Issue.countDocuments(filter),
    ]);
    return res.status(200).json({
      success: true,
      data: issues,
      pagination: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    return fail(error, res, "Get Assigned Issues");
  }
};

const getAuthorizedUpdates = async (req, res) => {
  try {
    const page = positiveInt(req.query.page, 1, 1000000);
    const limit = positiveInt(req.query.limit, 20, 100);
    const filter = {
      updatedBy: req.user._id,
      updatedByModel: "User",
    };
    const [grouped] = await IssueUpdate.aggregate([
      { $match: filter },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $group: {
          _id: "$issueId",
          latestActionAt: { $first: "$createdAt" },
        },
      },
      { $sort: { latestActionAt: -1, _id: -1 } },
      {
        $facet: {
          metadata: [{ $count: "total" }],
          issues: [{ $skip: (page - 1) * limit }, { $limit: limit }],
        },
      },
    ]);
    const issueIds = grouped?.issues?.map(({ _id }) => _id) || [];
    const total = grouped?.metadata?.[0]?.total || 0;
    const [issues, updates] = issueIds.length
      ? await Promise.all([
          Issue.find({ _id: { $in: issueIds } })
            .select("issueNumber title description status categoryId departmentId localBodyId areaId address submittedAt dueDate resolvedAt resolutionNote rejectionReason")
            .populate("categoryId", "name")
            .populate("departmentId", "name")
            .populate("localBodyId", "name type")
            .populate("areaId", "name wardNumber")
            .lean(),
          IssueUpdate.find({ issueId: { $in: issueIds } })
            .select("issueId updatedBy updatedByModel updateType status description notes createdAt")
            .populate("updatedBy", "name role officialDetails.designation")
            .sort({ createdAt: 1, _id: 1 })
            .lean(),
        ])
      : [[], []];
    const issuesById = new Map(issues.map((issue) => [String(issue._id), issue]));
    const updatesByIssue = new Map();
    for (const update of updates) {
      const key = String(update.issueId);
      if (!updatesByIssue.has(key)) updatesByIssue.set(key, []);
      updatesByIssue.get(key).push(update);
    }
    const data = issueIds
      .map((id) => issuesById.get(String(id)))
      .filter(Boolean)
      .map((issue) => ({
        ...issue,
        timeline: updatesByIssue.get(String(issue._id)) || [],
      }));
    return res.status(200).json({
      success: true,
      data,
      pagination: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    return fail(error, res, "Get Authorized Updates");
  }
};

const updateAssignedIssueStatus = async (req, res) => {
  let session;
  try {
    if (!validId(req.params.id)) throw httpError(400, "A valid issue ID is required.");
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) throw httpError(400, "A JSON object is required.");
    const allowed = ["status", "description", "notes", "rejectionReason", "resolutionNote", "resolutionEvidence"];
    const unsupported = Object.keys(body).find((key) => !allowed.includes(key));
    if (unsupported) throw httpError(400, `Unsupported status update field: ${unsupported}.`);
    if (typeof body.status !== "string" || !ISSUE_STATUSES.includes(body.status)) throw httpError(400, "Invalid issue status.");

    session = await mongoose.startSession();
    let updatedIssue;
    await session.withTransaction(async () => {
      const assignment = await IssueAssignment.findOne({
        issueId: req.params.id,
        assignedTo: req.user._id,
        status: { $in: ACTIVE_ASSIGNMENT_STATUSES },
      }).session(session);
      if (!assignment) throw httpError(404, "Assigned complaint not found.");
      const issue = await Issue.findById(req.params.id).session(session);
      if (!issue) throw httpError(404, "Assigned complaint not found.");
      const previousStatus = issue.status;
      if (!(TRANSITIONS[issue.status] || []).includes(body.status)) {
        throw httpError(409, `Cannot change complaint status from ${issue.status} to ${body.status}.`);
      }

      const description = typeof body.description === "string" ? body.description.trim() : "";
      const notes = typeof body.notes === "string" ? body.notes.trim() : undefined;
      if (description.length > 2000 || notes?.length > 2000) throw httpError(400, "Update text cannot exceed 2000 characters.");
      if (body.status === "rejected") {
        const reason = typeof body.rejectionReason === "string" ? body.rejectionReason.trim() : "";
        if (!reason || reason.length > 500) throw httpError(400, "A rejection reason of 500 characters or fewer is required.");
        issue.rejectionReason = reason;
        issue.rejectedBy = req.user._id;
        issue.rejectedAt = new Date();
        assignment.rejectionReason = reason;
        assignment.status = "rejected";
        assignment.closedAt = new Date();
      }
      if (body.status === "resolved") {
        const resolutionNote = typeof body.resolutionNote === "string" ? body.resolutionNote.trim() : "";
        if (!resolutionNote || resolutionNote.length > 1000) throw httpError(400, "A resolution note of 1000 characters or fewer is required.");
        if (body.resolutionEvidence !== undefined && !Array.isArray(body.resolutionEvidence)) throw httpError(400, "Resolution evidence must be an array.");
        issue.resolutionNote = resolutionNote;
        if (body.resolutionEvidence) issue.resolutionEvidence = body.resolutionEvidence;
        issue.resolvedAt = new Date();
        assignment.status = "completed";
        assignment.acceptedAt ||= assignment.assignedAt;
        assignment.startedAt ||= new Date();
        assignment.completedAt = new Date();
        assignment.resolutionNote = resolutionNote;
      }
      if (body.status === "in_progress" && ["assigned", "accepted"].includes(assignment.status)) {
        assignment.status = "in_progress";
        assignment.acceptedAt ||= new Date();
        assignment.startedAt = new Date();
      }
      if (body.status === "under_review" && assignment.status === "assigned") {
        assignment.status = "accepted";
        assignment.acceptedAt = new Date();
      }
      if (["under_inspection", "awaiting_resources"].includes(body.status) && assignment.status === "assigned") {
        assignment.status = "accepted";
        assignment.acceptedAt = new Date();
      }

      issue.status = body.status;
      await issue.save({ session });
      await assignment.save({ session });
      const updateDescription = body.status === "rejected"
        ? `Rejection reason: ${issue.rejectionReason}`
        : description || `Complaint status changed to ${body.status.replaceAll("_", " ")}.`;
      await IssueUpdate.create([{
        issueId: issue._id,
        updatedBy: req.user._id,
        updatedByModel: "User",
        updateType: body.status === "resolved" ? "resolution" : body.status === "rejected" ? "rejection" : "status_change",
        status: body.status,
        description: updateDescription,
        ...(notes ? { notes } : {}),
        isPublic: true,
      }], { session, ordered: true });
      const notificationType = body.status === "resolved" ? "issue_resolved" : body.status === "rejected" ? "issue_rejected" : "issue_status_changed";
      await Notification.create([{
        recipientId: issue.reportedBy,
        recipientModel: "User",
        type: notificationType,
        title: body.status === "resolved" ? "Complaint resolved" : body.status === "rejected" ? "Complaint rejected" : "Complaint updated",
        message: `Complaint ${issue.issueNumber} status changed to ${body.status.replaceAll("_", " ")}.`,
        issueId: issue._id,
      }], { session, ordered: true });
      await AuditLog.create([{
        performedBy: req.user._id,
        performedByModel: "User",
        action: "issue_status_changed",
        targetId: issue._id,
        targetModel: "Issue",
        description: `Authorized personnel changed complaint ${issue.issueNumber} to ${body.status}.`,
        oldData: { status: previousStatus },
        newData: { status: body.status },
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      }], { session, ordered: true });
      updatedIssue = issue;
    });
    return res.status(200).json({ success: true, message: "Complaint status updated.", data: updatedIssue });
  } catch (error) {
    return fail(error, res, "Update Assigned Issue Status");
  } finally {
    if (session) await session.endSession();
  }
};

module.exports = { getResponsibilities, getAuthorizedDashboardStats, getAuthorizedIssues, getAuthorizedUpdates, updateAssignedIssueStatus };
