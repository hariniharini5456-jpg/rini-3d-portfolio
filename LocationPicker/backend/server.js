const express = require("express");
const cors = require("cors");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Debug Route
app.get("/debug-route", (req, res) => {
  res.send("CORRECT SERVER FILE IS RUNNING!");
});

// Import Routes
const stateRoutes = require("./routes/stateRoutes");
const countryRoutes = require("./routes/countryRoutes");
const districtRoutes = require("./routes/districtRoutes");
const dashboardRoutes = require("./routes/DashboardRoutes");
const employeeRoutes = require("./routes/employeeRoutes");
const exitRoutes = require("./routes/exitRoutes");

// Register API Routes
app.use("/api/states", stateRoutes);
app.use("/api/countries", countryRoutes);
app.use("/api/districts", districtRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/exits", exitRoutes);

// Home Route
app.get("/", (req, res) => {
  res.send("LocationPicker Backend Running!");
});

// Test Employee Route
app.get("/test-employee", (req, res) => {
  res.send("Employee route is working!");
});

// Test Countries Route
app.get("/test-countries", (req, res) => {
  res.json({
    success: true,
    message: "Countries API is working!",
  });
});

// 404 Handler
app.use((req, res) => {
  console.log("Requested URL:", req.originalUrl);

  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Error Handler
app.use((err, req, res, next) => {
  console.error("Server Error:", err.stack);

  res.status(500).json({
    success: false,
    message: "Internal Server Error",
    error: err.message,
  });
});

// Start Server
const PORT = 5000;

const server = app.listen(PORT, "127.0.0.1", () => {
  console.log("LocationPicker Backend LIVE!");
  console.log("URL: http://127.0.0.1:5000");
});

server.on("error", (err) => {
  console.error("SERVER ERROR:", err.message);
});
