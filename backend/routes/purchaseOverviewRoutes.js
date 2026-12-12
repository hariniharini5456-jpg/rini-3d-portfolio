const express = require("express");
const router = express.Router();

const {
  getDashboardOverview,
  getOverviewRequisitions,
  getPurchaseHistory,
  getSupplierDetails,
} = require("../controllers/purchaseOverviewController");

router.get("/", getDashboardOverview);
router.get("/requisitions", getOverviewRequisitions);
router.get("/history", getPurchaseHistory);
router.get("/suppliers/:id", getSupplierDetails);

module.exports = router;
