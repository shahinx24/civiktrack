const OfficialRequest = require("../models/OfficialRequest");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const LocalBody = require("../models/LocalBody");

const populateOfficialRequest = (query) =>
  query
    .populate("userId", "name email phone")
    .populate("departmentId", "name")
    .populate("constituencyId", "name")
    .populate("localBodyId", "name")
    .populate("requestedAreaIds", "name")
    .populate("requestedCategoryIds", "name");

const findAdminReviewableRequest = async (requestId, res, req) => {
  const request = await OfficialRequest.findById(requestId);

  if (!request) {
    res.status(404).json({
      success: false,
      message: "Official request not found.",
    });
    return null;
  }

  if (request.status !== "pending") {
    res.status(400).json({
      success: false,
      message: "This request has already been reviewed.",
    });
    return null;
  }

  // Admin only approves initial MLA registrations.
  if (
    !req.user ||
    req.user.role !== "admin" ||
    request.requestedRole !== "authorized_official" ||
    request.requestType !== "registration"
  ) {
    res.status(403).json({
      success: false,
      message: "This request must be reviewed by an authorized official.",
    });
    return null;
  }

  return request;
};

// GET PENDING OFFICIAL REQUESTS
const getPendingOfficialRequests = async (req, res) => {
  try {
    const requests = await populateOfficialRequest(
      OfficialRequest.find({ status: "pending" })
    ).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: requests.length,
      data: requests,
    });
  } catch (error) {
    console.error("Get Pending Official Requests Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch pending official requests.",
    });
  }
};

// GET ALL OFFICIAL REQUESTS
const getAllOfficialRequests = async (req, res) => {
  try {
    const { status, requestType, page = 1, limit = 10 } = req.query;

    const filter = {};

    if (status) filter.status = status;
    if (requestType) filter.requestType = requestType;

    const pageNumber = Math.max(1, Number(page));
    const limitNumber = Math.min(100, Math.max(1, Number(limit)));

    const [requests, total] = await Promise.all([
      populateOfficialRequest(OfficialRequest.find(filter))
        .sort({ createdAt: -1 })
        .skip((pageNumber - 1) * limitNumber)
        .limit(limitNumber),

      OfficialRequest.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      count: requests.length,
      total,
      currentPage: pageNumber,
      totalPages: Math.ceil(total / limitNumber),
      data: requests,
    });
  } catch (error) {
    console.error("Get All Official Requests Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch official requests.",
    });
  }
};

// GET SINGLE OFFICIAL REQUEST
const getOfficialRequestById = async (req, res) => {
  try {
    const request = await populateOfficialRequest(
      OfficialRequest.findById(req.params.id)
    );

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Official request not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: request,
    });
  } catch (error) {
    console.error("Get Official Request Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch official request.",
    });
  }
};

// APPROVE OFFICIAL REQUEST
const approveOfficialRequest = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Only a platform admin can approve MLA registrations." });
    }
    const request = await findAdminReviewableRequest(req.params.id, res, req);
    if (!request) return;
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
    if (reason.length > 500) {
      return res.status(400).json({ success: false, message: "Review reason cannot exceed 500 characters." });
    }

    const user = await User.findById(request.userId);

    if (!user || user.deletedAt) {
      return res.status(404).json({
        success: false,
        message: "The requesting user was not found.",
      });
    }

    const localBody = await LocalBody.findOne({ _id: request.localBodyId, isActive: true });
    if (!localBody) {
      return res.status(400).json({ success: false, message: "The MLA registration must have a valid active Local Body." });
    }

    // Update user account
    user.role = "authorized_official";
    user.accountStatus = "active";
    user.managedBy = req.user._id;
    user.localBodyId = localBody._id;

    user.officialDetails = {
      designation: request.designation,
      approvedBy: req.user._id,
      approvedByModel: "Admin",
      approvedAt: new Date(),
    };

    await user.save();

    // Update request review details
    request.status = "approved";
    request.reviewedBy = req.user._id;
    request.reviewedByModel = "Admin";
    request.reviewedAt = new Date();
    request.reviewReason = undefined;

    await request.save();
    await AuditLog.create({
      performedBy: req.user._id,
      performedByModel: "Admin",
      action: "official_request_approved",
      targetId: request._id,
      targetModel: "OfficialRequest",
      description: "Platform admin approved an authorized official registration request.",
      newData: { status: request.status, reviewedBy: req.user._id, reviewReason: null },
    });

    return res.status(200).json({
      success: true,
      message: "Official request approved successfully.",
      data: request,
    });
  } catch (error) {
    console.error("Approve Official Request Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to approve official request.",
    });
  }
};

// REJECT OFFICIAL REQUEST
const rejectOfficialRequest = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Only a platform admin can reject MLA registrations." });
    }
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";

    if (!reason) {
      return res.status(400).json({
        success: false,
        message: "A rejection reason is required.",
      });
    }

    if (reason.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Rejection reason cannot exceed 500 characters.",
      });
    }

    const request = await findAdminReviewableRequest(req.params.id, res, req);
    if (!request) return;

    request.status = "rejected";
    request.reviewedBy = req.user._id;
    request.reviewedByModel = "Admin";
    request.reviewedAt = new Date();
    request.reviewReason = reason;

    await request.save();
    await AuditLog.create({
      performedBy: req.user._id,
      performedByModel: "Admin",
      action: "official_request_rejected",
      targetId: request._id,
      targetModel: "OfficialRequest",
      description: "Platform admin rejected an authorized official registration request.",
      newData: { status: request.status, reviewedBy: req.user._id, reviewReason: request.reviewReason },
    });

    return res.status(200).json({
      success: true,
      message: "Official request rejected successfully.",
      data: request,
    });
  } catch (error) {
    console.error("Reject Official Request Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to reject official request.",
    });
  }
};

// EXPORT CONTROLLERS
module.exports = {
  getPendingOfficialRequests,
  getAllOfficialRequests,
  getOfficialRequestById,
  approveOfficialRequest,
  rejectOfficialRequest,
};
