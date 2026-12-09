const express = require("express");
const router = express.Router();
const db = require("../database");

// 1. Test API
router.get("/test", (req, res) => {
  res.json({
    success: true,
    message: "Country routes are working!",
  });
});

// 2. Country Statistics
router.get("/stats", (req, res) => {
  const sql = `
    SELECT
      (SELECT COUNT(*) FROM countries) AS totalCountries,
      (SELECT COUNT(*) FROM states) AS totalStates,
      (SELECT country_name FROM countries ORDER BY id DESC LIMIT 1) AS lastAddedCountry
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return res.status(500).json({ message: err.message });
    }

    res.json(results[0]);
  });
});

// 3. Get All Countries
router.get("/", (req, res) => {
  const sql = "SELECT * FROM countries ORDER BY id DESC";

  db.query(sql, (err, results) => {
    if (err) {
      return res.status(500).json({ message: err.message });
    }

    res.json(results);
  });
});

// 4. Add Country
router.post("/", (req, res) => {
  const { country_name, country_code } = req.body;

  if (!country_name?.trim() || !country_code?.trim()) {
    return res.status(400).json({
      success: false,
      message: "Country name and country code are required.",
    });
  }

  const sql = `
    INSERT INTO countries (country_name, country_code)
    VALUES (?, ?)
  `;

  db.query(
    sql,
    [country_name.trim(), country_code.trim().toUpperCase()],
    (err, result) => {
      if (err) {
        return res.status(500).json({ message: err.message });
      }

      res.status(201).json({
        success: true,
        message: "Country added successfully!",
        countryId: result.insertId,
      });
    },
  );
});

// 5. Update Country
router.put("/:id", (req, res) => {
  const { id } = req.params;
  const { country_name, country_code } = req.body;

  if (!country_name?.trim() || !country_code?.trim()) {
    return res.status(400).json({
      success: false,
      message: "Country name and code are required.",
    });
  }

  const sql = `
    UPDATE countries
    SET country_name = ?, country_code = ?
    WHERE id = ?
  `;

  db.query(
    sql,
    [country_name.trim(), country_code.trim().toUpperCase(), id],
    (err, result) => {
      if (err) {
        return res.status(500).json({ message: err.message });
      }

      if (result.affectedRows === 0) {
        return res.status(404).json({
          message: "Country not found.",
        });
      }

      res.json({
        success: true,
        message: "Country updated successfully!",
      });
    },
  );
});

// 6. Delete Country
router.delete("/:id", (req, res) => {
  const { id } = req.params;

  const sql = "DELETE FROM countries WHERE id = ?";

  db.query(sql, [id], (err, result) => {
    if (err) {
      return res.status(500).json({
        success: false,
        message:
          "Unable to delete country. Check whether states are linked to it.",
        error: err.message,
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Country not found.",
      });
    }

    res.json({
      success: true,
      message: "Country deleted successfully!",
    });
  });
});

module.exports = router;
