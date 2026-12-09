const express = require("express");
const router = express.Router();
const db = require("../database");

// GET: Dashboard statistics
router.get("/stats", (req, res) => {
  const sql = `
    SELECT
      (SELECT COUNT(*) FROM countries) AS totalCountries,
      (SELECT COUNT(*) FROM states) AS totalStates,
      (SELECT country_name
       FROM countries
       ORDER BY id DESC
       LIMIT 1) AS lastAddedCountry
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return res.status(500).json({ message: err.message });
    }

    res.json(results[0]);
  });
});

// GET: Fetch all saved countries
router.get("/", (req, res) => {
  db.query("SELECT * FROM countries ORDER BY id DESC", (err, results) => {
    if (err) {
      return res.status(500).json({ message: err.message });
    }

    res.json(results);
  });
});

// POST: Save a new country
router.post("/", (req, res) => {
  const { country_name, country_code } = req.body;

  if (!country_name?.trim() || !/^[A-Za-z]{2}$/.test(country_code || "")) {
    return res.status(400).json({
      message: "Invalid country name or code",
    });
  }

  const sql =
    "INSERT INTO countries (country_name, country_code) VALUES (?, ?)";

  db.query(
    sql,
    [country_name.trim(), country_code.toUpperCase()],
    (err, result) => {
      if (err) {
        return res.status(500).json({ message: err.message });
      }

      res.status(201).json({
        message: "Country saved successfully",
        id: result.insertId,
      });
    },
  );
});

module.exports = router;
