const mongoose = require("mongoose");
const Category = require("../models/Category");
const Department = require("../models/Department");
const Issue = require("../models/Issue");
const Responsibility = require("../models/Responsibility");
const OfficialRequest = require("../models/OfficialRequest");

const consolidations = [
  { source: "Pothole", target: "Road Damage" },
  { source: "Road Damage / Potholes", target: "Road Damage", sharedAuthorities: ["PWD", "Local Self Government Department"] },
  { source: "Streetlight", target: "Street Light Issue", moveTargetTo: "ELECTRICAL" },
];

const findByExactName = (model, name, session) =>
  model.findOne({ name }).session(session);

async function consolidateComplaintCategories({ apply = false } = {}) {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required.");
  const uri = new URL(process.env.MONGO_URI);
  const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(uri.hostname.toLowerCase());
  const connection = await mongoose.connect(process.env.MONGO_URI, {
    ...(local ? { replicaSet: "rs0" } : {}),
    serverSelectionTimeoutMS: 10000,
  });
  let session;
  try {
    if (local && connection.connection.client.topology.description.type !== "ReplicaSetWithPrimary") {
      throw new Error("Local MongoDB must be initialized as replica set rs0.");
    }
    session = await mongoose.startSession();
    const report = [];
    const execute = async () => {
      for (const item of consolidations) {
        const source = await findByExactName(Category, item.source, session);
        const target = await findByExactName(Category, item.target, session);
        if (!source || !target) {
          report.push({ source: item.source, target: item.target, skipped: "source or target category not found" });
          continue;
        }
        if (String(source._id) === String(target._id)) throw new Error(`Invalid self-consolidation: ${item.source}`);

        const issueCount = await Issue.countDocuments({ categoryId: source._id }).session(session);
        const responsibilityCount = await Responsibility.countDocuments({ categoryIds: source._id }).session(session);
        const requestCount = await OfficialRequest.countDocuments({ requestedCategoryIds: source._id }).session(session);
        const detail = { source: item.source, target: item.target, issueCount, responsibilityCount, requestCount };

        let additionalDepartmentIds = [];
        for (const code of item.sharedAuthorities || []) {
          const department = await Department.findOne({ code, isActive: true }).session(session).select("_id") ||
            await Department.findOne({ name: code, isActive: true }).session(session).select("_id");
          if (!department) throw new Error(`Active department ${code} is required for ${item.target}.`);
          additionalDepartmentIds.push(department._id);
        }
        if (item.moveTargetTo) {
          const department = await Department.findOne({ code: item.moveTargetTo, isActive: true }).session(session).select("_id") ||
            await Department.findOne({ name: item.moveTargetTo, isActive: true }).session(session).select("_id");
          if (!department) throw new Error(`Active department ${item.moveTargetTo} is required.`);
          target.departmentId = department._id;
        }
        if (additionalDepartmentIds.length) {
          target.sharedDepartmentIds = [...new Set([
            ...(target.sharedDepartmentIds || []).map(String),
            ...additionalDepartmentIds.map(String),
          ])]
            .filter((id) => id !== String(target.departmentId))
            .map((id) => new mongoose.Types.ObjectId(id));
        }

        if (apply) {
          await target.save({ session });
          await Issue.updateMany({ categoryId: source._id }, { $set: { categoryId: target._id } }, { session });
          await Responsibility.updateMany({ categoryIds: source._id }, { $addToSet: { categoryIds: target._id } }, { session });
          await Responsibility.updateMany({ categoryIds: source._id }, { $pull: { categoryIds: source._id } }, { session });
          await OfficialRequest.updateMany({ requestedCategoryIds: source._id }, { $addToSet: { requestedCategoryIds: target._id } }, { session });
          await OfficialRequest.updateMany({ requestedCategoryIds: source._id }, { $pull: { requestedCategoryIds: source._id } }, { session });
          source.isActive = false;
          await source.save({ session });
        }
        report.push({ ...detail, applied: apply });
      }
    };
    if (apply) await session.withTransaction(execute);
    else await execute();
    return report;
  } finally {
    if (session) await session.endSession();
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  require("dotenv").config();
  const apply = process.argv.includes("--apply");
  consolidateComplaintCategories({ apply })
    .then((report) => console.log(JSON.stringify({ mode: apply ? "applied" : "dry-run", report }, null, 2)))
    .catch((error) => {
      console.error(JSON.stringify({ success: false, message: error.message, code: error.code || null }, null, 2));
      process.exitCode = 1;
    });
}

module.exports = { consolidations, consolidateComplaintCategories };
