const User = require("../../models/User");
const Admin = require("../../models/Admin");
const OfficialRequest = require("../../models/OfficialRequest");

// REGISTER AUTHORIZED PERSON
const registerAuthorized = async ({
  name,
  email,
  phone,
  password,
  designation,
  departmentId,
  jurisdictionLevel,
  constituencyId,
  localBodyId,
  requestedAreaIds,
  requestedCategoryIds,
  documents,
}) => {
  const normalizedName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPhone = phone ? phone.trim() : undefined;

  // Check existing email
  const [existingUser, existingAdmin] = await Promise.all([
    User.findOne({ email: normalizedEmail }),
    Admin.findOne({ email: normalizedEmail }),
  ]);

  if (existingUser || existingAdmin) {
    const error = new Error("An account with this email already exists.");
    error.statusCode = 409;
    throw error;
  }

  // Check existing phone
  if (normalizedPhone) {
    const existingPhone = await User.findOne({
      phone: normalizedPhone,
    });

    if (existingPhone) {
      const error = new Error("This phone number is already registered.");
      error.statusCode = 409;
      throw error;
    }
  }

  // Create pending user account
  const user = await User.create({
    name: normalizedName,
    email: normalizedEmail,
    phone: normalizedPhone,
    passwordHash: password,
    role: "authorized",
    accountStatus: "pending",
    isPhoneVerified: false,
    officialDetails: {
      designation: designation.trim(),
    },
  });

  try {
    // Create registration request
    const officialRequest = await OfficialRequest.create({
      userId: user._id,
      requestType: "registration",
      requestedRole: "authorized",
      designation: designation.trim(),
      departmentId,
      jurisdictionLevel,
      constituencyId,
      localBodyId,
      requestedAreaIds,
      requestedCategoryIds,
      documents,
      status: "pending",
    });

    return { user, officialRequest };
  } catch (error) {
    // Remove user if request creation fails
    await User.findByIdAndDelete(user._id);
    throw error;
  }
};

module.exports = registerAuthorized;
