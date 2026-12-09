const express = require("express");
const router = express.Router();
const db = require("../database");

// ======================================================
// HELPER: STANDARD DATABASE ERROR RESPONSE
// ======================================================
const databaseError = (res, message, err) => {
  console.error(message, err?.message || err);

  return res.status(500).json({
    success: false,
    message,
    error: err?.message || "Database error",
  });
};

// ======================================================
// HELPER: VALIDATE POSITIVE INTEGER ID
// ======================================================
const isValidId = (id) => {
  return Number.isInteger(Number(id)) && Number(id) > 0;
};

// ======================================================
// GET ALL EMPLOYEES FOR EXIT DROPDOWN
// ======================================================
router.get("/employees", (req, res) => {
  const sql = `
    SELECT
      employee_id,
      employee_name,
      department,
      designation,
      joining_date,
      email,
      mobile
    FROM employees
    ORDER BY employee_id DESC
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return databaseError(res, "Failed to fetch employees.", err);
    }

    return res.json(results);
  });
});

// ======================================================
// GET ALL EXIT RECORDS
// ======================================================
router.get("/list", (req, res) => {
  const sql = `
    SELECT
      x.exit_id,
      x.employee_id,
      e.employee_name,
      e.department,
      e.designation,
      e.joining_date,
      e.email,
      e.mobile,
      x.resignation_date,
      x.last_working_date,
      x.exit_type,
      x.reason,
      x.remarks,
      x.hr_comments,
      x.status,
      x.created_at
    FROM employee_exits x
    INNER JOIN employees e
      ON x.employee_id = e.employee_id
    ORDER BY x.exit_id DESC
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return databaseError(res, "Failed to fetch exit records.", err);
    }

    return res.json(results);
  });
});

// ======================================================
// GET PENDING HR APPROVALS
// ======================================================
router.get("/pending-approvals", (req, res) => {
  const sql = `
    SELECT
      x.exit_id,
      x.employee_id,
      e.employee_name,
      e.department,
      e.designation,
      e.joining_date,
      e.email,
      e.mobile,
      x.resignation_date,
      x.last_working_date,
      x.exit_type,
      x.reason,
      x.remarks,
      x.hr_comments,
      x.status,
      x.created_at
    FROM employee_exits x
    INNER JOIN employees e
      ON x.employee_id = e.employee_id
    WHERE x.status = 'Pending Approval'
    ORDER BY x.exit_id DESC
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return databaseError(res, "Failed to fetch pending approvals.", err);
    }

    return res.json(results);
  });
});

// ======================================================
// HR APPROVE OR REJECT
// Pending Approval -> Approved OR Rejected
// ======================================================
router.put("/approval/:id", (req, res) => {
  const exitId = Number(req.params.id);
  const { decision, hr_comments } = req.body || {};

  if (!isValidId(exitId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid exit ID.",
    });
  }

  if (!["Approved", "Rejected"].includes(decision)) {
    return res.status(400).json({
      success: false,
      message: "Decision must be Approved or Rejected.",
    });
  }

  const comments = typeof hr_comments === "string" ? hr_comments.trim() : "";

  if (decision === "Rejected" && !comments) {
    return res.status(400).json({
      success: false,
      message: "HR comments are required when rejecting.",
    });
  }

  const sql = `
    UPDATE employee_exits
    SET
      status = ?,
      hr_comments = ?
    WHERE exit_id = ?
      AND status = 'Pending Approval'
  `;

  db.query(sql, [decision, comments, exitId], (err, result) => {
    if (err) {
      return databaseError(res, "Failed to save HR decision.", err);
    }

    if (result.affectedRows === 0) {
      return res.status(409).json({
        success: false,
        message:
          "Exit record not found or resignation has already been reviewed.",
      });
    }

    return res.json({
      success: true,
      message: `Resignation ${decision.toLowerCase()} successfully!`,
      exit_id: exitId,
      status: decision,
      hr_comments: comments,
    });
  });
});

// ======================================================
// UPDATE EXIT WORKFLOW STATUS
//
// Approved -> Notice Period
// Notice Period -> Final Settlement
// Final Settlement -> Clearance
// Clearance -> Completed (automatic after all tasks approved)
// ======================================================
router.put("/status/:id", (req, res) => {
  const exitId = Number(req.params.id);

  // Accept either status or nextStatus from the frontend.
  const requestedStatus = req.body?.status ?? req.body?.nextStatus;

  const nextStatus =
    typeof requestedStatus === "string" ? requestedStatus.trim() : "";

  if (!isValidId(exitId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid exit ID.",
    });
  }

  const allowedTransitions = {
    Approved: "Notice Period",
    "Notice Period": "Final Settlement",
    "Final Settlement": "Clearance",
  };

  if (!Object.values(allowedTransitions).includes(nextStatus)) {
    return res.status(400).json({
      success: false,
      message: "Invalid requested exit status.",
      received_status: nextStatus || null,
      allowed_statuses: Object.values(allowedTransitions),
    });
  }

  // Find the current status first.
  db.query(
    `
      SELECT exit_id, status
      FROM employee_exits
      WHERE exit_id = ?
    `,
    [exitId],
    (err, rows) => {
      if (err) {
        return databaseError(res, "Unable to check exit status.", err);
      }

      if (!rows.length) {
        return res.status(404).json({
          success: false,
          message: "Exit record not found.",
        });
      }

      const currentStatus = String(rows[0].status || "").trim();
      const expectedNextStatus = allowedTransitions[currentStatus];

      // Validate the exact current -> next transition.
      if (expectedNextStatus !== nextStatus) {
        return res.status(409).json({
          success: false,
          message: "Invalid exit status transition.",
          current_status: currentStatus,
          requested_status: nextStatus,
          expected_status: expectedNextStatus || null,
        });
      }

      // Update normal workflow stages.
      const updateStatus = () => {
        db.query(
          `
            UPDATE employee_exits
            SET status = ?
            WHERE exit_id = ?
              AND status = ?
          `,
          [nextStatus, exitId, currentStatus],
          (updateError, result) => {
            if (updateError) {
              return databaseError(
                res,
                "Failed to update exit status.",
                updateError,
              );
            }

            if (result.affectedRows === 0) {
              return res.status(409).json({
                success: false,
                message: "The exit status changed. Refresh and try again.",
              });
            }

            return res.json({
              success: true,
              message: `Employee moved to ${nextStatus} successfully.`,
              exit_id: exitId,
              previous_status: currentStatus,
              status: nextStatus,
            });
          },
        );
      };

      // Entering Notice Period or Final Settlement.
      if (nextStatus !== "Clearance") {
        return updateStatus();
      }

      // Create department clearance tasks before moving to Clearance.
      const tasks = [
        ["IT", "Return laptop, ID card and disable system access"],
        ["Finance", "Verify outstanding dues, advances and reimbursements"],
        ["HR", "Complete exit documents and exit interview"],
        ["Administration", "Return access card, keys and other assets"],
        ["Manager", "Complete knowledge transfer and task handover"],
      ];

      // Check existing tasks to prevent duplicate records.
      db.query(
        `
          SELECT COUNT(*) AS total
          FROM exit_clearance
          WHERE exit_id = ?
        `,
        [exitId],
        (checkError, countRows) => {
          if (checkError) {
            return databaseError(
              res,
              "Unable to check clearance tasks.",
              checkError,
            );
          }

          const existingCount = Number(countRows[0]?.total || 0);

          const finishClearanceCreation = () => {
            updateStatus();
          };

          // If tasks already exist, do not insert duplicates.
          if (existingCount > 0) {
            return finishClearanceCreation();
          }

          const values = tasks.map(([department, item]) => [
            exitId,
            department,
            item,
            "Pending",
          ]);

          db.query(
            `
              INSERT INTO exit_clearance
                (exit_id, department, clearance_item, status)
              VALUES ?
            `,
            [values],
            (insertError) => {
              if (insertError) {
                return databaseError(
                  res,
                  "Could not create department clearance tasks.",
                  insertError,
                );
              }

              finishClearanceCreation();
            },
          );
        },
      );
    },
  );
});

// ======================================================
// GET ALL CLEARANCE TASKS
// ======================================================
router.get("/clearance", (req, res) => {
  const sql = `
    SELECT
      c.clearance_id,
      c.exit_id,
      c.department AS clearance_department,
      c.clearance_item,
      c.status AS clearance_status,
      c.remarks,
      c.approved_by,
      c.approved_at,

      x.employee_id,
      x.status AS exit_status,
      x.resignation_date,
      x.last_working_date,

      e.employee_name,
      e.department AS employee_department,
      e.designation

    FROM exit_clearance c

    INNER JOIN employee_exits x
      ON c.exit_id = x.exit_id

    INNER JOIN employees e
      ON x.employee_id = e.employee_id

    ORDER BY c.clearance_id DESC
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return databaseError(res, "Failed to fetch clearance records.", err);
    }

    return res.json(results);
  });
});

// ======================================================
// GET CLEARANCE TASKS FOR ONE EXIT
// ======================================================
router.get("/clearance/:exitId", (req, res) => {
  const exitId = Number(req.params.exitId);

  if (!isValidId(exitId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid exit ID.",
    });
  }

  const sql = `
    SELECT
      c.clearance_id,
      c.exit_id,
      c.department,
      c.clearance_item,
      c.status,
      c.remarks,
      c.approved_by,
      c.approved_at,

      x.status AS exit_status,
      e.employee_id,
      e.employee_name,
      e.department AS employee_department,
      e.designation

    FROM exit_clearance c

    INNER JOIN employee_exits x
      ON c.exit_id = x.exit_id

    INNER JOIN employees e
      ON x.employee_id = e.employee_id

    WHERE c.exit_id = ?

    ORDER BY c.clearance_id ASC
  `;

  db.query(sql, [exitId], (err, results) => {
    if (err) {
      return databaseError(res, "Failed to fetch clearance tasks.", err);
    }

    return res.json(results);
  });
});

// ======================================================
// APPROVE OR REJECT DEPARTMENT CLEARANCE TASK
// All approved -> Employee exit becomes Completed
// ======================================================
router.put("/clearance/task/:clearanceId", (req, res) => {
  const clearanceId = Number(req.params.clearanceId);

  const { decision, remarks, approved_by } = req.body || {};

  if (!isValidId(clearanceId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid clearance ID.",
    });
  }

  if (!["Approved", "Rejected"].includes(decision)) {
    return res.status(400).json({
      success: false,
      message: "Decision must be Approved or Rejected.",
    });
  }

  const cleanRemarks = typeof remarks === "string" ? remarks.trim() : "";

  if (decision === "Rejected" && !cleanRemarks) {
    return res.status(400).json({
      success: false,
      message: "Please enter a remark when rejecting clearance.",
    });
  }

  db.query(
    `
      SELECT
        c.clearance_id,
        c.exit_id,
        c.status AS task_status,
        x.status AS exit_status
      FROM exit_clearance c
      INNER JOIN employee_exits x
        ON c.exit_id = x.exit_id
      WHERE c.clearance_id = ?
    `,
    [clearanceId],
    (err, rows) => {
      if (err) {
        return databaseError(res, "Unable to find clearance task.", err);
      }

      if (!rows.length) {
        return res.status(404).json({
          success: false,
          message: "Clearance task not found.",
        });
      }

      const task = rows[0];

      if (task.exit_status !== "Clearance") {
        return res.status(409).json({
          success: false,
          message: "This employee is not currently in Exit Clearance.",
        });
      }

      if (task.task_status === "Approved") {
        return res.status(409).json({
          success: false,
          message: "This clearance task has already been approved.",
        });
      }

      // A rejected task can be reviewed again.
      db.query(
        `
          UPDATE exit_clearance
          SET
            status = ?,
            remarks = ?,
            approved_by = ?,
            approved_at = CASE
              WHEN ? = 'Approved' THEN NOW()
              ELSE NULL
            END
          WHERE clearance_id = ?
        `,
        [decision, cleanRemarks, approved_by || "HR", decision, clearanceId],
        (updateError, result) => {
          if (updateError) {
            return databaseError(
              res,
              "Failed to update clearance task.",
              updateError,
            );
          }

          if (result.affectedRows === 0) {
            return res.status(404).json({
              success: false,
              message: "Clearance task was not updated.",
            });
          }

          // Check all department tasks for this exit.
          db.query(
            `
              SELECT
                COUNT(*) AS total,
                COALESCE(
                  SUM(status = 'Approved'),
                  0
                ) AS approved
              FROM exit_clearance
              WHERE exit_id = ?
            `,
            [task.exit_id],
            (countError, countRows) => {
              if (countError) {
                return databaseError(
                  res,
                  "Task updated, but completion check failed.",
                  countError,
                );
              }

              const total = Number(countRows[0]?.total || 0);
              const approved = Number(countRows[0]?.approved || 0);

              // Complete the employee exit only when every task is approved.
              if (total > 0 && total === approved) {
                db.query(
                  `
                    UPDATE employee_exits
                    SET status = 'Completed'
                    WHERE exit_id = ?
                      AND status = 'Clearance'
                  `,
                  [task.exit_id],
                  (completeError) => {
                    if (completeError) {
                      return databaseError(
                        res,
                        "Clearance saved, but exit completion failed.",
                        completeError,
                      );
                    }

                    return res.json({
                      success: true,
                      message:
                        "All clearances approved. Employee exit completed!",
                      exit_id: task.exit_id,
                      status: "Completed",
                      approved,
                      total,
                    });
                  },
                );
              } else {
                return res.json({
                  success: true,
                  message: `Clearance ${decision.toLowerCase()} successfully.`,
                  exit_id: task.exit_id,
                  status: "Clearance",
                  approved,
                  total,
                });
              }
            },
          );
        },
      );
    },
  );
});

// ======================================================
// GET EXIT DASHBOARD STATISTICS
// ======================================================
router.get("/stats", (req, res) => {
  const sql = `
    SELECT
      COUNT(*) AS total_exits,

      COALESCE(
        SUM(status = 'Pending Approval'), 0
      ) AS pending_approval,

      COALESCE(
        SUM(status IN ('Approved', 'Notice Period')), 0
      ) AS notice_period,

      COALESCE(
        SUM(status = 'Final Settlement'), 0
      ) AS final_settlement,

      COALESCE(
        SUM(status = 'Clearance'), 0
      ) AS clearance,

      COALESCE(
        SUM(status = 'Completed'), 0
      ) AS completed

    FROM employee_exits
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return databaseError(res, "Failed to fetch exit statistics.", err);
    }

    const data = results[0] || {};

    return res.json({
      total_exits: Number(data.total_exits || 0),
      pending_approval: Number(data.pending_approval || 0),
      notice_period: Number(data.notice_period || 0),
      final_settlement: Number(data.final_settlement || 0),
      clearance: Number(data.clearance || 0),
      completed: Number(data.completed || 0),
    });
  });
});

// ======================================================
// ADD NEW EXIT RECORD
// ======================================================
router.post("/add", (req, res) => {
  const {
    employee_id,
    resignation_date,
    last_working_date,
    exit_type,
    reason,
    remarks,
  } = req.body || {};

  if (!employee_id || !resignation_date || !last_working_date) {
    return res.status(400).json({
      success: false,
      message: "Employee, resignation date and last working date are required.",
    });
  }

  if (last_working_date < resignation_date) {
    return res.status(400).json({
      success: false,
      message: "Last working date cannot be before resignation date.",
    });
  }

  const allowedTypes = [
    "Resignation",
    "Termination",
    "Retirement",
    "Contract End",
  ];

  const selectedExitType = exit_type || "Resignation";

  if (!allowedTypes.includes(selectedExitType)) {
    return res.status(400).json({
      success: false,
      message: "Invalid exit type.",
    });
  }

  db.query(
    `
      SELECT employee_id
      FROM employees
      WHERE employee_id = ?
    `,
    [employee_id],
    (err, employeeRows) => {
      if (err) {
        return databaseError(res, "Employee validation failed.", err);
      }

      if (!employeeRows.length) {
        return res.status(404).json({
          success: false,
          message: "Employee not found.",
        });
      }

      // Prevent duplicate active exit records.
      db.query(
        `
          SELECT exit_id
          FROM employee_exits
          WHERE employee_id = ?
            AND status NOT IN ('Completed', 'Rejected')
        `,
        [employee_id],
        (checkError, existingRows) => {
          if (checkError) {
            return databaseError(res, "Exit validation failed.", checkError);
          }

          if (existingRows.length > 0) {
            return res.status(409).json({
              success: false,
              message: "This employee already has an active exit record.",
            });
          }

          const insertSQL = `
            INSERT INTO employee_exits (
              employee_id,
              resignation_date,
              last_working_date,
              exit_type,
              reason,
              remarks,
              status
            )
            VALUES (?, ?, ?, ?, ?, ?, 'Pending Approval')
          `;

          const values = [
            employee_id,
            resignation_date,
            last_working_date,
            selectedExitType,
            reason || "",
            remarks || "",
          ];

          db.query(insertSQL, values, (insertError, result) => {
            if (insertError) {
              return databaseError(
                res,
                "Failed to create exit record.",
                insertError,
              );
            }

            return res.status(201).json({
              success: true,
              message: "Employee exit record created successfully!",
              exit_id: result.insertId,
              status: "Pending Approval",
            });
          });
        },
      );
    },
  );
});

// ======================================================
// DELETE EXIT RECORD
// ======================================================
router.delete("/delete/:id", (req, res) => {
  const exitId = Number(req.params.id);

  if (!isValidId(exitId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid exit ID.",
    });
  }

  db.query(
    `
      DELETE FROM employee_exits
      WHERE exit_id = ?
    `,
    [exitId],
    (err, result) => {
      if (err) {
        return databaseError(res, "Failed to delete exit record.", err);
      }

      if (result.affectedRows === 0) {
        return res.status(404).json({
          success: false,
          message: "Exit record not found.",
        });
      }

      return res.json({
        success: true,
        message: "Exit record deleted successfully!",
      });
    },
  );
});

// ======================================================
// EXPORT ROUTER
// ======================================================
module.exports = router;
