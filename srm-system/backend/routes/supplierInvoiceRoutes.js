const express = require("express");
const router = express.Router();

const {
  getInvoiceOptions,
  getGRNItems,
  getInvoices,
  createInvoice,
  updateInvoice,
  deleteInvoice,
} = require("../controllers/supplierInvoiceController");

router.get("/options", getInvoiceOptions);
router.get("/grn/:grnId/items", getGRNItems);
router.get("/", getInvoices);
router.post("/", createInvoice);
router.put("/:id", updateInvoice);
router.delete("/:id", deleteInvoice);

module.exports = router;
