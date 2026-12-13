require("dotenv").config();

const express = require("express");
const cors = require("cors");
const db = require("./config/db");

const app = express();

// ======================================================
// MIDDLEWARE
// ======================================================

const allowedOrigins = [
  "http://127.0.0.1:5176",
  "http://localhost:5176",
  "https://srmsyste.netlify.app",
  "https://srm-system-frontend.vercel.app",
  "https://srm-system-frontend-bf4yin7fq-hariniharini5456-jpg.vercel.app",
];

app.use((req, res, next) => {
  const origin = req.headers.origin;
  console.log("CORS ORIGIN RECEIVED:", origin);

  if (
    origin &&
    (allowedOrigins.includes(origin) ||
      /^https:\/\/srm-system-frontend.*\.vercel\.app$/i.test(origin))
  ) {
    res.header("Access-Control-Allow-Origin", origin);
    res.header("Access-Control-Allow-Credentials", "true");
    res.header(
      "Access-Control-Allow-Methods",
      "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    );
    res.header("Access-Control-Allow-Headers", "Content-Type,Authorization");
  }

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }

  next();
});

console.log("SERVER FILE STARTED");

// ======================================================
// IMPORT ROUTES
// ======================================================

const authRoutes = require("./routes/authRoutes");
const staffRoutes = require("./routes/staffRoutes");
const settingsRoutes = require("./routes/settingsRoutes");
const supplierRoutes = require("./routes/supplierRoutes");
const purchaseRequisitionRoutes = require("./routes/purchaseRequisitionRoutes");
const rfqRoutes = require("./routes/rfqRoutes");
const orderTrackingRoutes = require("./routes/orderTrackingRoutes");
const purchaseOverviewRoutes = require("./routes/purchaseOverviewRoutes");
const transactionHistoryRoutes = require("./routes/transactionHistoryRoutes");
const purchaseOrderManagementRoutes = require("./routes/purchaseOrderManagementRoutes");
const grnRoutes = require("./routes/grnRoutes");
const supplierInvoiceRoutes = require("./routes/supplierInvoiceRoutes");
const supplierPaymentRoutes = require("./routes/supplierPaymentRoutes");
const staffOverviewRoutes = require("./routes/staffOverviewRoutes");
const inventoryRoutes = require("./routes/inventoryRoutes");
// ======================================================
// ROUTE DEBUG
// ======================================================

console.log("\n========== ROUTE DEBUG ==========");

const routes = {
  authRoutes,
  staffRoutes,
  settingsRoutes,
  supplierRoutes,
  purchaseRequisitionRoutes,
  rfqRoutes,
  orderTrackingRoutes,
  purchaseOverviewRoutes,
  purchaseOrderManagementRoutes,
  grnRoutes,
  supplierInvoiceRoutes,
  supplierPaymentRoutes,
  transactionHistoryRoutes,
  staffOverviewRoutes,
};

for (const [name, route] of Object.entries(routes)) {
  console.log(name, "=>", typeof route);

  if (typeof route !== "function") {
    console.error("INVALID ROUTE:", name);
    process.exit(1);
  }
}

console.log("=================================\n");

// ======================================================
// REGISTER ALL ROUTES - ONLY ONCE
// ======================================================

const routeList = [
  ["/api/auth", authRoutes],
  ["/api/settings", settingsRoutes],
  ["/api/suppliers", supplierRoutes],
  ["/api/purchase-requisitions", purchaseRequisitionRoutes],
  ["/api/rfqs", rfqRoutes],
  ["/api/purchase-overview", purchaseOverviewRoutes],
  ["/api/purchase-orders", purchaseOrderManagementRoutes],
  ["/api/order-tracking", orderTrackingRoutes],
  ["/api/grn", grnRoutes],
  ["/api/supplier-invoices", supplierInvoiceRoutes],
  ["/api/supplier-payments", supplierPaymentRoutes],
  ["/api/transaction-history", transactionHistoryRoutes],
  ["/api/staff/overview", staffOverviewRoutes],
  ["/api/staff", staffRoutes],
];

for (const [path, route] of routeList) {
  app.use(path, route);
  console.log("Registered:", path);
}

app.use("/api/inventory", inventoryRoutes);
console.log("Registered: /api/inventory");

// ======================================================
// HEALTH CHECK
// ======================================================

app.get("/api/health", async (req, res) => {
  try {
    await db.query("SELECT 1");

    res.json({
      success: true,
      server: "Connected",
      database: "Connected",
      databaseName: process.env.DB_NAME,
    });
  } catch (error) {
    console.error("Database Error:", error.message);

    res.status(500).json({
      success: false,
      server: "Connected",
      database: "Disconnected",
      error: error.message,
    });
  }
});

// ======================================================
// SERVER START
// ======================================================

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log("\n================================");
  console.log("       SRM SYSTEM BACKEND       ");
  console.log("================================");
  console.log(`Server running on port ${PORT}`);
  console.log(`Health: http://localhost:${PORT}/api/health`);
  console.log("================================\n");
});
