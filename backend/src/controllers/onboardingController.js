const Admin = require("../models/Admin");
const User = require("../models/User");

const getAccountModel = (accountType) => (accountType === "admin" ? Admin : User);

const getTutorialStatus = async (req, res) => {
  try {
    const Account = getAccountModel(req.user.accountType);
    const account = await Account.findById(req.user._id).select("tutorialCompletedAt").lean();
    if (!account) {
      return res.status(404).json({ success: false, message: "Account not found." });
    }

    return res.status(200).json({
      success: true,
      data: { completedAt: account.tutorialCompletedAt || null },
    });
  } catch (error) {
    console.error("Get Tutorial Status Error:", error);
    return res.status(500).json({ success: false, message: "Unable to load tutorial status." });
  }
};

const completeTutorial = async (req, res) => {
  try {
    const Account = getAccountModel(req.user.accountType);
    const account = await Account.findByIdAndUpdate(
      req.user._id,
      { $set: { tutorialCompletedAt: new Date() } },
      { new: true, projection: { tutorialCompletedAt: 1 } }
    ).lean();
    if (!account) {
      return res.status(404).json({ success: false, message: "Account not found." });
    }

    return res.status(200).json({
      success: true,
      data: { completedAt: account.tutorialCompletedAt },
    });
  } catch (error) {
    console.error("Complete Tutorial Error:", error);
    return res.status(500).json({ success: false, message: "Unable to save tutorial progress." });
  }
};

module.exports = { getTutorialStatus, completeTutorial };
