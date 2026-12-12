const express = require("express");
const router = express.Router();

const {
  getEligiblePurchaseOrders,
  getAllTracking,
  getTrackingById,
  createTracking,
  updateTracking,
  getTrackingHistory,
  deleteTracking,
} = require("../controllers/orderTrackingController");

// Purchase orders available for tracking
router.get("/eligible-pos", getEligiblePurchaseOrders);

// Shipment records
router.get("/", getAllTracking);
router.post("/", createTracking);

// Individual shipment
router.get("/:id", getTrackingById);
router.patch("/:id", updateTracking);
router.delete("/:id", deleteTracking);

// Shipment history
router.get("/:id/history", getTrackingHistory);

module.exports = router;
