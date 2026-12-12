const db = require("../config/db");
const bcrypt = require("bcrypt");

// GET ALL STAFF
exports.getStaff = async (req, res) => {
  try {
    const [staff] = await db.query(`
            SELECT
                s.id,
                s.user_id,
                s.staff_code,
                u.name,
                u.email,
                u.status,
                s.phone,
                s.department,
                s.designation,
                s.joining_date,
                s.address,
                s.created_at
            FROM staff s
            JOIN users u ON s.user_id = u.id
            ORDER BY s.id DESC
        `);

    res.json({
      success: true,
      count: staff.length,
      data: staff,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ADD NEW STAFF
exports.createStaff = async (req, res) => {
  const connection = await db.getConnection();

  try {
    const {
      name,
      email,
      password,
      staff_code,
      phone,
      department,
      designation,
      joining_date,
      address,
    } = req.body;

    if (!name || !email || !password || !staff_code) {
      return res.status(400).json({
        success: false,
        message: "Name, email, password and staff code are required",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    await connection.beginTransaction();

    const [userResult] = await connection.query(
      `INSERT INTO users (name, email, password, role)
             VALUES (?, ?, ?, 'staff')`,
      [name, email, hashedPassword],
    );

    await connection.query(
      `INSERT INTO staff
             (user_id, staff_code, phone, department,
              designation, joining_date, address)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        userResult.insertId,
        staff_code,
        phone || null,
        department || null,
        designation || null,
        joining_date || null,
        address || null,
      ],
    );

    await connection.commit();

    res.status(201).json({
      success: true,
      message: "Staff created successfully",
      user_id: userResult.insertId,
    });
  } catch (error) {
    await connection.rollback();

    res.status(error.code === "ER_DUP_ENTRY" ? 409 : 500).json({
      success: false,
      message:
        error.code === "ER_DUP_ENTRY"
          ? "Email or staff code already exists"
          : error.message,
    });
  } finally {
    connection.release();
  }
};

// UPDATE STAFF
exports.updateStaff = async (req, res) => {
  const connection = await db.getConnection();

  try {
    const { id } = req.params;

    const {
      name,
      email,
      phone,
      department,
      designation,
      joining_date,
      address,
    } = req.body;

    await connection.beginTransaction();

    const [staffRows] = await connection.query(
      "SELECT user_id FROM staff WHERE id = ?",
      [id],
    );

    if (!staffRows.length) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Staff not found",
      });
    }

    const userId = staffRows[0].user_id;

    await connection.query(
      `UPDATE users
             SET name = ?, email = ?
             WHERE id = ? AND role = 'staff'`,
      [name, email, userId],
    );

    await connection.query(
      `UPDATE staff
             SET phone = ?,
                 department = ?,
                 designation = ?,
                 joining_date = ?,
                 address = ?
             WHERE id = ?`,
      [
        phone || null,
        department || null,
        designation || null,
        joining_date || null,
        address || null,
        id,
      ],
    );

    await connection.commit();

    res.json({
      success: true,
      message: "Staff updated successfully",
    });
  } catch (error) {
    await connection.rollback();

    res.status(error.code === "ER_DUP_ENTRY" ? 409 : 500).json({
      success: false,
      message:
        error.code === "ER_DUP_ENTRY" ? "Email already exists" : error.message,
    });
  } finally {
    connection.release();
  }
};

// ACTIVATE / DEACTIVATE STAFF
exports.updateStaffStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status",
      });
    }

    const [result] = await db.query(
      `UPDATE users u
             JOIN staff s ON s.user_id = u.id
             SET u.status = ?
             WHERE s.id = ?`,
      [status, id],
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        success: false,
        message: "Staff not found",
      });
    }

    res.json({
      success: true,
      message: `Staff ${status} successfully`,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// DELETE STAFF (SOFT DELETE)
exports.deleteStaff = async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await db.query(
      `UPDATE users u
             JOIN staff s ON s.user_id = u.id
             SET u.status = 'inactive'
             WHERE s.id = ?`,
      [id],
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        success: false,
        message: "Staff not found",
      });
    }

    res.json({
      success: true,
      message: "Staff account deactivated successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
