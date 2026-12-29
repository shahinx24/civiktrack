const serializeProfile = (account) => ({
  id: String(account._id),
  name: account.name,
  email: account.email,
  role: account.role,
  accountType: account.accountType,
  ...(account.accountType === "admin"
    ? { isActive: account.isActive }
    : {
        phone: account.phone || undefined,
        profileImage: account.profileImage || undefined,
        accountStatus: account.accountStatus,
        isEmailVerified: account.isEmailVerified,
        isPhoneVerified: account.isPhoneVerified,
        ...(account.localBodyId
          ? { localBodyId: String(account.localBodyId) }
          : {}),
        ...(account.areaId ? { areaId: String(account.areaId) } : {}),
      }),
});

const getMyProfile = async (req, res) => {
  return res.status(200).json({
    success: true,
    data: serializeProfile(req.user),
  });
};

const updateMyProfile = async (_req, res) =>
  res.status(403).json({
    success: false,
    message: "Profile changes are temporarily disabled.",
  });

module.exports = {
  getMyProfile,
  updateMyProfile,
};
