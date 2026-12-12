const express = require("express");
const router = express.Router();

const {
  getEligiblePurchaseOrders,
  getAllGRNs,
  getGRNById,
  createGRN,
  updateGRN,
  deleteGRN,
} = require("../controllers/grnController");

// Load eligible purchase orders for the GRN form
router.get("/eligible-pos", getEligiblePurchaseOrders);

// Get all GRN records
router.get("/", getAllGRNs);

// Create a GRN
router.post("/", createGRN);

// Get one GRN
router.get("/:id", getGRNById);

// Update a GRN
router.put("/:id", updateGRN);

// Delete a GRN
router.delete("/:id", deleteGRN);

module.exports = router;
