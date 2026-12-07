const OfficialRequest = require("../models/OfficialRequest");
const User = require("../models/User");

// GET PENDING OFFICIAL REQUESTS
const getPendingOfficialRequests = async (req, res) => {
  try {
    const requests = await OfficialRequest.find({
      status: "pending",
    })
      .populate("userId", "name email phone")
      .populate("departmentId", "name")
      .populate("constituencyId", "name")
      .populate("localBodyId", "name")
      .populate("requestedAreaIds", "name")
      .populate("requestedCategoryIds", "name")
      .sort({ createdAt: -1 });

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
      OfficialRequest.find(filter)
        .populate("userId", "name email phone")
        .populate("departmentId", "name")
        .populate("constituencyId", "name")
        .populate("localBodyId", "name")
        .populate("requestedAreaIds", "name")
        .populate("requestedCategoryIds", "name")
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
    const request = await OfficialRequest.findById(req.params.id)
      .populate("userId", "name email phone")
      .populate("departmentId", "name")
      .populate("constituencyId", "name")
      .populate("localBodyId", "name")
      .populate("requestedAreaIds", "name")
      .populate("requestedCategoryIds", "name");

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
    const request = await OfficialRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Official request not found.",
      });
    }

    if (request.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "This request has already been reviewed.",
      });
    }

    // Admin handles authorized official approvals
    if (
      request.requestedRole !== "authorized_official" ||
      !["registration", "role_change"].includes(request.requestType)
    ) {
      return res.status(403).json({
        success: false,
        message: "This request must be reviewed by an authorized official.",
      });
    }

    const user = await User.findById(request.userId);

    if (!user || user.deletedAt) {
      return res.status(404).json({
        success: false,
        message: "The requesting user was not found.",
      });
    }

    // Update user account
    user.role = "authorized_official";
    user.accountStatus = "active";
    user.managedBy = req.user._id;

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
    const { reason } = req.body;

    if (!reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: "A rejection reason is required.",
      });
    }

    if (reason.trim().length > 500) {
      return res.status(400).json({
        success: false,
        message: "Rejection reason cannot exceed 500 characters.",
      });
    }

    const request = await OfficialRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Official request not found.",
      });
    }

    if (request.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "This request has already been reviewed.",
      });
    }

    // Admin handles authorized official rejections
    if (
      request.requestedRole !== "authorized_official" ||
      !["registration", "role_change"].includes(request.requestType)
    ) {
      return res.status(403).json({
        success: false,
        message: "This request must be reviewed by an authorized official.",
      });
    }

    request.status = "rejected";
    request.reviewedBy = req.user._id;
    request.reviewedByModel = "Admin";
    request.reviewedAt = new Date();
    request.reviewReason = reason.trim();

    await request.save();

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
