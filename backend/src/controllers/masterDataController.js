const mongoose = require("mongoose");
const Area = require("../models/Area");
const Category = require("../models/Category");
const Constituency = require("../models/Constituency");
const Department = require("../models/Department");
const LocalBody = require("../models/LocalBody");

const respondWithData = (res, data) =>
  res.status(200).json({
    success: true,
    count: data.length,
    data,
  });

const invalidIdResponse = (res, field) =>
  res.status(400).json({
    success: false,
    message: `A valid ${field} is required.`,
  });

const getDistricts = async (req, res) => {
  try {
    const data = await LocalBody.distinct("district", {
      isActive: true,
      district: { $nin: [null, ""] },
    });
    data.sort((left, right) => left.localeCompare(right));
    return respondWithData(res, data);
  } catch (error) {
    console.error("Get Public Districts Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch districts.",
    });
  }
};

const getConstituencies = async (req, res) => {
  try {
    const data = await Constituency.find({ isActive: true })
      .select("name district state constituencyCode")
      .sort({ name: 1 })
      .lean();

    return respondWithData(res, data);
  } catch (error) {
    console.error("Get Public Constituencies Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch constituencies.",
    });
  }
};

const getDepartments = async (req, res) => {
  try {
    // Road Department is a legacy duplicate of PWD in the registration choices.
    // Keep the record for existing issue and responsibility references, while
    // excluding it from the public department selector.
    const data = await Department.find({
      isActive: true,
      name: { $ne: "Road Department" },
    })
      .select("name code")
      .sort({ name: 1 })
      .lean();

    return respondWithData(res, data);
  } catch (error) {
    console.error("Get Public Departments Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch departments.",
    });
  }
};

const getLocalBodies = async (req, res) => {
  const { constituencyId, district } = req.query;
  if (district === undefined && constituencyId === undefined) {
    try {
      const data = await LocalBody.find({ isActive: true })
        .select("name type district state wardCount")
        .sort({ name: 1, _id: 1 })
        .lean();
      return respondWithData(res, data);
    } catch (error) {
      console.error("Get Public Local Bodies Error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch local bodies.",
      });
    }
  }

  if (district !== undefined) {
    if (typeof district !== "string" || !district.trim() || district.length > 100) {
      return invalidIdResponse(res, "district");
    }

    try {
      const escapedDistrict = district.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const data = await LocalBody.find({
        district: { $regex: `^${escapedDistrict}$`, $options: "i" },
        isActive: true,
      })
        .select("name type district state wardCount")
        .sort({ name: 1, _id: 1 })
        .lean();
      return respondWithData(res, data);
    } catch (error) {
      console.error("Get Public Local Bodies by District Error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch local bodies.",
      });
    }
  }

  if (
    typeof constituencyId !== "string" ||
    !mongoose.Types.ObjectId.isValid(constituencyId)
  ) {
    return invalidIdResponse(res, "district or constituency ID");
  }

  try {
    const localBodyIds = await Area.distinct("localBodyId", {
      constituencyId,
      isActive: true,
    });
    const data = localBodyIds.length
      ? await LocalBody.find({
          _id: { $in: localBodyIds },
          isActive: true,
        })
          .select("name type district state wardCount")
          .sort({ name: 1, _id: 1 })
          .lean()
      : [];

    return respondWithData(res, data);
  } catch (error) {
    console.error("Get Public Local Bodies Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch local bodies.",
    });
  }
};

const getAreas = async (req, res) => {
  const { localBodyId, constituencyId } = req.query;
  if (
    typeof localBodyId !== "string" ||
    !mongoose.Types.ObjectId.isValid(localBodyId) ||
    (constituencyId !== undefined &&
      (typeof constituencyId !== "string" ||
        !mongoose.Types.ObjectId.isValid(constituencyId)))
  ) {
    return res.status(400).json({
      success: false,
      message: "A valid local body ID is required.",
    });
  }

  try {
    const data = await Area.find({
      localBodyId,
      ...(constituencyId ? { constituencyId } : {}),
      isActive: true,
    })
      .select("name wardNumber pincode localBodyId")
      .sort({ wardNumber: 1, name: 1 })
      .lean();

    return respondWithData(res, data);
  } catch (error) {
    console.error("Get Public Areas Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch areas.",
    });
  }
};

const getCategories = async (req, res) => {
  const { departmentId } = req.query;
  if (
    departmentId !== undefined &&
    (typeof departmentId !== "string" ||
      !mongoose.Types.ObjectId.isValid(departmentId))
  ) {
    return invalidIdResponse(res, "department ID");
  }

  const filter = { isActive: true };
  if (departmentId) {
    filter.$or = [
      { departmentId },
      { sharedDepartmentIds: departmentId },
    ];
  }

  try {
    const data = await Category.find(filter)
      .select("name departmentId sharedDepartmentIds")
      .populate("departmentId", "name")
      .populate("sharedDepartmentIds", "name")
      .sort({ name: 1 })
      .lean();

    return respondWithData(res, data);
  } catch (error) {
    console.error("Get Public Categories Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch categories.",
    });
  }
};

module.exports = {
  getDistricts,
  getConstituencies,
  getDepartments,
  getLocalBodies,
  getAreas,
  getCategories,
};
