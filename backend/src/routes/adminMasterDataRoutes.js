const express = require("express");
const {
  getAdminMasterData,
  getAdminMasterDataById,
  createAdminMasterData,
  updateAdminMasterData,
  deactivateAdminMasterData,
  getAdminAuditLogs,
} = require("../controllers/adminMasterDataController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();
const resources = [
  "constituencies",
  "local-bodies",
  "areas",
  "departments",
  "categories",
];

router.use(protect, authorizeRoles("admin"));

router.get("/audit-logs", getAdminAuditLogs);

resources.forEach((resource) => {
  router.get(`/${resource}`, (req, res) =>
    getAdminMasterData(req, res, resource)
  );
  router.post(`/${resource}`, (req, res) =>
    createAdminMasterData(req, res, resource)
  );
  router.get(`/${resource}/:id`, (req, res) =>
    getAdminMasterDataById(req, res, resource)
  );
  router.patch(`/${resource}/:id`, (req, res) =>
    updateAdminMasterData(req, res, resource)
  );
  router.delete(`/${resource}/:id`, (req, res) =>
    deactivateAdminMasterData(req, res, resource)
  );
});

module.exports = router;
