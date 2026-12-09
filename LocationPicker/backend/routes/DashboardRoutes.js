const express = require("express");
const router = express.Router();
const db = require("../database");

router.get("/counts", (req, res) => {
  const sql = `
    SELECT
      (SELECT COUNT(*) FROM countries) AS totalCountries,
      (SELECT COUNT(*) FROM states) AS totalStates,
      (SELECT COUNT(*) FROM districts) AS totalDistricts
  `;

  db.query(sql, (err, result) => {
    if (err) {
      console.error("Dashboard count error:", err);
      return res.status(500).json({ error: "Unable to fetch counts" });
    }

    res.json(result[0]);
  });
});

module.exports = router;
