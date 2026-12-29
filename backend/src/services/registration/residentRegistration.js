const mongoose = require("mongoose");
const User = require("../../models/User");
const LocalBody = require("../../models/LocalBody");
const Area = require("../../models/Area");
const {
  normalizeRegistrationIdentity,
  ensureUniqueEmail,
} = require("./registrationHelpers");

// REGISTER RESIDENT
const registerResident = async ({
  name,
  email,
  phone,
  password,
  localBodyId,
  areaId,
}) => {
  if (
    typeof localBodyId !== "string" ||
    !mongoose.Types.ObjectId.isValid(localBodyId)
  ) {
    const error = new Error("A valid Local Body is required.");
    error.statusCode = 400;
    throw error;
  }
  if (typeof areaId !== "string" || !mongoose.Types.ObjectId.isValid(areaId)) {
    const error = new Error("A valid Ward / Area is required.");
    error.statusCode = 400;
    throw error;
  }

  const [localBody, area] = await Promise.all([
    LocalBody.findOne({ _id: localBodyId, isActive: true }),
    Area.findOne({ _id: areaId, localBodyId, isActive: true }),
  ]);
  if (!localBody) {
    const error = new Error("The selected Local Body is unavailable.");
    error.statusCode = 400;
    throw error;
  }
  if (!area) {
    const error = new Error(
      "The selected Ward / Area does not belong to the selected Local Body."
    );
    error.statusCode = 400;
    throw error;
  }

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
    localBodyId: localBody._id,
    areaId: area._id,
  });

  return user;
};

module.exports = registerResident;
