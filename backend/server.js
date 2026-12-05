const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./src/config/db");

// Routes
const authRoutes = require("./src/routes/authRoutes");
const adminRoutes = require("./src/routes/adminRoutes");
const adminDashboardRoutes = require("./src/routes/adminDashboardRoutes");
const adminOfficialRoutes = require("./src/routes/adminOfficialRoutes");
const userAuthRoutes = require("./src/routes/userAuthRoutes");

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

// TEMPORARY OLD AUTH ROUTES
// Remove after common authentication migration and testing
app.use("/api/admin", adminRoutes);
app.use("/api/users", userAuthRoutes);

// ADMIN DASHBOARD ROUTES
app.use("/api/admin/dashboard", adminDashboardRoutes);

// ADMIN OFFICIAL ROUTES
app.use("/api/admin/officials", adminOfficialRoutes);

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
