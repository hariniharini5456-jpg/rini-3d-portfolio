const express = require("express");
const router = express.Router();

const {
  getAllRequisitions,
  getRequisitionById,
  createRequisition,
  updateRequisition,
  cancelRequisition,
  updateApprovalStatus,
  deleteRequisition,
  getElectronicsCategories,
} = require("../controllers/purchaseRequisitionController");

// Get all electronics categories
router.get("/categories", getElectronicsCategories);

// Get all purchase requisitions
router.get("/", getAllRequisitions);

// Get one purchase requisition
router.get("/:id", getRequisitionById);

// Create new purchase requisition
router.post("/", createRequisition);

// Update purchase requisition
router.put("/:id", updateRequisition);

// Cancel purchase requisition
router.patch("/:id/cancel", cancelRequisition);

// Update approval status
router.patch("/:id/approval", updateApprovalStatus);

// Delete draft purchase requisition
router.delete("/:id", deleteRequisition);

module.exports = router;
