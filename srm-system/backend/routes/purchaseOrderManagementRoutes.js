const express = require("express");
const router = express.Router();

const {
  getAllPurchaseOrders,
  getPurchaseOrderById,
  updatePurchaseOrderStatus,
  getApprovedRFQsForPO,
  createPOFromApprovedRFQ,
  getSupplierProfileForPO,
} = require("../controllers/purchaseOrderManagementController");

console.log("PURCHASE ORDER MANAGEMENT ROUTES LOADED");

// Test route
router.get("/test", (req, res) => {
  res.json({
    success: true,
    message: "Purchase Order Management API is working.",
  });
});

// Approved RFQs available for PO generation
router.get("/approved-rfqs", getApprovedRFQsForPO);

// Generate PO from an approved RFQ
router.post("/from-approved-rfq/:approvalId", createPOFromApprovedRFQ);

// Supplier profile opened from PO
router.get("/suppliers/:supplierId", getSupplierProfileForPO);

// All purchase orders
router.get("/", getAllPurchaseOrders);

// Update PO status
router.patch("/:id/status", updatePurchaseOrderStatus);

// Individual PO details
router.get("/:id", getPurchaseOrderById);

module.exports = router;
