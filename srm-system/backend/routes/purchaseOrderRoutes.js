const express = require("express");
const router = express.Router();

const {
  getAllPurchaseOrders,
  getPurchaseOrderById,
  createPurchaseOrder,
  updatePurchaseOrderStatus,
  getApprovedRFQsForPO,
  createPOFromApprovedRFQ,
} = require("../controllers/purchaseOrderController");

console.log("PURCHASE ORDER ROUTES LOADED");

// Test route
router.get("/test", (req, res) => {
  res.json({
    success: true,
    message: "Purchase Order routes are working",
  });
});

// Approved RFQ recommendations
router.get("/approved-rfqs", getApprovedRFQsForPO);

// Generate PO
router.post("/from-approved-rfq/:approvalId", createPOFromApprovedRFQ);

// Existing routes
router.get("/", getAllPurchaseOrders);
router.post("/", createPurchaseOrder);
router.patch("/:id/status", updatePurchaseOrderStatus);
router.get("/:id", getPurchaseOrderById);

module.exports = router;
