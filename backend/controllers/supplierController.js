const db = require("../config/db");

// ======================================
// GET ALL SUPPLIERS
// ======================================

const getSuppliers = async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM suppliers ORDER BY id DESC");

    res.status(200).json({
      success: true,
      suppliers: rows,
    });
  } catch (error) {
    console.error("Get Suppliers Error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch suppliers.",
    });
  }
};

// ======================================
// ADD SUPPLIER
// ======================================

const addSupplier = async (req, res) => {
  try {
    const {
      name,
      companyName,
      departmentName,
      contactPerson,
      gender,
      email,
      phone,
      gstNumber,
      address,
      status,
    } = req.body;

    if (
      !name?.trim() ||
      !companyName?.trim() ||
      !departmentName?.trim() ||
      !contactPerson?.trim() ||
      !email?.trim() ||
      !phone?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please complete all required fields.",
      });
    }

    // Unique temporary value required by supplier_code NOT NULL + UNIQUE
    const tempCode = `TMP-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 9)}`;

    const [result] = await db.query(
      `INSERT INTO suppliers (
        supplier_code,
        supplier_name,
        company_name,
        department_name,
        contact_person,
        gender,
        email,
        phone,
        gst_number,
        address,
        status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tempCode,
        name.trim(),
        companyName.trim(),
        departmentName.trim(),
        contactPerson.trim(),
        gender || "Male",
        email.trim().toLowerCase(),
        phone.trim(),
        gstNumber?.trim() || null,
        address?.trim() || null,
        String(status || "active").toLowerCase(),
      ],
    );

    // Generate permanent code from the auto-increment ID
    const supplierCode = `SUP-${String(result.insertId).padStart(4, "0")}`;

    await db.query("UPDATE suppliers SET supplier_code = ? WHERE id = ?", [
      supplierCode,
      result.insertId,
    ]);

    res.status(201).json({
      success: true,
      message: "Supplier added successfully.",
      supplierId: result.insertId,
      supplierCode,
    });
  } catch (error) {
    console.error("Add Supplier Error:", error);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "This supplier information already exists.",
      });
    }

    res.status(500).json({
      success: false,
      message: "Unable to add supplier.",
    });
  }
};

// ======================================
// UPDATE SUPPLIER
// ======================================

const updateSupplier = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      name,
      companyName,
      departmentName,
      contactPerson,
      gender,
      email,
      phone,
      gstNumber,
      address,
      status,
    } = req.body;

    if (
      !name?.trim() ||
      !companyName?.trim() ||
      !departmentName?.trim() ||
      !contactPerson?.trim() ||
      !email?.trim() ||
      !phone?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please complete all required fields.",
      });
    }

    const [result] = await db.query(
      `UPDATE suppliers SET
        supplier_name = ?,
        company_name = ?,
        department_name = ?,
        contact_person = ?,
        gender = ?,
        email = ?,
        phone = ?,
        gst_number = ?,
        address = ?,
        status = ?
      WHERE id = ?`,
      [
        name.trim(),
        companyName.trim(),
        departmentName.trim(),
        contactPerson.trim(),
        gender || "Male",
        email.trim().toLowerCase(),
        phone.trim(),
        gstNumber?.trim() || null,
        address?.trim() || null,
        String(status || "active").toLowerCase(),
        id,
      ],
    );

    const [existing] = await db.query("SELECT id FROM suppliers WHERE id = ?", [
      id,
    ]);

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Supplier updated successfully.",
    });
  } catch (error) {
    console.error("Update Supplier Error:", error);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "Email or phone number is already registered.",
      });
    }

    res.status(500).json({
      success: false,
      message: "Unable to update supplier.",
    });
  }
};

// ======================================
// DELETE SUPPLIER
// ======================================

const deleteSupplier = async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await db.query("DELETE FROM suppliers WHERE id = ?", [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Supplier deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Supplier Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to delete supplier.",
    });
  }
};

// ======================================
// GET SUPPLIER DETAILS BY ID
// ======================================

const getSupplierById = async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query("SELECT * FROM suppliers WHERE id = ?", [id]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found.",
      });
    }

    res.status(200).json({
      success: true,
      supplier: rows[0],
    });
  } catch (error) {
    console.error("Get Supplier Details Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch supplier details.",
    });
  }
};
module.exports = {
  getSuppliers,
  getSupplierById,
  addSupplier,
  updateSupplier,
  deleteSupplier,
};
