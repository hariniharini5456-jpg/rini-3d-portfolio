const express = require("express");
const router = express.Router();
const db = require("../database");

// ========================================
// GET: FETCH COUNTRIES
// ========================================

router.get("/countries", (req, res) => {
  const sql = `
    SELECT id, country_name, country_code
    FROM countries
    ORDER BY country_name ASC
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return res.status(500).json({ message: err.message });
    }

    res.json(results);
  });
});

// ========================================
// GET: SEARCH STATES
// ========================================

router.get("/", (req, res) => {
  const search = req.query.search || "";
  const countryId = req.query.country_id;

  if (!countryId) {
    return res.status(400).json({
      message: "Please select a country",
    });
  }

  const sql = `
    SELECT state_id, state_name, state_code, country_id
    FROM states
    WHERE country_id = ?
    AND (state_name LIKE ? OR state_code LIKE ?)
    ORDER BY state_name ASC
  `;

  const value = `%${search}%`;

  db.query(sql, [countryId, value, value], (err, results) => {
    if (err) {
      return res.status(500).json({ message: err.message });
    }

    res.json(results);
  });
});

// ========================================
// POST: ADD NEW STATE
// ========================================

router.post("/", (req, res) => {
  const { state_name, state_code, country_id } = req.body;

  if (!state_name?.trim() || !state_code?.trim() || !country_id) {
    return res.status(400).json({
      message: "Please fill all state details",
    });
  }

  const sql = `
    INSERT INTO states (state_name, state_code, country_id)
    VALUES (?, ?, ?)
  `;

  db.query(
    sql,
    [state_name.trim(), state_code.trim().toUpperCase(), country_id],
    (err, result) => {
      if (err) {
        if (err.code === "ER_DUP_ENTRY") {
          return res.status(409).json({
            message: "This state already exists under this country",
          });
        }

        return res.status(500).json({ message: err.message });
      }

      res.status(201).json({
        message: "State saved successfully",
        state_id: result.insertId,
      });
    },
  );
});

// ========================================
// PUT: UPDATE EXISTING STATE
// ========================================

router.put("/:id", (req, res) => {
  const { id } = req.params;
  const { state_name, state_code, country_id } = req.body;

  if (!/^\d+$/.test(id) || Number(id) <= 0) {
    return res.status(400).json({
      message: "Invalid state ID",
    });
  }

  if (!state_name?.trim() || !state_code?.trim() || !country_id) {
    return res.status(400).json({
      message: "Please fill all state details",
    });
  }

  const sql = `
    UPDATE states
    SET state_name = ?,
        state_code = ?,
        country_id = ?
    WHERE state_id = ?
  `;

  db.query(
    sql,
    [state_name.trim(), state_code.trim().toUpperCase(), country_id, id],
    (err, result) => {
      if (err) {
        if (err.code === "ER_DUP_ENTRY") {
          return res.status(409).json({
            message: "This state already exists under this country",
          });
        }

        return res.status(500).json({ message: err.message });
      }

      if (result.affectedRows === 0) {
        return db.query(
          "SELECT state_id FROM states WHERE state_id = ?",
          [id],
          (checkError, rows) => {
            if (checkError) {
              return res.status(500).json({
                message: checkError.message,
              });
            }

            if (rows.length === 0) {
              return res.status(404).json({
                message: "State not found",
              });
            }

            return res.json({
              message: "No changes were made",
            });
          },
        );
      }

      res.json({
        message: "State updated successfully",
      });
    },
  );
});

// ========================================
// DELETE: REMOVE STATE
// ========================================

router.delete("/:id", (req, res) => {
  const { id } = req.params;

  if (!/^\d+$/.test(id) || Number(id) <= 0) {
    return res.status(400).json({
      message: "Invalid state ID",
    });
  }

  const sql = `
    DELETE FROM states
    WHERE state_id = ?
  `;

  db.query(sql, [id], (err, result) => {
    if (err) {
      if (err.code === "ER_ROW_IS_REFERENCED_2") {
        return res.status(409).json({
          message:
            "Cannot delete this state because districts are linked to it.",
        });
      }

      return res.status(500).json({
        message: err.message,
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "State not found",
      });
    }

    res.json({
      message: "State deleted successfully",
      state_id: Number(id),
    });
  });
});

module.exports = router;
