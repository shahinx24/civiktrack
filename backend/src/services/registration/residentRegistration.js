const User = require("../../models/User");
const {
  normalizeRegistrationIdentity,
  ensureUniqueEmail,
} = require("./registrationHelpers");

// REGISTER RESIDENT
const registerResident = async ({ name, email, phone, password }) => {
  const { normalizedName, normalizedEmail, normalizedPhone } =
    normalizeRegistrationIdentity({ name, email, phone });

  await ensureUniqueEmail(normalizedEmail);

  // Create resident account
  const user = await User.create({
    name: normalizedName,
    email: normalizedEmail,
    phone: normalizedPhone,
    passwordHash: password,
    role: "resident",
    accountStatus: "active",
    isEmailVerified: false,
    isPhoneVerified: false,
  });

  return user;
};

module.exports = registerResident;
