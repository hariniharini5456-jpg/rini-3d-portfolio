const express = require("express");
const router = express.Router();
const db = require("../database");

// ======================================
// TEST API
// ======================================
router.get("/test", (req, res) => {
  res.json({
    message: "Employee API working successfully!",
  });
});

// ======================================
// GET COUNTRIES
// ======================================
router.get("/countries", (req, res) => {
  const sql = `
    SELECT id, country_name
    FROM countries
    ORDER BY country_name ASC
  `;

  db.query(sql, (err, result) => {
    if (err) {
      console.error("Country Error:", err);
      return res.status(500).json({
        message: "Failed to fetch countries",
      });
    }

    res.json(result);
  });
});

// ======================================
// GET STATES
// ======================================
router.get("/states/:countryId", (req, res) => {
  const sql = `
    SELECT state_id, state_name
    FROM states
    WHERE country_id = ?
    ORDER BY state_name ASC
  `;

  db.query(sql, [req.params.countryId], (err, result) => {
    if (err) {
      console.error("State Error:", err);
      return res.status(500).json({
        message: "Failed to fetch states",
      });
    }

    res.json(result);
  });
});

// ======================================
// GET DISTRICTS
// ======================================
router.get("/districts/:stateId", (req, res) => {
  const sql = `
    SELECT district_id, district_name
    FROM districts
    WHERE state_id = ?
    ORDER BY district_name ASC
  `;

  db.query(sql, [req.params.stateId], (err, result) => {
    if (err) {
      console.error("District Error:", err);
      return res.status(500).json({
        message: "Failed to fetch districts",
      });
    }

    res.json(result);
  });
});

// ======================================
// ADD EMPLOYEE
// ======================================
router.post("/add", (req, res) => {
  const {
    employee_name,
    email,
    mobile,
    gender,
    dob,
    country_id,
    state_id,
    district_id,
    address,
    pincode,
    designation,
    department,
    joining_date,
  } = req.body;

  // ======================================
  // EMPLOYEE DETAILS VALIDATION
  // ======================================

  const requiredFields = [
    employee_name,
    email,
    mobile,
    gender,
    dob,
    country_id,
    state_id,
    district_id,
    address,
    pincode,
    designation,
    department,
    joining_date,
  ];

  const missingField = requiredFields.some(
    (value) =>
      value === undefined || value === null || String(value).trim() === "",
  );

  if (missingField) {
    return res.status(400).json({
      message: "Please fill all required employee details.",
    });
  }

  // ======================================
  // SALARY - COMPLETELY OPTIONAL
  // ======================================

  const salaryData =
    req.body.salary && typeof req.body.salary === "object"
      ? req.body.salary
      : req.body;

  const salaryFields = [
    "basic_salary",
    "hra",
    "conveyance",
    "medical_allowance",
    "special_allowance",
    "performance_bonus",
    "employee_pf",
    "employee_esi",
    "professional_tax",
    "tds",
    "other_deductions",
    "employer_pf",
    "employer_esi",
    "gratuity",
  ];

  const amounts = {};

  salaryFields.forEach((field) => {
    const value = salaryData[field];

    // Empty salary automatically becomes zero
    const amount =
      value === undefined || value === null || value === "" ? 0 : Number(value);

    if (!Number.isFinite(amount) || amount < 0) {
      return;
    }

    amounts[field] = amount;
  });

  // Ensure all missing fields are zero
  salaryFields.forEach((field) => {
    if (amounts[field] === undefined) {
      amounts[field] = 0;
    }
  });

  // ======================================
  // SALARY CALCULATIONS
  // ======================================

  const gross_salary =
    amounts.basic_salary +
    amounts.hra +
    amounts.conveyance +
    amounts.medical_allowance +
    amounts.special_allowance +
    amounts.performance_bonus;

  const total_deductions =
    amounts.employee_pf +
    amounts.employee_esi +
    amounts.professional_tax +
    amounts.tds +
    amounts.other_deductions;

  const net_salary = gross_salary - total_deductions;

  const annual_ctc =
    (gross_salary +
      amounts.employer_pf +
      amounts.employer_esi +
      amounts.gratuity) *
    12;

  // ======================================
  // CHECK COUNTRY, STATE AND DISTRICT
  // ======================================

  const checkLocation = `
    SELECT d.district_id
    FROM districts d
    INNER JOIN states s
      ON d.state_id = s.state_id
    WHERE d.district_id = ?
      AND s.state_id = ?
      AND s.country_id = ?
  `;

  db.query(
    checkLocation,
    [district_id, state_id, country_id],
    (err, locationResult) => {
      if (err) {
        console.error("Location Error:", err);

        return res.status(500).json({
          message: "Location validation failed",
          error: err.message,
        });
      }

      if (locationResult.length === 0) {
        return res.status(400).json({
          message: "Invalid Country, State or District.",
        });
      }

      // ======================================
      // INSERT EMPLOYEE
      // ======================================

      const insertSQL = `
        INSERT INTO employees (
          employee_name,
          email,
          mobile,
          gender,
          dob,
          country_id,
          state_id,
          district_id,
          address,
          pincode,
          designation,
          department,
          joining_date,
          salary,
          basic_salary,
          hra,
          conveyance,
          medical_allowance,
          special_allowance,
          performance_bonus,
          employee_pf,
          employee_esi,
          professional_tax,
          tds,
          other_deductions,
          employer_pf,
          employer_esi,
          gratuity,
          gross_salary,
          total_deductions,
          net_salary,
          annual_ctc
        )
        VALUES (${Array(32).fill("?").join(", ")})
      `;

      const values = [
        employee_name.trim(),
        email.trim(),
        mobile.trim(),
        gender,
        dob,
        country_id,
        state_id,
        district_id,
        address.trim(),
        pincode.trim(),
        designation.trim(),
        department,
        joining_date,
        net_salary,

        amounts.basic_salary,
        amounts.hra,
        amounts.conveyance,
        amounts.medical_allowance,
        amounts.special_allowance,
        amounts.performance_bonus,

        amounts.employee_pf,
        amounts.employee_esi,
        amounts.professional_tax,
        amounts.tds,
        amounts.other_deductions,

        amounts.employer_pf,
        amounts.employer_esi,
        amounts.gratuity,

        gross_salary,
        total_deductions,
        net_salary,
        annual_ctc,
      ];

      db.query(insertSQL, values, (err, result) => {
        if (err) {
          console.error("Employee Insert Error:", err);

          if (err.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
              message: "This email is already registered.",
            });
          }

          return res.status(500).json({
            message: "Failed to save employee.",
            error: err.message,
          });
        }

        console.log("Employee Saved Successfully:", result.insertId);

        return res.status(201).json({
          message: "Employee registered successfully!",
          employee_id: result.insertId,

          salary_summary: {
            gross_salary,
            total_deductions,
            net_salary,
            annual_ctc,
          },
        });
      });
    },
  );
});

// GET all employee details
router.get("/list", (req, res) => {
  const sql = `
    SELECT
      e.*,
      c.country_name,
      s.state_name,
      d.district_name
    FROM employees e
    LEFT JOIN countries c ON e.country_id = c.id
    LEFT JOIN states s ON e.state_id = s.state_id
    LEFT JOIN districts d ON e.district_id = d.district_id
    ORDER BY e.employee_id DESC
  `;

  db.query(sql, (err, results) => {
    if (err) {
      console.error("Employee List Error:", err);
      return res.status(500).json({
        message: "Failed to fetch employee details",
        error: err.message,
      });
    }

    res.status(200).json(results);
  });
});

// ======================================
// UPDATE EMPLOYEE
// ======================================
router.put("/update/:id", (req, res) => {
  const employeeId = req.params.id;

  const {
    employee_name,
    email,
    mobile,
    gender,
    dob,
    country_id,
    state_id,
    district_id,
    address,
    pincode,
    designation,
    department,
    joining_date,
  } = req.body;

  const requiredFields = [
    employee_name,
    email,
    mobile,
    gender,
    dob,
    country_id,
    state_id,
    district_id,
    address,
    pincode,
    designation,
    department,
    joining_date,
  ];

  if (
    requiredFields.some(
      (value) =>
        value === undefined || value === null || String(value).trim() === "",
    )
  ) {
    return res.status(400).json({
      message: "Please fill all required employee details.",
    });
  }

  const salaryData =
    req.body.salary && typeof req.body.salary === "object"
      ? req.body.salary
      : req.body;

  const salaryFields = [
    "basic_salary",
    "hra",
    "conveyance",
    "medical_allowance",
    "special_allowance",
    "performance_bonus",
    "employee_pf",
    "employee_esi",
    "professional_tax",
    "tds",
    "other_deductions",
    "employer_pf",
    "employer_esi",
    "gratuity",
  ];

  const amounts = {};

  for (const field of salaryFields) {
    const value = salaryData[field];
    const amount =
      value === undefined || value === null || value === "" ? 0 : Number(value);

    if (!Number.isFinite(amount) || amount < 0) {
      return res.status(400).json({
        message: `Invalid salary amount: ${field}`,
      });
    }

    amounts[field] = amount;
  }

  const gross_salary =
    amounts.basic_salary +
    amounts.hra +
    amounts.conveyance +
    amounts.medical_allowance +
    amounts.special_allowance +
    amounts.performance_bonus;

  const total_deductions =
    amounts.employee_pf +
    amounts.employee_esi +
    amounts.professional_tax +
    amounts.tds +
    amounts.other_deductions;

  const net_salary = gross_salary - total_deductions;

  if (net_salary < 0) {
    return res.status(400).json({
      message: "Deductions cannot exceed gross salary.",
    });
  }

  const annual_ctc =
    (gross_salary +
      amounts.employer_pf +
      amounts.employer_esi +
      amounts.gratuity) *
    12;

  const checkLocation = `
    SELECT d.district_id
    FROM districts d
    INNER JOIN states s ON d.state_id = s.state_id
    WHERE d.district_id = ?
      AND s.state_id = ?
      AND s.country_id = ?
  `;

  db.query(
    checkLocation,
    [district_id, state_id, country_id],
    (err, locationResult) => {
      if (err) {
        return res.status(500).json({
          message: "Location validation failed",
          error: err.message,
        });
      }

      if (locationResult.length === 0) {
        return res.status(400).json({
          message: "Invalid Country, State or District.",
        });
      }

      const updateSQL = `
        UPDATE employees SET
          employee_name = ?,
          email = ?,
          mobile = ?,
          gender = ?,
          dob = ?,
          country_id = ?,
          state_id = ?,
          district_id = ?,
          address = ?,
          pincode = ?,
          designation = ?,
          department = ?,
          joining_date = ?,
          salary = ?,
          basic_salary = ?,
          hra = ?,
          conveyance = ?,
          medical_allowance = ?,
          special_allowance = ?,
          performance_bonus = ?,
          employee_pf = ?,
          employee_esi = ?,
          professional_tax = ?,
          tds = ?,
          other_deductions = ?,
          employer_pf = ?,
          employer_esi = ?,
          gratuity = ?,
          gross_salary = ?,
          total_deductions = ?,
          net_salary = ?,
          annual_ctc = ?
        WHERE employee_id = ?
      `;

      const values = [
        employee_name.trim(),
        email.trim(),
        mobile.trim(),
        gender,
        dob,
        country_id,
        state_id,
        district_id,
        address.trim(),
        pincode.trim(),
        designation.trim(),
        department,
        joining_date,
        net_salary,
        ...salaryFields.map((field) => amounts[field]),
        gross_salary,
        total_deductions,
        net_salary,
        annual_ctc,
        employeeId,
      ];

      db.query(updateSQL, values, (err, result) => {
        if (err) {
          console.error("Employee Update Error:", err);

          return res.status(500).json({
            message: "Failed to update employee",
            error: err.message,
          });
        }

        if (result.affectedRows === 0) {
          return res.status(404).json({
            message: "Employee not found.",
          });
        }

        res.json({
          message: "Employee updated successfully!",
          employee_id: employeeId,
        });
      });
    },
  );
});

// ======================================
// DELETE EMPLOYEE
// ======================================
router.delete("/delete/:id", (req, res) => {
  const employeeId = req.params.id;

  const sql = `
    DELETE FROM employees
    WHERE employee_id = ?
  `;

  db.query(sql, [employeeId], (err, result) => {
    if (err) {
      console.error("Employee Delete Error:", err);

      return res.status(500).json({
        message: "Failed to delete employee",
        error: err.message,
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Employee not found.",
      });
    }

    res.json({
      message: "Employee deleted successfully!",
    });
  });
});
module.exports = router;
