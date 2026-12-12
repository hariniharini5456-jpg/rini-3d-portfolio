const express = require("express");
const router = express.Router();

const {
  getTransactionHistory,
} = require("../controllers/transactionHistoryController");

router.get("/", getTransactionHistory);

module.exports = router;
