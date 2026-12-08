const User = require("../../models/User");
const Admin = require("../../models/Admin");

// REGISTER RESIDENT
const registerResident = async ({
  name,
  email,
  phone,
  password,
}) => {
  // Normalize input
  const normalizedName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPhone = phone ? phone.trim() : undefined;

  // Check existing email
  const [existingUser, existingAdmin] = await Promise.all([
    User.findOne({ email: normalizedEmail }),
    Admin.findOne({ email: normalizedEmail }),
  ]);

  if (existingUser || existingAdmin) {
    const error = new Error(
      "An account with this email already exists."
    );
    error.statusCode = 409;
    throw error;
  }

  // Check existing phone
  if (normalizedPhone) {
    const existingPhone = await User.findOne({
      phone: normalizedPhone,
    });

    if (existingPhone) {
      const error = new Error(
        "This phone number is already registered."
      );
      error.statusCode = 409;
      throw error;
    }
  }

  // Create resident account
  const user = await User.create({
    name: normalizedName,
    email: normalizedEmail,
    phone: normalizedPhone,
    passwordHash: password,
    role: "resident",
    accountStatus: "active",
    isPhoneVerified: false,
  });

  return user;
};

module.exports = registerResident;
