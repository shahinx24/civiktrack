const User = require("../../models/User");
const Admin = require("../../models/Admin");
const OfficialRequest = require("../../models/OfficialRequest");

// REGISTER AUTHORIZED OFFICIAL
const registerOfficial = async ({
  name,
  email,
  phone,
  password,
  designation,
  constituencyId,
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
    role: "authorized_official",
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
      requestedRole: "authorized_official",
      designation: designation.trim(),
      constituencyId,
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

module.exports = registerOfficial;
