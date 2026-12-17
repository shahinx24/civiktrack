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
    const data = await Department.find({ isActive: true })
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
  const { constituencyId } = req.query;
  if (
    typeof constituencyId !== "string" ||
    !mongoose.Types.ObjectId.isValid(constituencyId)
  ) {
    return invalidIdResponse(res, "constituency ID");
  }

  try {
    const data = await LocalBody.find({
      constituencyId,
      isActive: true,
    })
      .select("name type district state constituencyId")
      .sort({ name: 1 })
      .lean();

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
  const { localBodyId } = req.query;
  if (
    typeof localBodyId !== "string" ||
    !mongoose.Types.ObjectId.isValid(localBodyId)
  ) {
    return invalidIdResponse(res, "local body ID");
  }

  try {
    const data = await Area.find({ localBodyId, isActive: true })
      .select("name wardNumber pincode localBodyId constituencyId")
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
  if (departmentId) filter.departmentId = departmentId;

  try {
    const data = await Category.find(filter)
      .select("name departmentId")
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
  getConstituencies,
  getDepartments,
  getLocalBodies,
  getAreas,
  getCategories,
};
