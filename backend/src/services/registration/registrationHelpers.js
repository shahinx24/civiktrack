const User = require("../../models/User");
const Admin = require("../../models/Admin");

const normalizeRegistrationIdentity = ({ name, email, phone }) => ({
  normalizedName: name.trim(),
  normalizedEmail: email.trim().toLowerCase(),
  normalizedPhone: phone ? phone.trim() : undefined,
});

const ensureUniqueEmail = async (normalizedEmail) => {
  const [existingUser, existingAdmin] = await Promise.all([
    User.findOne({ email: normalizedEmail }),
    Admin.findOne({ email: normalizedEmail }),
  ]);

  if (existingUser || existingAdmin) {
    const error = new Error("An account with this email already exists.");
    error.statusCode = 409;
    throw error;
  }
};

module.exports = {
  normalizeRegistrationIdentity,
  ensureUniqueEmail,
};
