const express = require("express");
const router = express.Router();

const {
  getOutstandingInvoices,
  getPayments,
  createPayment,
  updatePayment,
  deletePayment,
} = require("../controllers/supplierPaymentController");

router.get("/invoices", getOutstandingInvoices);

router.get("/", getPayments);

router.post("/", createPayment);

router.put("/:id", updatePayment);

router.delete("/:id", deletePayment);

module.exports = router;
