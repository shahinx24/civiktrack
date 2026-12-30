const mongoose = require("mongoose");
const Department = require("../models/Department");
const Category = require("../models/Category");
const Issue = require("../models/Issue");
const Responsibility = require("../models/Responsibility");
const OfficialRequest = require("../models/OfficialRequest");
const { migrateRoadDepartment } = require("./migrateRoadDepartment");

const departmentData = [
  {
    name: "Electrical Department",
    code: "ELECTRICAL",
    description: "Responsible for public electrical infrastructure.",
    categories: [{ name: "Street Light Issue", resolutionTime: 14 }],
  },
  {
    name: "Water Department",
    code: "WATER",
    description: "Responsible for water supply and infrastructure.",
    categories: [
      { name: "Water Leakage", resolutionTime: 3 },
      { name: "Water Supply", resolutionTime: 2 },
    ],
  },
  {
    name: "Waste Management Department",
    code: "WASTE",
    description: "Responsible for waste collection and disposal.",
    categories: [
      { name: "Garbage", resolutionTime: 3 },
      { name: "Waste Collection", resolutionTime: 7 },
    ],
  },
  {
    name: "Local Self Government Department",
    code: "LSGD",
    description: "Responsible for local government services and public facilities.",
    categories: [
      {
        name: "Waterlogging / Flooding",
        resolutionTime: 3,
        icon: "cloud-rain",
        description: "Report water accumulation on roads or in public areas.",
      },
      {
        name: "Drainage Blockage",
        resolutionTime: 3,
        icon: "waves",
        description: "Report blocked or damaged public drainage infrastructure.",
      },
      {
        name: "Illegal Waste Dumping",
        resolutionTime: 7,
        icon: "trash",
        description: "Report waste dumped in public places or unauthorized locations.",
      },
      {
        name: "Public Toilet Maintenance",
        resolutionTime: 7,
        icon: "bath",
        description: "Report public toilet cleanliness, damage, or maintenance issues.",
      },
      {
        name: "Stray Dog Issue",
        resolutionTime: 7,
        icon: "dog",
        description: "Report stray dog concerns or problems in public areas.",
      },
      {
        name: "Public Park Maintenance",
        resolutionTime: 14,
        icon: "trees",
        description: "Report damaged facilities or maintenance problems in public parks.",
      },
      {
        name: "Public Well Issue",
        resolutionTime: 7,
        icon: "waves",
        description: "Report public well damage, contamination concerns, or maintenance problems.",
      },
      {
        name: "Fallen Tree / Branch",
        resolutionTime: 3,
        icon: "tree",
        description: "Report fallen trees or branches blocking roads or public spaces.",
      },
    ],
  },
  {
    name: "Haritha Karma Sena",
    code: "HKS",
    description: "Responsible for community waste collection services.",
    categories: [
      {
        name: "Waste Collection Issue",
        resolutionTime: 7,
        icon: "trash-2",
        description: "Report missed waste collection or overflowing collection points.",
      },
    ],
  },
  {
    name: "PWD",
    code: "PWD",
    description: "Responsible for public works and road infrastructure.",
    categories: [
      {
        name: "Road Damage",
        resolutionTime: 10,
        sharedDepartmentCodes: ["LSGD"],
      },
      {
        name: "Broken Footpath",
        resolutionTime: 7,
        icon: "footprints",
        description: "Report damaged or unsafe pedestrian footpaths.",
      },
      {
        name: "Damaged Road Sign",
        resolutionTime: 7,
        icon: "signpost",
        description: "Report missing, broken, or unclear road signs.",
      },
    ],
  },
  {
    name: "Kerala Water Authority",
    code: "KWA",
    description: "Responsible for water supply and sewerage services.",
    categories: [
      {
        name: "Sewerage Problem",
        resolutionTime: 3,
        icon: "pipe",
        description: "Report sewerage leaks, overflow, or related sanitation problems.",
      },
      {
        name: "Water Supply Issue",
        resolutionTime: 2,
        icon: "droplet",
        description: "Report interruptions or problems with public water supply.",
      },
    ],
  },
];

class SeedConflictError extends Error {
  constructor(conflicts) {
    super("Existing departments or categories conflict with the seed data.");
    this.conflicts = conflicts;
  }
}

const deactivateMisclassifiedRoadDamageDepartment = async (session) => {
  const department = await findByName(Department, "Road Damage", session);
  if (!department || !department.isActive) return false;

  const categoryCount = await Category.countDocuments({ departmentId: department._id }).session(session);
  const issueCount = await Issue.countDocuments({ departmentId: department._id }).session(session);
  const responsibilityCount = await Responsibility.countDocuments({ departmentId: department._id }).session(session);
  const requestCount = await OfficialRequest.countDocuments({ departmentId: department._id }).session(session);
  const references = { categoryCount, issueCount, responsibilityCount, requestCount };
  if (Object.values(references).some((count) => count > 0)) {
    throw new SeedConflictError([{
      department: department.name,
      reason: "Road Damage is an issue category, but this department record still has references. Reassign those references before deactivating it.",
      references,
    }]);
  }

  department.isActive = false;
  await department.save({ session });
  return true;
};

const findByName = (model, name, session) =>
  model
    .findOne({
      name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
    })
    .session(session);

const seedDepartmentsAndCategories = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is required.");
  }

  const mongoUri = process.env.MONGO_URI;
  const hostname = new URL(mongoUri).hostname.toLowerCase();
  const isLocalMongo = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(
    hostname
  );
  const connection = await mongoose.connect(mongoUri, {
    ...(isLocalMongo ? { replicaSet: "rs0" } : {}),
    serverSelectionTimeoutMS: 10000,
  });
  if (
    isLocalMongo &&
    (connection.connection.client.topology.description.type !==
      "ReplicaSetWithPrimary" ||
      connection.connection.client.topology.description.setName !== "rs0")
  ) {
    await mongoose.disconnect();
    throw new Error("Local MongoDB must be initialized as replica set rs0.");
  }

  let session;
  try {
    await Department.init();
    await Category.init();
    const roadDepartmentMigration = await migrateRoadDepartment();
    session = await mongoose.startSession();

    let summary;
    await session.withTransaction(async () => {
      let departmentsCreated = 0;
      let departmentsRetained = 0;
      let categoriesCreated = 0;
      let categoriesRetained = 0;
      const conflicts = [];

      const roadDamageDepartmentDeactivated =
        await deactivateMisclassifiedRoadDamageDepartment(session);

      const departmentsByCode = new Map();
      for (const data of departmentData) {
        let department = await findByName(Department, data.name, session);
        if (department) {
          departmentsRetained += 1;
        } else {
          const codeOwner = await Department.findOne({
            code: data.code,
          }).session(session);
          if (codeOwner) {
            conflicts.push({
              department: data.name,
              existingName: codeOwner.name,
              reason: `Code ${data.code} is already used by another department.`,
            });
            continue;
          }

          [department] = await Department.create(
            [
              {
                name: data.name,
                code: data.code,
                description: data.description,
              },
            ],
            { session }
          );
          departmentsCreated += 1;
        }

        departmentsByCode.set(data.code, department);
      }

      if (!conflicts.length) for (const data of departmentData) {
        const department = departmentsByCode.get(data.code);
        for (const categoryData of data.categories) {
          const sharedDepartmentIds = (categoryData.sharedDepartmentCodes || [])
            .map((code) => departmentsByCode.get(code)?._id)
            .filter(Boolean);
          const category = await findByName(
            Category,
            categoryData.name,
            session
          );
          if (category) {
            if (String(category.departmentId) !== String(department._id)) {
              const existingDepartment = await Department.findById(category.departmentId)
                .session(session)
                .select("name");
              if (existingDepartment?.name !== "PWD") {
                conflicts.push({
                  category: categoryData.name,
                  existingDepartmentId: String(category.departmentId),
                  expectedDepartmentId: String(department._id),
                  reason: "Category is already linked to a different department.",
                });
                continue;
              }
              const retainedSharedIds = [...new Set([
                ...(category.sharedDepartmentIds || []).map(String),
                String(department._id),
                ...sharedDepartmentIds.map(String),
              ])].filter((id) => id !== String(category.departmentId));
              category.sharedDepartmentIds = retainedSharedIds;
              await category.save({ session });
            } else {
              const nextSharedIds = [...new Set([
                ...(category.sharedDepartmentIds || []).map(String),
                ...sharedDepartmentIds.map(String),
              ])].filter((id) => id !== String(department._id));
              if (nextSharedIds.length) {
                category.sharedDepartmentIds = nextSharedIds;
                await category.save({ session });
              }
              categoriesRetained += 1;
            }
            continue;
          }

          const { sharedDepartmentCodes, ...categoryFields } = categoryData;
          await Category.create(
            [
              {
                ...categoryFields,
                departmentId: department._id,
                sharedDepartmentIds,
                resolutionTimeUnit: "days",
              },
            ],
            { session }
          );
          categoriesCreated += 1;
        }
      }

      if (conflicts.length) throw new SeedConflictError(conflicts);
      summary = {
        departmentsCreated,
        departmentsRetained,
        categoriesCreated,
        categoriesRetained,
        roadDamageDepartmentDeactivated,
        roadDepartmentMigration,
      };
    });

    console.log(JSON.stringify({ success: true, ...summary }, null, 2));
  } finally {
    if (session) await session.endSession();
    await mongoose.disconnect();
  }
};

if (require.main === module) {
  require("dotenv").config();
  seedDepartmentsAndCategories().catch((error) => {
    const result =
      error instanceof SeedConflictError
        ? { success: false, conflicts: error.conflicts }
        : {
            success: false,
            errorName: error.name,
            errorCode: error.code || null,
            message:
              error instanceof Error ? error.message : "Seed failed.",
          };
    console.error(JSON.stringify(result, null, 2));
    process.exitCode = 1;
  });
}

module.exports = {
  departmentData,
  deactivateMisclassifiedRoadDamageDepartment,
  seedDepartmentsAndCategories,
};
