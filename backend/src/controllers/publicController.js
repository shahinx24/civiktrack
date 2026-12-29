const Issue = require("../models/Issue");

const STATUSES = ["submitted", "under_review", "under_inspection", "in_progress", "awaiting_resources", "resolved", "rejected", "expired", "reopened"];
const positiveInt = (value, fallback, max) => {
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(String(value)) || Number(value) < 1) return null;
  return Math.min(Number(value), max);
};

const getPublicIssues = async (req, res) => {
  const page = positiveInt(req.query.page, 1, 1000000);
  const limit = positiveInt(req.query.limit, 10, 50);
  if (!page || !limit) return res.status(400).json({ success: false, message: "Pagination values must be positive integers." });
  const { status, categoryId, localBodyId, areaId } = req.query;
  if (status && !STATUSES.includes(status)) return res.status(400).json({ success: false, message: "Invalid issue status filter." });
  const filter = { ...(status ? { status } : {}), ...(categoryId ? { categoryId } : {}), ...(localBodyId ? { localBodyId } : {}), ...(areaId ? { areaId } : {}) };
  try {
    const [data, total] = await Promise.all([
      Issue.find(filter).select("issueNumber title description categoryId localBodyId areaId address images status submittedAt").populate("categoryId", "name icon").populate("localBodyId", "name type district").populate("areaId", "name wardNumber").sort({ submittedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Issue.countDocuments(filter),
    ]);
    return res.json({ success: true, count: data.length, total, currentPage: page, totalPages: Math.max(1, Math.ceil(total / limit)), data });
  } catch (error) {
    console.error("Get Public Issues Error:", error);
    return res.status(500).json({ success: false, message: "Failed to load public issues." });
  }
};

const getPublicStats = async (_req, res) => {
  try {
    const results = await Issue.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]);
    const statusCounts = Object.fromEntries(STATUSES.map((status) => [status, 0]));
    results.forEach(({ _id, count }) => { statusCounts[_id] = count; });
    const total = Object.values(statusCounts).reduce((sum, count) => sum + count, 0);
    return res.json({ success: true, data: { total, resolved: statusCounts.resolved, pending: statusCounts.submitted + statusCounts.under_review, inProgress: statusCounts.under_inspection + statusCounts.in_progress + statusCounts.awaiting_resources, statusCounts } });
  } catch (error) {
    console.error("Get Public Stats Error:", error);
    return res.status(500).json({ success: false, message: "Failed to load public statistics." });
  }
};

module.exports = { getPublicIssues, getPublicStats };
