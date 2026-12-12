const express = require("express");
const router = express.Router();

const {
  getStaffOverviewStats,
} = require("../controllers/staffOverviewController");

router.get("/stats", getStaffOverviewStats);

module.exports = router;
