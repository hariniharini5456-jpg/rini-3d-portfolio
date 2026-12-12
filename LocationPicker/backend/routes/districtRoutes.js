const express = require("express");
const router = express.Router();
const db = require("../database");

// ========================================
// GET ALL COUNTRIES
// ========================================

router.get("/countries", (req, res) => {
  const sql = `
    SELECT id, country_name, country_code
    FROM countries
    ORDER BY country_name ASC
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return res.status(500).json({
        message: err.message,
      });
    }

    res.json(results);
  });
});

// ========================================
// GET STATES BASED ON COUNTRY
// ========================================

router.get("/states", (req, res) => {
  const { country_id } = req.query;

  if (!country_id) {
    return res.status(400).json({
      message: "Please select a country",
    });
  }

  const sql = `
    SELECT state_id, state_name, state_code, country_id
    FROM states
    WHERE country_id = ?
    ORDER BY state_name ASC
  `;

  db.query(sql, [country_id], (err, results) => {
    if (err) {
      return res.status(500).json({
        message: err.message,
      });
    }

    res.json(results);
  });
});

// ========================================
// GET DISTRICTS
// ========================================

router.get("/", (req, res) => {
  const { state_id, search } = req.query;

  let sql = `
    SELECT
      d.district_id,
      d.district_name,
      d.district_code,
      d.state_id,
      s.state_name,
      c.id AS country_id,
      c.country_name
    FROM districts d
    JOIN states s ON d.state_id = s.state_id
    JOIN countries c ON s.country_id = c.id
    WHERE 1 = 1
  `;

  const values = [];

  if (state_id) {
    sql += " AND d.state_id = ?";
    values.push(state_id);
  }

  if (search) {
    sql += `
      AND (
        d.district_name LIKE ?
        OR d.district_code LIKE ?
      )
    `;

    values.push(`%${search}%`, `%${search}%`);
  }

  sql += " ORDER BY d.district_name ASC";

  db.query(sql, values, (err, results) => {
    if (err) {
      return res.status(500).json({
        message: err.message,
      });
    }

    res.json(results);
  });
});

// ========================================
// ADD DISTRICT
// ========================================

router.post("/", (req, res) => {
  const { district_name, district_code, state_id } = req.body;

  if (!district_name?.trim() || !district_code?.trim() || !state_id) {
    return res.status(400).json({
      message: "Please fill all district details",
    });
  }

  const sql = `
    INSERT INTO districts
    (district_name, district_code, state_id)
    VALUES (?, ?, ?)
  `;

  db.query(
    sql,
    [district_name.trim(), district_code.trim().toUpperCase(), state_id],
    (err, result) => {
      if (err) {
        if (err.code === "ER_DUP_ENTRY") {
          return res.status(409).json({
            message: "This district already exists under this state",
          });
        }

        return res.status(500).json({
          message: err.message,
        });
      }

      res.status(201).json({
        message: "District saved successfully",
        district_id: result.insertId,
      });
    },
  );
});

// ========================================
// DELETE DISTRICT
// ========================================

router.delete("/:id", (req, res) => {
  const { id } = req.params;

  if (!/^\d+$/.test(id) || Number(id) <= 0) {
    return res.status(400).json({
      message: "Invalid district ID",
    });
  }

  const sql = `
    DELETE FROM districts
    WHERE district_id = ?
  `;

  db.query(sql, [id], (err, result) => {
    if (err) {
      if (err.code === "ER_ROW_IS_REFERENCED_2") {
        return res.status(409).json({
          message:
            "Cannot delete this district because it is being used by another record.",
        });
      }

      return res.status(500).json({
        message: err.message,
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "District not found",
      });
    }

    res.json({
      message: "District deleted successfully",
      district_id: Number(id),
    });
  });
});

// ========================================
// EXPORT ROUTER
// ========================================

module.exports = router;

// ========================================
// UPDATE DISTRICT (PUT)
// ========================================

router.put("/:id", (req, res) => {
  const { id } = req.params;

  const { district_name, district_code, state_id } = req.body;

  // Check required fields
  if (!district_name?.trim() || !district_code?.trim() || !state_id) {
    return res.status(400).json({
      message: "Please fill all district details",
    });
  }

  const sql = `
    UPDATE districts
    SET district_name = ?,
        district_code = ?,
        state_id = ?
    WHERE district_id = ?
  `;

  db.query(
    sql,
    [district_name.trim(), district_code.trim().toUpperCase(), state_id, id],
    (err, result) => {
      if (err) {
        return res.status(500).json({
          message: err.message,
        });
      }

      if (result.affectedRows === 0) {
        return res.status(404).json({
          message: "District not found or no changes made",
        });
      }

      res.json({
        message: "District updated successfully",
      });
    },
  );
});
