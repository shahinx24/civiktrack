const mongoose = require("mongoose");
const Area = require("../models/Area");
const AuditLog = require("../models/AuditLog");
const Category = require("../models/Category");
const Constituency = require("../models/Constituency");
const Department = require("../models/Department");
const LocalBody = require("../models/LocalBody");
const { syncLocalBodyWards } = require("../services/localBodyWardSync");

const RESOURCES = {
  constituencies: {
    model: Constituency,
    targetModel: "Constituency",
    fields: ["name", "district", "state", "constituencyCode", "isActive"],
    searchFields: ["name", "district", "constituencyCode"],
    populate: [],
    dependentModel: LocalBody,
    dependentField: "constituencyId",
    dependentLabel: "local bodies",
    additionalDependents: [
      { model: Area, field: "constituencyId", label: "areas" },
    ],
  },
  "local-bodies": {
    model: LocalBody,
    targetModel: "LocalBody",
    fields: [
      "name",
      "type",
      "code",
      "wardCount",
      "district",
      "state",
      "isActive",
    ],
    searchFields: ["name", "code", "district"],
    populate: [],
    dependentModel: Area,
    dependentField: "localBodyId",
    dependentLabel: "areas",
  },
  areas: {
    model: Area,
    targetModel: "Area",
    fields: [
      "name",
      "wardNumber",
      "localBodyId",
      "district",
      "state",
      "pincode",
      "isActive",
    ],
    searchFields: ["name", "district", "pincode"],
    populate: [
      {
        path: "localBodyId",
        select: "name type district state",
      },
    ],
  },
  departments: {
    model: Department,
    targetModel: "Department",
    fields: ["name", "code", "description", "isActive"],
    searchFields: ["name", "code"],
    populate: [],
    dependentModel: Category,
    dependentField: "departmentId",
    dependentLabel: "categories",
  },
  categories: {
    model: Category,
    targetModel: "Category",
    fields: [
      "name",
      "description",
      "icon",
      "departmentId",
      "sharedDepartmentIds",
      "resolutionTime",
      "resolutionTimeUnit",
      "isActive",
    ],
    searchFields: ["name", "description"],
    populate: [{ path: "departmentId", select: "name code" }],
  },
};

const ACTIONS = AuditLog.schema.path("action").enumValues;
const TARGET_MODELS = AuditLog.schema.path("targetModel").enumValues;

const createHttpError = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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

const validateId = (id) => {
  if (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id)) {
    throw createHttpError(400, "Invalid record ID.");
  }
};

const getResource = (resourceName) => {
  const resource = RESOURCES[resourceName];
  if (!resource) throw createHttpError(404, "Configuration resource not found.");
  return resource;
};

const parsePayload = (resource, body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw createHttpError(400, "A JSON object is required.");
  }
  const unknownFields = Object.keys(body).filter(
    (field) => !resource.fields.includes(field)
  );
  if (unknownFields.length) {
    throw createHttpError(
      400,
      `Unsupported configuration field: ${unknownFields[0]}.`
    );
  }
  if (Object.keys(body).length === 0) {
    throw createHttpError(400, "At least one configuration field is required.");
  }
  return body;
};

const populateResourceQuery = (query, resource) => {
  resource.populate.forEach((populate) => query.populate(populate));
  return query;
};

const validateActiveReferences = async (resourceName, record, session) => {
  if (
    resourceName === "departments" &&
    (String(record.name || "").trim().toLowerCase() === "road department" ||
      String(record.code || "").trim().toUpperCase() === "ROAD")
  ) {
    throw createHttpError(400, "Road responsibilities are handled by PWD.");
  }

  if (!record.isActive) return;

  if (resourceName === "areas") {
    const localBody = await LocalBody.findOne({
      _id: record.localBodyId,
      isActive: true,
    })
      .session(session)
      .select("district state wardCount");
    if (!localBody) {
      throw createHttpError(400, "Select an active local body.");
    }
    if (
      !Number.isInteger(record.wardNumber) ||
      record.wardNumber < 1 ||
      !Number.isSafeInteger(localBody.wardCount) ||
      localBody.wardCount < 1 ||
      record.wardNumber > localBody.wardCount
    ) {
      throw createHttpError(
        400,
        "Set a valid local body ward count and keep the ward number within that count."
      );
    }
    record.district = localBody.district;
    record.state = localBody.state;
  }

  if (resourceName === "categories") {
    const department = await Department.findOne({
      _id: record.departmentId,
      isActive: true,
    })
      .session(session)
      .select("_id");
    if (!department) {
      throw createHttpError(400, "Select an active department.");
    }
    const sharedDepartmentIds = (record.sharedDepartmentIds || []).map(String);
    if (new Set(sharedDepartmentIds).size !== sharedDepartmentIds.length) {
      throw createHttpError(400, "Shared departments cannot contain duplicates.");
    }
    if (sharedDepartmentIds.includes(String(record.departmentId))) {
      throw createHttpError(400, "The default department cannot also be a shared department.");
    }
    if (sharedDepartmentIds.length) {
      const sharedDepartments = await Department.find({
        _id: { $in: sharedDepartmentIds },
        isActive: true,
      })
        .session(session)
        .select("_id");
      if (sharedDepartments.length !== sharedDepartmentIds.length) {
        throw createHttpError(400, "Select active shared departments.");
      }
    }
  }
};

const preventOrphaningActiveChildren = async (resource, record, session) => {
  const dependents = [
    ...(resource.dependentModel
      ? [
          {
            model: resource.dependentModel,
            field: resource.dependentField,
            label: resource.dependentLabel,
          },
        ]
      : []),
    ...(resource.additionalDependents || []),
  ];
  if (
    dependents.length === 0 ||
    record.isActive ||
    !record.isModified("isActive")
  ) {
    return;
  }
  const activeDependents = await Promise.all(
    dependents.map(({ model, field }) =>
      model
        .exists({
          [field]: record._id,
          isActive: true,
        })
        .session(session)
    )
  );
  const activeDependencyIndex = activeDependents.findIndex(Boolean);
  if (activeDependencyIndex !== -1) {
    throw createHttpError(
      409,
      `Deactivate the ${dependents[activeDependencyIndex].label} before deactivating this record.`
    );
  }
};

const createAuditLog = async ({
  req,
  resource,
  record,
  action,
  description,
  oldData,
  newData,
  session,
}) => {
  await AuditLog.create(
    [
      {
        performedBy: req.user._id,
        performedByModel: "Admin",
        action,
        targetId: record._id,
        targetModel: resource.targetModel,
        description,
        oldData,
        newData,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      },
    ],
    { session }
  );
};

const sendMutationError = (error, res, label) => {
  if (error.status) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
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
        "This MongoDB deployment does not support transactions; no configuration changes were applied.",
    });
  }
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A configuration record with the same unique value already exists.",
    });
  }
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({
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

const getAdminMasterData = async (req, res, resourceName) => {
  try {
    const resource = getResource(resourceName);
    const { q, isActive, page: pageValue, limit: limitValue } = req.query;
    if (q !== undefined && (typeof q !== "string" || q.trim().length > 100)) {
      throw createHttpError(400, "Search text must be 100 characters or fewer.");
    }
    if (isActive !== undefined && !["true", "false"].includes(isActive)) {
      throw createHttpError(400, "isActive must be true or false.");
    }

    const page = parsePositiveInteger(pageValue, 1, Number.MAX_SAFE_INTEGER);
    const limit = parsePositiveInteger(limitValue, 25, 100);
    const search = typeof q === "string" ? q.trim() : "";
    let searchFilter = {};
    if (search && resourceName === "areas") {
      const regex = { $regex: escapeRegex(search), $options: "i" };
      const localBodyIds = await LocalBody.distinct("_id", { name: regex });
      const wardNumber = /^\d+$/.test(search) ? Number(search) : null;
      searchFilter = {
        $or: [
          { name: regex },
          { district: regex },
          { pincode: regex },
          { localBodyId: { $in: localBodyIds } },
          ...(Number.isSafeInteger(wardNumber) ? [{ wardNumber }] : []),
        ],
      };
    } else if (search) {
      searchFilter = {
        $or: resource.searchFields.map((field) => ({
          [field]: { $regex: escapeRegex(search), $options: "i" },
        })),
      };
    }
    const filter = {
      ...(isActive !== undefined ? { isActive: isActive === "true" } : {}),
      ...searchFilter,
    };

    let [data, total] = await Promise.all([
      populateResourceQuery(
        resource.model
          .find(filter)
          .sort(
            resourceName === "areas"
              ? { localBodyId: 1, wardNumber: 1, _id: 1 }
              : { name: 1, _id: 1 }
          ),
        resource
      )
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      resource.model.countDocuments(filter),
    ]);

    if (resourceName === "local-bodies" && data.length) {
      const wardCounts = await Area.aggregate([
        {
          $match: {
            localBodyId: { $in: data.map(({ _id }) => _id) },
          },
        },
        {
          $group: {
            _id: "$localBodyId",
            count: { $sum: 1 },
            activeCount: {
              $sum: { $cond: ["$isActive", 1, 0] },
            },
          },
        },
      ]);
      const countByLocalBody = new Map(
        wardCounts.map(({ _id, count, activeCount }) => [
          String(_id),
          { count, activeCount },
        ])
      );
      data = data.map((localBody) => ({
        ...localBody,
        actualWardCount:
          countByLocalBody.get(String(localBody._id))?.activeCount || 0,
        wardRecordCount:
          countByLocalBody.get(String(localBody._id))?.count || 0,
      }));
    }

    return res.status(200).json({
      success: true,
      count: data.length,
      total,
      currentPage: page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Get Admin Master Data Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch configuration records.",
    });
  }
};

const getAdminMasterDataById = async (req, res, resourceName) => {
  try {
    const resource = getResource(resourceName);
    validateId(req.params.id);
    const record = await populateResourceQuery(
      resource.model.findById(req.params.id),
      resource
    ).lean();
    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Configuration record not found.",
      });
    }
    return res.status(200).json({ success: true, data: record });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Get Admin Master Data Record Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch configuration record.",
    });
  }
};

const createAdminMasterData = async (req, res, resourceName) => {
  let session;
  try {
    const resource = getResource(resourceName);
    const payload = parsePayload(resource, req.body);
    session = await mongoose.startSession();
    let record;
    await session.withTransaction(async () => {
      record = new resource.model(payload);
      await validateActiveReferences(resourceName, record, session);
      await record.save({ session });
      if (resourceName === "local-bodies") {
        await syncLocalBodyWards(record, session);
      }
      await createAuditLog({
        req,
        resource,
        record,
        action: "configuration_created",
        description: `Created ${resourceName} configuration record.`,
        oldData: null,
        newData: record.toObject(),
        session,
      });
    });
    return res.status(201).json({
      success: true,
      message: "Configuration record created.",
      data: record,
    });
  } catch (error) {
    return sendMutationError(error, res, "Create configuration record");
  } finally {
    if (session) await session.endSession();
  }
};

const updateAdminMasterData = async (req, res, resourceName) => {
  let session;
  try {
    const resource = getResource(resourceName);
    validateId(req.params.id);
    const payload = parsePayload(resource, req.body);
    session = await mongoose.startSession();
    let record;
    await session.withTransaction(async () => {
      record = await resource.model.findById(req.params.id).session(session);
      if (!record) throw createHttpError(404, "Configuration record not found.");
      const oldData = record.toObject();
      Object.assign(record, payload);
      await validateActiveReferences(resourceName, record, session);
      await preventOrphaningActiveChildren(resource, record, session);
      await record.save({ session });
      if (resourceName === "local-bodies") {
        await syncLocalBodyWards(record, session);
      }
      const deactivated = oldData.isActive === true && record.isActive === false;
      await createAuditLog({
        req,
        resource,
        record,
        action: deactivated
          ? "configuration_deactivated"
          : "configuration_updated",
        description: deactivated
          ? `Deactivated ${resourceName} configuration record.`
          : `Updated ${resourceName} configuration record.`,
        oldData,
        newData: record.toObject(),
        session,
      });
    });
    return res.status(200).json({
      success: true,
      message: "Configuration record updated.",
      data: record,
    });
  } catch (error) {
    return sendMutationError(error, res, "Update configuration record");
  } finally {
    if (session) await session.endSession();
  }
};

const deactivateAdminMasterData = async (req, res, resourceName) => {
  let session;
  try {
    const resource = getResource(resourceName);
    validateId(req.params.id);
    session = await mongoose.startSession();
    let record;
    await session.withTransaction(async () => {
      record = await resource.model.findById(req.params.id).session(session);
      if (!record) throw createHttpError(404, "Configuration record not found.");
      const oldData = record.toObject();
      if (!record.isActive) return;
      record.isActive = false;
      await preventOrphaningActiveChildren(resource, record, session);
      await record.save({ session });
      await createAuditLog({
        req,
        resource,
        record,
        action: "configuration_deactivated",
        description: `Deactivated ${resourceName} configuration record.`,
        oldData,
        newData: record.toObject(),
        session,
      });
    });
    return res.status(200).json({
      success: true,
      message: "Configuration record deactivated.",
      data: record,
    });
  } catch (error) {
    return sendMutationError(error, res, "Deactivate configuration record");
  } finally {
    if (session) await session.endSession();
  }
};

const getAdminAuditLogs = async (req, res) => {
  try {
    const {
      action,
      targetModel,
      q,
      page: pageValue,
      limit: limitValue,
    } = req.query;
    if (action && !ACTIONS.includes(action)) {
      throw createHttpError(400, "Invalid audit action filter.");
    }
    if (targetModel && !TARGET_MODELS.includes(targetModel)) {
      throw createHttpError(400, "Invalid audit target filter.");
    }
    if (q !== undefined && (typeof q !== "string" || q.trim().length > 100)) {
      throw createHttpError(400, "Search text must be 100 characters or fewer.");
    }

    const page = parsePositiveInteger(pageValue, 1, Number.MAX_SAFE_INTEGER);
    const limit = parsePositiveInteger(limitValue, 25, 100);
    const search = typeof q === "string" ? q.trim() : "";
    const filter = {
      ...(action ? { action } : {}),
      ...(targetModel ? { targetModel } : {}),
      ...(search
        ? {
            description: {
              $regex: escapeRegex(search),
              $options: "i",
            },
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      AuditLog.find(filter)
        .populate("performedBy", "name email")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      count: data.length,
      total,
      currentPage: page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Get Admin Audit Logs Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch audit logs.",
    });
  }
};

module.exports = {
  getAdminMasterData,
  getAdminMasterDataById,
  createAdminMasterData,
  updateAdminMasterData,
  deactivateAdminMasterData,
  getAdminAuditLogs,
};
