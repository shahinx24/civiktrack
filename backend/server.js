const express = require("express");
const cors = require("cors");
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const otpDelivery = require("./src/services/otpDelivery");
otpDelivery.assertDevelopmentModeAllowed();

const connectDB = require("./src/config/db");

// Routes
const authRoutes = require("./src/routes/authRoutes");
const adminDashboardRoutes = require("./src/routes/adminDashboardRoutes");
const adminOfficialRoutes = require("./src/routes/adminOfficialRoutes");
const adminUserRoutes = require("./src/routes/adminUserRoutes");
const adminMasterDataRoutes = require("./src/routes/adminMasterDataRoutes");
const officialRoutes = require("./src/routes/officialRoutes");
const authorizedRoutes = require("./src/routes/authorizedRoutes");
const masterDataRoutes = require("./src/routes/masterDataRoutes");
const issueRoutes = require("./src/routes/issueRoutes");
const notificationRoutes = require("./src/routes/notificationRoutes");
const publicRoutes = require("./src/routes/publicRoutes");

const app = express();

// MIDDLEWARES
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:3000",
  credentials: true,
}));

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// HEALTH CHECK
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "CivicTrack API is running!",
  });
});

// COMMON AUTH ROUTES
app.use("/api/auth", authRoutes);

// ADMIN DASHBOARD ROUTES
app.use("/api/admin/dashboard", adminDashboardRoutes);

// ADMIN OFFICIAL ROUTES
app.use("/api/admin/officials", adminOfficialRoutes);

// ADMIN USER MANAGEMENT ROUTES
app.use("/api/admin/users", adminUserRoutes);

// ADMIN MASTER DATA AND AUDIT LOG ROUTES
app.use("/api/admin", adminMasterDataRoutes);

// MLA OFFICIAL ROUTES
app.use("/api/official", officialRoutes);
app.use("/api/authorized", authorizedRoutes);

// RESIDENT ISSUE AND NOTIFICATION ROUTES
app.use("/api/issues", issueRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/public", publicRoutes);

// PUBLIC READ-ONLY MASTER DATA
app.use("/api", masterDataRoutes);

// HANDLE UNKNOWN ROUTES
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found",
  });
});

// GLOBAL ERROR HANDLER
app.use((err, req, res, next) => {
  console.error("Server Error:", err);

  res.status(err.status || 500).json({
    success: false,
    message:
      err.status && err.status < 500
        ? err.message
        : "Internal server error",
  });
});

// START SERVER AFTER DATABASE CONNECTION
const startServer = async () => {
  try {
    await connectDB();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`CivicTrack server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

startServer();
