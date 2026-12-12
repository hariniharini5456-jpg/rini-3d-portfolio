const express = require("express");
const router = express.Router();
const {
  downloadNegotiationPDF,
  emailNegotiationPDF,
} = require("../controllers/rfqNegotiationDocumentController");
const {
  getApprovedRequisitions,
  getAllRFQs,
  getRFQById,
  createRFQ,
  sendRFQ,
  getRFQSuppliers,
  getRFQQuotations,
  addQuotation,
  addNegotiation,
  submitRecommendation,
  updateApproval,
  getRFQHistory,
  getPendingRFQApprovals,
  getApprovedRFQRecommendations,
} = require("../controllers/rfqController");

// ==========================================
// RFQ APPROVAL ROUTES
// ==========================================

router.get("/approvals/pending", getPendingRFQApprovals);
router.get("/approvals/approved", getApprovedRFQRecommendations);
router.patch("/:id/approval", updateApproval);
// NEGOTIATION PDF
router.get("/:id/negotiations/:negotiationId/pdf", downloadNegotiationPDF);

// SEND NEGOTIATION PDF EMAIL
router.post("/:id/negotiations/:negotiationId/email", emailNegotiationPDF);

// ==========================================
// RFQ HISTORY
// ==========================================

router.get("/history", getRFQHistory);

// ==========================================
// PURCHASE REQUISITIONS
// ==========================================

router.get("/approved-requisitions", getApprovedRequisitions);

// ==========================================
// RFQ MAIN ROUTES
// ==========================================

router.get("/", getAllRFQs);
router.post("/", createRFQ);
router.get("/:id", getRFQById);

// ==========================================
// SUPPLIER INVITATIONS
// ==========================================

router.post("/:id/send", sendRFQ);
router.get("/:id/suppliers", getRFQSuppliers);

// ==========================================
// QUOTATIONS
// ==========================================

router.get("/:id/quotations", getRFQQuotations);
router.post("/:id/quotations", addQuotation);

// ==========================================
// NEGOTIATIONS
// ==========================================

router.post("/:id/negotiations", addNegotiation);

// ==========================================
// SUPPLIER RECOMMENDATION
// ==========================================

router.post("/:id/recommendation", submitRecommendation);

module.exports = router;
