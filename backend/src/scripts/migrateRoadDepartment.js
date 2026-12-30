const mongoose = require("mongoose");
const Department = require("../models/Department");
const Category = require("../models/Category");
const Issue = require("../models/Issue");
const Responsibility = require("../models/Responsibility");
const OfficialRequest = require("../models/OfficialRequest");
const AuditLog = require("../models/AuditLog");

const PWD_ID = new mongoose.Types.ObjectId("507f1f77bcf86cd799439011");
const DUPLICATE_ID = new mongoose.Types.ObjectId("507f1f77bcf86cd799439012");

const countReferences = async (duplicateId, session) => {
  const options = session ? { session } : {};
  const [issues, responsibilities, requests, categoryDefaults, categoryShared, auditLogs] =
    await Promise.all([
      Issue.countDocuments({ departmentId: duplicateId }, options),
      Responsibility.countDocuments({ departmentId: duplicateId }, options),
      OfficialRequest.countDocuments({ departmentId: duplicateId }, options),
      Category.countDocuments({ departmentId: duplicateId }, options),
      Category.countDocuments({ sharedDepartmentIds: duplicateId }, options),
      AuditLog.countDocuments({ targetModel: "Department", targetId: duplicateId }, options),
    ]);
  return { issues, responsibilities, requests, categoryDefaults, categoryShared, auditLogs };
};

const migrateRoadDepartment = async () => {
  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      let canonical = await Department.findById(PWD_ID).session(session);
      if (canonical && canonical.name.toLowerCase() !== "pwd") {
        throw new Error(`Department ${PWD_ID} is not PWD; no changes were made.`);
      }
      if (!canonical) {
        const pwdRecords = await Department.find({ name: /^PWD$/i }).session(session);
        if (pwdRecords.length !== 1) {
          throw new Error(`Expected exactly one existing PWD department, found ${pwdRecords.length}; no changes were made.`);
        }
        [canonical] = pwdRecords;
      }

      const duplicate = await Department.findOne({
        $or: [
          { _id: DUPLICATE_ID },
          { name: /^Road Department$/i },
          { code: /^ROAD$/i },
        ],
      }).session(session);
      if (!duplicate) {
        const cleanup = await Category.updateMany(
          { departmentId: canonical._id, sharedDepartmentIds: canonical._id },
          { $pull: { sharedDepartmentIds: canonical._id } },
          { session }
        );
        result = {
          duplicateFound: false,
          migrated: {},
          removed: false,
          duplicateCanonicalAuthoritiesRemoved: cleanup.modifiedCount,
        };
        return;
      }
      if (String(duplicate._id) === String(canonical._id)) {
        throw new Error("Road Department resolved to the canonical PWD record; refusing to remove it.");
      }

      const duplicateId = duplicate._id;
      const before = await countReferences(duplicateId, session);
      await Issue.updateMany({ departmentId: duplicateId }, { $set: { departmentId: canonical._id } }, { session });
      await Responsibility.updateMany({ departmentId: duplicateId }, { $set: { departmentId: canonical._id } }, { session });
      await OfficialRequest.updateMany({ departmentId: duplicateId }, { $set: { departmentId: canonical._id } }, { session });
      await Category.updateMany({ departmentId: duplicateId }, { $set: { departmentId: canonical._id } }, { session });

      const sharedCategories = await Category.find({ sharedDepartmentIds: duplicateId }).session(session);
      for (const category of sharedCategories) {
        const isDefaultPwd = String(category.departmentId) === String(canonical._id);
        const remaining = (category.sharedDepartmentIds || [])
          .map(String)
          .filter((id) => id !== String(duplicateId) && id !== String(canonical._id));
        category.sharedDepartmentIds = isDefaultPwd
          ? remaining
          : [...remaining, String(canonical._id)];
        await category.save({ session });
      }
      const canonicalSharedCleanup = await Category.updateMany(
        { departmentId: canonical._id, sharedDepartmentIds: canonical._id },
        { $pull: { sharedDepartmentIds: canonical._id } },
        { session }
      );
      await AuditLog.updateMany(
        { targetModel: "Department", targetId: duplicateId },
        { $set: { targetId: canonical._id } },
        { session }
      );

      const remainingReferences = await countReferences(duplicateId, session);
      if (Object.values(remainingReferences).some((count) => count !== 0)) {
        throw new Error(`References remain after migration: ${JSON.stringify(remainingReferences)}`);
      }
      const deletion = await Department.deleteOne({ _id: duplicateId }).session(session);
      if (deletion.deletedCount !== 1) throw new Error("Duplicate department was not removed.");
      result = {
        duplicateFound: true,
        migrated: before,
        removed: true,
        canonicalDepartmentId: String(canonical._id),
        duplicateCanonicalAuthoritiesRemoved: canonicalSharedCleanup.modifiedCount,
      };
    });
    return result;
  } finally {
    await session.endSession();
  }
};

if (require.main === module) {
  require("dotenv").config();
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required.");
  mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 })
    .then(migrateRoadDepartment)
    .then((result) => console.log(JSON.stringify({ success: true, ...result }, null, 2)))
    .catch((error) => {
      console.error(JSON.stringify({ success: false, message: error.message }, null, 2));
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = { migrateRoadDepartment, countReferences, PWD_ID, DUPLICATE_ID };
