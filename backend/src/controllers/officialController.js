const mongoose = require("mongoose");
const OfficialRequest = require("../models/OfficialRequest");
const User = require("../models/User");
const Constituency = require("../models/Constituency");
const Department = require("../models/Department");
const LocalBody = require("../models/LocalBody");
const Area = require("../models/Area");
const Category = require("../models/Category");
const Responsibility = require("../models/Responsibility");
const AuditLog = require("../models/AuditLog");
const Notification = require("../models/Notification");

const requestStatuses = ["pending", "approved", "rejected"];
const accountStatuses = ["pending", "active", "blocked", "suspended"];
const responsibilityStatuses = ["active", "inactive", "suspended", "expired"];

const createHttpError = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const parsePositiveInteger = (
  value,
  fallback,
  maximum = Number.MAX_SAFE_INTEGER
) => {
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

const validateObjectId = (value, label) => {
  if (typeof value !== "string" || !/^[a-f\d]{24}$/i.test(value)) {
    throw createHttpError(400, `Invalid ${label}.`);
  }
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getMlaConstituency = async (mlaId, session) => {
  const constituencies = await Constituency.find({
    mla: mlaId,
    isActive: true,
  })
    .select("_id name")
    .limit(2)
    .session(session || null);

  if (constituencies.length === 0) {
    throw createHttpError(
      403,
      "Your MLA account is not assigned to an active constituency."
    );
  }
  if (constituencies.length > 1) {
    throw createHttpError(
      409,
      "Your MLA account has multiple active constituency assignments."
    );
  }

  return constituencies[0];
};

const populateRequest = (query, session) => {
  let populated = query
    .populate("userId", "name email phone")
    .populate("departmentId", "name")
    .populate({
      path: "responsibilityId",
      select: "departmentId jurisdictionLevel constituencyId localBodyId",
      populate: { path: "departmentId", select: "name" },
    })
    .populate("constituencyId", "name")
    .populate("localBodyId", "name")
    .populate("requestedAreaIds", "name wardNumber")
    .populate("requestedCategoryIds", "name");

  if (session) populated = populated.session(session);
  return populated;
};

const validateResponsibilityReferences = async (request, session) => {
  const department = await Department.findOne({
    _id: request.departmentId,
    isActive: true,
  }).session(session || null);
  if (!department) {
    throw createHttpError(400, "The requested department is unavailable.");
  }

  const constituency = await Constituency.findOne({
    _id: request.constituencyId,
    isActive: true,
  }).session(session || null);
  if (!constituency) {
    throw createHttpError(400, "The requested constituency is unavailable.");
  }

  if (
    request.jurisdictionLevel === "ward" ||
    request.jurisdictionLevel === "local_body"
  ) {
    const localBody = await LocalBody.findOne({
      _id: request.localBodyId,
      constituencyId: request.constituencyId,
      isActive: true,
    }).session(session || null);
    if (!localBody) {
      throw createHttpError(
        400,
        "The requested local body is not active in this constituency."
      );
    }
  }

  if (request.jurisdictionLevel === "ward") {
    const areaIds = request.requestedAreaIds || [];
    if (new Set(areaIds.map(String)).size !== areaIds.length) {
      throw createHttpError(400, "Requested wards cannot contain duplicates.");
    }
    const areas = await Area.find({
      _id: { $in: areaIds },
      constituencyId: request.constituencyId,
      localBodyId: request.localBodyId,
      isActive: true,
    })
      .select("_id")
      .session(session || null);
    if (areas.length !== areaIds.length) {
      throw createHttpError(
        400,
        "Every requested ward must be active in the selected local body and constituency."
      );
    }
  }

  const categoryIds = request.requestedCategoryIds || [];
  if (new Set(categoryIds.map(String)).size !== categoryIds.length) {
    throw createHttpError(400, "Requested categories cannot contain duplicates.");
  }
  if (categoryIds.length) {
    const categories = await Category.find({
      _id: { $in: categoryIds },
      departmentId: request.departmentId,
      isActive: true,
    })
      .select("_id")
      .session(session || null);
    if (categories.length !== categoryIds.length) {
      throw createHttpError(
        400,
        "Every requested category must be active in the selected department."
      );
    }
  }
};

const setResponsibilityDetails = (responsibility, request) => {
  responsibility.departmentId = request.departmentId;
  responsibility.jurisdictionLevel = request.jurisdictionLevel;
  responsibility.constituencyId = request.constituencyId;
  responsibility.localBodyId = request.localBodyId || null;
  responsibility.areaIds = request.requestedAreaIds || [];

  if (request.requestedCategoryIds?.length) {
    responsibility.categoryIds = request.requestedCategoryIds;
  }
};

const writeReviewHistory = async ({
  request,
  mla,
  applicant,
  status,
  responsibility,
  req,
  session,
}) => {
  const isApproved = status === "approved";
  await AuditLog.create(
    [
      {
        performedBy: mla._id,
        performedByModel: "User",
        action: isApproved
          ? "official_request_approved"
          : "official_request_rejected",
        targetId: request._id,
        targetModel: "OfficialRequest",
        description: `MLA ${status} personnel request ${request._id}.`,
        oldData: { status: "pending" },
        newData: {
          status,
          reviewedBy: mla._id,
          reviewedAt: request.reviewedAt,
          reviewReason: request.reviewReason || null,
        },
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      },
      ...(responsibility
        ? [
            {
              performedBy: mla._id,
              performedByModel: "User",
              action:
                request.requestType === "jurisdiction_change" ||
                request.requestType === "permission_change"
                  ? "responsibility_updated"
                  : "responsibility_created",
              targetId: responsibility._id,
              targetModel: "Responsibility",
              description: `MLA ${request.requestType === "jurisdiction_change" || request.requestType === "permission_change" ? "updated" : "created"} personnel responsibility while approving request ${request._id}.`,
              newData: {
                responsibleUserId: applicant._id,
                departmentId: responsibility.departmentId,
                constituencyId: responsibility.constituencyId,
                jurisdictionLevel: responsibility.jurisdictionLevel,
                status: responsibility.status,
              },
              ipAddress: req.ip,
              userAgent: req.get("user-agent"),
            },
          ]
        : []),
    ],
    { session }
  );

  await Notification.create(
    [
      {
        recipientId: applicant._id,
        recipientModel: "User",
        type: isApproved
          ? "official_request_approved"
          : "official_request_rejected",
        title: isApproved ? "Personnel request approved" : "Personnel request rejected",
        message: isApproved
          ? "Your personnel request was approved by your constituency MLA."
          : `Your personnel request was rejected. Reason: ${request.reviewReason}`,
        officialRequestId: request._id,
        ...(responsibility ? { responsibilityId: responsibility._id } : {}),
      },
    ],
    { session }
  );
};

const getOfficialRequests = async (req, res) => {
  try {
    const constituency = await getMlaConstituency(req.user._id);
    const {
      status,
      departmentId,
      search,
      page: pageValue,
      limit: limitValue,
    } = req.query;

    if (status && !requestStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request status filter.",
      });
    }
    if (departmentId) validateObjectId(departmentId, "department ID");
    if (search !== undefined && String(search).trim().length > 100) {
      return res.status(400).json({
        success: false,
        message: "Search text cannot exceed 100 characters.",
      });
    }

    const page = parsePositiveInteger(pageValue, 1);
    const limit = parsePositiveInteger(limitValue, 10, 100);
    const constituencyResponsibilities = await Responsibility.find({
      constituencyId: constituency._id,
    })
      .select("_id responsibleUserId departmentId")
      .lean();
    const responsibilityById = new Map(
      constituencyResponsibilities.map((item) => [
        String(item._id),
        {
          userId: String(item.responsibleUserId),
          departmentId: String(item.departmentId),
        },
      ])
    );
    const responsibilityCandidates = await OfficialRequest.find({
      requestedRole: "authorized",
      requestType: { $in: ["jurisdiction_change", "permission_change"] },
      responsibilityId: {
        $in: constituencyResponsibilities.map((item) => item._id),
      },
      ...(status ? { status } : {}),
      $or: [{ constituencyId: null }, { constituencyId: constituency._id }],
    })
      .select("_id userId responsibilityId requestType departmentId")
      .lean();
    const scopedResponsibilityRequestIds = responsibilityCandidates
      .filter(
        (item) =>
          responsibilityById.get(String(item.responsibilityId))?.userId ===
            String(item.userId) &&
          (!departmentId ||
            String(
              item.requestType === "permission_change"
                ? responsibilityById.get(String(item.responsibilityId))
                    ?.departmentId
                : item.departmentId
            ) === departmentId)
      )
      .map((item) => item._id);
    const filter = {
      requestedRole: "authorized",
      $or: [
        {
          constituencyId: constituency._id,
          requestType: { $in: ["registration", "role_change"] },
          ...(departmentId ? { departmentId } : {}),
        },
        { _id: { $in: scopedResponsibilityRequestIds } },
      ],
      ...(status ? { status } : {}),
    };

    const normalizedSearch = String(search || "").trim();
    if (normalizedSearch) {
      const regex = new RegExp(escapeRegex(normalizedSearch), "i");
      const matchingUsers = await User.find({
        $or: [{ name: regex }, { email: regex }, { phone: regex }],
      })
        .select("_id")
        .lean();
      const matchingUserIds = matchingUsers.map((user) => user._id);
      filter.$and = [
        {
          $or: [
            { userId: { $in: matchingUserIds } },
            { designation: regex },
          ],
        },
      ];
    }

    const [requests, total, departmentIds] = await Promise.all([
      populateRequest(OfficialRequest.find(filter))
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      OfficialRequest.countDocuments(filter),
      Promise.all([
        OfficialRequest.distinct("departmentId", {
          requestedRole: "authorized",
          constituencyId: constituency._id,
          departmentId: { $ne: null },
        }),
        Responsibility.distinct("departmentId", {
          constituencyId: constituency._id,
        }),
      ]).then(([requestDepartments, responsibilityDepartments]) => [
        ...new Set([
          ...requestDepartments.map(String),
          ...responsibilityDepartments.map(String),
        ]),
      ]),
    ]);

    const departments = await Department.find({ _id: { $in: departmentIds } })
      .select("name")
      .sort({ name: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: requests.length,
      total,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      filters: { departments },
      data: requests,
    });
  } catch (error) {
    console.error("Get MLA Personnel Requests Error:", error);
    return res.status(error.status || 500).json({
      success: false,
      message: error.status ? error.message : "Failed to fetch personnel requests.",
    });
  }
};

const reviewPersonnelRequest = async (req, res, status) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid request ID.",
    });
  }

  let reason;
  if (status === "rejected") {
    if (typeof req.body?.reason !== "string" || !req.body.reason.trim()) {
      return res.status(400).json({
        success: false,
        message: "A rejection reason is required.",
      });
    }
    reason = req.body.reason.trim();
    if (reason.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Rejection reason cannot exceed 500 characters.",
      });
    }
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const constituency = await getMlaConstituency(req.user._id, session);
      const request = await OfficialRequest.findById(req.params.id).session(session);

      if (!request) {
        throw createHttpError(404, "Personnel request not found.");
      }
      if (request.requestedRole !== "authorized") {
        throw createHttpError(
          403,
          "You can only review personnel requests for your constituency."
        );
      }
      if (request.status !== "pending") {
        throw createHttpError(409, "This request has already been reviewed.");
      }

      const applicant = await User.findById(request.userId).session(session);
      if (!applicant || applicant.deletedAt) {
        throw createHttpError(404, "The requesting user was not found.");
      }

      let responsibility = null;
      if (
        request.requestType === "jurisdiction_change" ||
        request.requestType === "permission_change"
      ) {
        responsibility = await Responsibility.findOne({
          _id: request.responsibilityId,
          responsibleUserId: applicant._id,
          constituencyId: constituency._id,
        }).session(session);
        if (
          !responsibility ||
          (request.constituencyId &&
            String(request.constituencyId) !== String(constituency._id))
        ) {
          throw createHttpError(
            403,
            "This request is not associated with your constituency's personnel."
          );
        }
      } else if (String(request.constituencyId) !== String(constituency._id)) {
        throw createHttpError(
          403,
          "You can only review personnel requests for your constituency."
        );
      }

      if (status === "approved") {
        const supportedRequest = [
          "registration",
          "jurisdiction_change",
          "permission_change",
          "role_change",
        ].includes(request.requestType);
        if (!supportedRequest) {
          throw createHttpError(400, "This request type cannot be reviewed by an MLA.");
        }

        const accountChangeRequest =
          request.requestType === "registration" ||
          request.requestType === "role_change";
        if (
          accountChangeRequest &&
          (typeof request.designation !== "string" ||
            !request.designation.trim() ||
            request.designation.trim().length > 100)
        ) {
          throw createHttpError(
            400,
            "A valid personnel designation is required."
          );
        }
        if (
          !accountChangeRequest &&
          (applicant.role !== "authorized" ||
            applicant.accountStatus !== "active")
        ) {
          throw createHttpError(
            409,
            "Only active authorized personnel can update a responsibility."
          );
        }
        if (
          (request.requestType === "jurisdiction_change" ||
            request.requestType === "permission_change") &&
          responsibility.status !== "active"
        ) {
          throw createHttpError(
            409,
            "The personnel responsibility is no longer active."
          );
        }

        if (
          request.requestType === "jurisdiction_change" ||
          request.requestType === "permission_change"
        ) {
          if (request.requestType === "jurisdiction_change") {
            await validateResponsibilityReferences(request, session);
            setResponsibilityDetails(responsibility, request);
          } else {
            const categoryIds = request.requestedCategoryIds || [];
            if (categoryIds.length === 0) {
              throw createHttpError(
                400,
                "At least one complaint category is required."
              );
            }
            if (new Set(categoryIds.map(String)).size !== categoryIds.length) {
              throw createHttpError(
                400,
                "Requested categories cannot contain duplicates."
              );
            }
            const categories = await Category.find({
              _id: { $in: categoryIds },
              departmentId: responsibility.departmentId,
              isActive: true,
            })
              .select("_id")
              .session(session);
            if (categories.length !== categoryIds.length) {
              throw createHttpError(
                400,
                "Every requested category must be active in the personnel department."
              );
            }
            responsibility.categoryIds = request.requestedCategoryIds;
          }
          await responsibility.save({ session });
        } else {
          await validateResponsibilityReferences(request, session);
          if (
            request.requestType === "registration" &&
            (applicant.role !== "authorized" ||
              applicant.accountStatus !== "pending")
          ) {
            throw createHttpError(
              409,
              "Only a pending personnel registration account can be activated."
            );
          }
          if (
            request.requestType === "role_change" &&
            ["blocked", "suspended"].includes(applicant.accountStatus)
          ) {
            throw createHttpError(
              409,
              "Blocked or suspended accounts cannot be changed to personnel."
            );
          }

          const existingResponsibility = await Responsibility.findOne({
            responsibleUserId: applicant._id,
            constituencyId: constituency._id,
            status: "active",
          }).session(session);
          if (existingResponsibility) {
            throw createHttpError(
              409,
              "This person already has an active responsibility in your constituency."
            );
          }

          responsibility = new Responsibility({
            responsibleUserId: applicant._id,
            createdBy: req.user._id,
            createdByModel: "User",
            status: "active",
          });
          setResponsibilityDetails(responsibility, request);
          await responsibility.save({ session });
        }

        if (accountChangeRequest) {
          applicant.role = "authorized";
          applicant.accountStatus = "active";
          applicant.managedBy = req.user._id;
          applicant.officialDetails = {
            ...(applicant.officialDetails?.toObject?.() || {}),
            designation: request.designation.trim(),
            approvedBy: req.user._id,
            approvedByModel: "User",
            approvedAt: new Date(),
          };
          await applicant.save({ session });
        }
      }

      request.status = status;
      request.reviewedBy = req.user._id;
      request.reviewedByModel = "User";
      request.reviewedAt = new Date();
      request.reviewReason = reason;
      await request.save({ session });

      await writeReviewHistory({
        request,
        mla: req.user,
        applicant,
        status,
        responsibility,
        req,
        session,
      });
    });

    const updatedRequest = await populateRequest(
      OfficialRequest.findById(req.params.id)
    ).lean();

    return res.status(200).json({
      success: true,
      message:
        status === "approved"
          ? "Personnel request approved successfully."
          : "Personnel request rejected successfully.",
      data: updatedRequest,
    });
  } catch (error) {
    console.error(`MLA ${status} Personnel Request Error:`, error);
    if (
      error.code === 20 ||
      /Transaction numbers are only allowed|does not support transactions/i.test(
        error.message
      )
    ) {
      return res.status(503).json({
        success: false,
        message:
          "This MongoDB deployment does not support transactions; no review changes were applied.",
      });
    }
    const statusCode =
      error.status ||
      (error.name === "ValidationError" || error.name === "CastError" ? 400 : 500);
    const message =
      error.status || statusCode === 400
        ? error.message
        : `Failed to ${status} personnel request.`;
    return res.status(statusCode).json({
      success: false,
      message,
    });
  } finally {
    await session.endSession();
  }
};

const approvePersonnelRequest = (req, res) =>
  reviewPersonnelRequest(req, res, "approved");

const rejectPersonnelRequest = (req, res) =>
  reviewPersonnelRequest(req, res, "rejected");

const getPersonnel = async (req, res) => {
  try {
    const constituency = await getMlaConstituency(req.user._id);
    const {
      departmentId,
      accountStatus,
      responsibilityStatus = "active",
      jurisdictionLevel,
      localBodyId,
      page: pageValue,
      limit: limitValue,
    } = req.query;

    if (departmentId) validateObjectId(departmentId, "department ID");
    if (localBodyId) validateObjectId(localBodyId, "local body ID");
    if (accountStatus && !accountStatuses.includes(accountStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account status filter.",
      });
    }
    if (!responsibilityStatuses.includes(responsibilityStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid responsibility status filter.",
      });
    }
    if (
      jurisdictionLevel &&
      !["ward", "local_body", "constituency"].includes(jurisdictionLevel)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid jurisdiction level filter.",
      });
    }

    const page = parsePositiveInteger(pageValue, 1);
    const limit = parsePositiveInteger(limitValue, 10, 100);
    const userFilter = {
      role: "authorized",
      deletedAt: null,
      ...(accountStatus ? { accountStatus } : {}),
    };

    const eligibleUsers = await User.find(userFilter).select("_id").lean();
    const responsibilityFilter = {
      responsibleUserId: { $in: eligibleUsers.map((user) => user._id) },
      constituencyId: constituency._id,
      status: responsibilityStatus,
      ...(departmentId ? { departmentId } : {}),
      ...(jurisdictionLevel ? { jurisdictionLevel } : {}),
      ...(localBodyId ? { localBodyId } : {}),
    };

    const matchedUserIds = await Responsibility.distinct(
      "responsibleUserId",
      responsibilityFilter
    );
    const [people, total, departmentIds] = await Promise.all([
      User.find({ _id: { $in: matchedUserIds }, ...userFilter })
        .select("name email phone accountStatus officialDetails.designation")
        .sort({ name: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      matchedUserIds.length,
      Responsibility.distinct("departmentId", {
        constituencyId: constituency._id,
        status: "active",
      }),
    ]);

    const personIds = people.map((person) => person._id);
    const responsibilities = await Responsibility.find({
      ...responsibilityFilter,
      responsibleUserId: { $in: personIds },
    })
      .populate("departmentId", "name")
      .populate("constituencyId", "name")
      .populate("localBodyId", "name")
      .populate("areaIds", "name wardNumber")
      .populate("categoryIds", "name")
      .sort({ createdAt: -1 })
      .lean();

    const responsibilitiesByPerson = new Map();
    for (const responsibility of responsibilities) {
      const key = String(responsibility.responsibleUserId);
      const current = responsibilitiesByPerson.get(key) || [];
      current.push(responsibility);
      responsibilitiesByPerson.set(key, current);
    }

    const departments = await Department.find({ _id: { $in: departmentIds } })
      .select("name")
      .sort({ name: 1 })
      .lean();
    const data = people.map((person) => ({
      ...person,
      responsibilities:
        responsibilitiesByPerson.get(String(person._id)) || [],
    }));

    return res.status(200).json({
      success: true,
      count: data.length,
      total,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      filters: { departments },
      data,
    });
  } catch (error) {
    console.error("Get MLA Personnel Error:", error);
    return res.status(error.status || 500).json({
      success: false,
      message: error.status ? error.message : "Failed to fetch constituency personnel.",
    });
  }
};

module.exports = {
  getOfficialRequests,
  approvePersonnelRequest,
  rejectPersonnelRequest,
  getPersonnel,
};
