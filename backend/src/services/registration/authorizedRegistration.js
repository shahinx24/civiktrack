const User = require("../../models/User");
const OfficialRequest = require("../../models/OfficialRequest");
const {
  normalizeRegistrationIdentity,
  ensureUniqueEmail,
} = require("./registrationHelpers");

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
  const { normalizedName, normalizedEmail, normalizedPhone } =
    normalizeRegistrationIdentity({ name, email, phone });

  await ensureUniqueEmail(normalizedEmail);

  // Create pending user account
  const user = await User.create({
    name: normalizedName,
    email: normalizedEmail,
    phone: normalizedPhone,
    passwordHash: password,
    role: "authorized",
    accountStatus: "pending",
    isEmailVerified: false,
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
