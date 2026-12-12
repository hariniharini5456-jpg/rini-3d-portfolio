const db = require("../config/db");

// ======================================================
// HELPER FUNCTIONS
// ======================================================

// Generate PR number using the database auto-increment ID
const generatePRNumber = (id) => {
  return `PR-${String(id).padStart(4, "0")}`;
};

const validPriorities = ["Normal", "Urgent", "Critical"];

const validRequestTypes = ["New Purchase", "Replacement"];

const validStatuses = ["Draft", "Pending Approval"];

const validApprovalStatuses = ["Pending", "Approved", "Rejected"];

// ======================================================
// VALIDATE PRODUCT ITEMS
// ======================================================

const validateItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    return "At least one product is required.";
  }

  for (let i = 0; i < items.length; i++) {
    const item = items[i];

    if (!item.itemName || !String(item.itemName).trim()) {
      return `Product ${i + 1}: Product name is required.`;
    }

    if (!item.itemCategory || !String(item.itemCategory).trim()) {
      return `Product ${i + 1}: Product category is required.`;
    }

    if (!Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1) {
      return `Product ${i + 1}: Quantity must be a positive whole number.`;
    }

    if (
      item.estimatedUnitPrice === undefined ||
      item.estimatedUnitPrice === null ||
      item.estimatedUnitPrice === "" ||
      !Number.isFinite(Number(item.estimatedUnitPrice)) ||
      Number(item.estimatedUnitPrice) < 0
    ) {
      return `Product ${i + 1}: Enter a valid estimated unit price.`;
    }

    if (!item.unit || !String(item.unit).trim()) {
      return `Product ${i + 1}: Unit is required.`;
    }
  }

  return null;
};

// ======================================================
// INSERT MULTIPLE PRODUCT ITEMS
// ======================================================

const insertItems = async (connection, requisitionId, items) => {
  for (const item of items) {
    await connection.query(
      `INSERT INTO purchase_requisition_items (
        requisition_id,
        item_name,
        item_category,
        description,
        brand_preference,
        specification,
        quantity,
        unit,
        estimated_unit_price,
        remarks
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        requisitionId,
        String(item.itemName).trim(),
        String(item.itemCategory).trim(),
        item.description?.trim() || null,
        item.brandPreference?.trim() || null,
        item.specification?.trim() || null,
        Number(item.quantity),
        item.unit?.trim() || "Pieces",
        Number(item.estimatedUnitPrice),
        item.remarks?.trim() || null,
      ],
    );
  }
};

// ======================================================
// GET COMPLETE REQUISITION DETAILS
// ======================================================

const getRequisitionDetails = async (connection, id) => {
  const [rows] = await connection.query(
    `SELECT *
     FROM purchase_requisitions
     WHERE id = ?`,
    [id],
  );

  if (rows.length === 0) {
    return null;
  }

  const [items] = await connection.query(
    `SELECT *
     FROM purchase_requisition_items
     WHERE requisition_id = ?
     ORDER BY id ASC`,
    [id],
  );

  const [documents] = await connection.query(
    `SELECT
       id,
       file_name,
       file_path,
       file_type,
       uploaded_at
     FROM purchase_requisition_documents
     WHERE requisition_id = ?
     ORDER BY id DESC`,
    [id],
  );

  const requisition = rows[0];

  const estimatedTotal = items.reduce(
    (total, item) => total + Number(item.estimated_total || 0),
    0,
  );

  return {
    ...requisition,
    items,
    documents,
    estimated_total: estimatedTotal,
  };
};

// ======================================================
// 1. GET ELECTRONICS CATEGORIES
// GET /api/purchase-requisitions/categories
// ======================================================

const getElectronicsCategories = async (req, res) => {
  try {
    const [categories] = await db.query(
      `SELECT id, category_name
       FROM electronics_categories
       WHERE status = 'Active'
       ORDER BY category_name ASC`,
    );

    return res.status(200).json({
      success: true,
      categories,
    });
  } catch (error) {
    console.error("Get Categories Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load product categories.",
    });
  }
};

// ======================================================
// 2. GET ALL PURCHASE REQUISITIONS
// GET /api/purchase-requisitions
// ======================================================

const getAllRequisitions = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT *
       FROM purchase_requisitions
       ORDER BY id DESC`,
    );

    if (rows.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        requisitions: [],
      });
    }

    const requisitionIds = rows.map((row) => row.id);
    const placeholders = requisitionIds.map(() => "?").join(",");

    const [items] = await db.query(
      `SELECT *
       FROM purchase_requisition_items
       WHERE requisition_id IN (${placeholders})
       ORDER BY id ASC`,
      requisitionIds,
    );

    const itemsByRequisition = {};

    items.forEach((item) => {
      if (!itemsByRequisition[item.requisition_id]) {
        itemsByRequisition[item.requisition_id] = [];
      }

      itemsByRequisition[item.requisition_id].push(item);
    });

    const requisitions = rows.map((row) => {
      const productItems = itemsByRequisition[row.id] || [];

      const estimatedTotal = productItems.reduce(
        (total, item) => total + Number(item.estimated_total || 0),
        0,
      );

      return {
        ...row,
        items: productItems,
        estimated_total: estimatedTotal,
      };
    });

    return res.status(200).json({
      success: true,
      count: requisitions.length,
      requisitions,
    });
  } catch (error) {
    console.error("Get All Requisitions Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch purchase requisitions.",
    });
  }
};

// ======================================================
// 3. GET SINGLE PURCHASE REQUISITION
// GET /api/purchase-requisitions/:id
// ======================================================

const getRequisitionById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!Number.isInteger(Number(id)) || Number(id) < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid requisition ID.",
      });
    }

    const requisition = await getRequisitionDetails(db, id);

    if (!requisition) {
      return res.status(404).json({
        success: false,
        message: "Purchase requisition not found.",
      });
    }

    return res.status(200).json({
      success: true,
      requisition,
    });
  } catch (error) {
    console.error("Get Requisition Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch requisition details.",
    });
  }
};

// ======================================================
// 4. CREATE PURCHASE REQUISITION
// POST /api/purchase-requisitions
// ======================================================

const createRequisition = async (req, res) => {
  let connection;

  try {
    const {
      requiredByDate,
      requestedBy,
      employeeId,
      department,
      priority,
      requestType,
      purpose,
      deliveryLocation,
      deliveryDepartment,
      deliveryAddress,
      requiredDeliveryDate,
      deliveryInstructions,
      items,
      status,
    } = req.body;

    // Required field validation
    if (
      !requiredByDate ||
      !requestedBy?.trim() ||
      !employeeId?.trim() ||
      !department?.trim() ||
      !purpose?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please complete all required requisition fields.",
      });
    }

    if (
      !validPriorities.includes(priority || "Normal") ||
      !validRequestTypes.includes(requestType || "New Purchase")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid priority or request type.",
      });
    }

    if (!validStatuses.includes(status || "Pending Approval")) {
      return res.status(400).json({
        success: false,
        message: "Invalid requisition status.",
      });
    }

    const itemError = validateItems(items);

    if (itemError) {
      return res.status(400).json({
        success: false,
        message: itemError,
      });
    }

    connection = await db.getConnection();

    await connection.beginTransaction();

    // Insert requisition header
    const [result] = await connection.query(
      `INSERT INTO purchase_requisitions (
        required_by_date,
        requested_by,
        employee_id,
        department,
        priority,
        request_type,
        purpose,
        delivery_location,
        delivery_department,
        delivery_address,
        required_delivery_date,
        delivery_instructions,
        approval_status,
        status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        requiredByDate,
        requestedBy.trim(),
        employeeId.trim(),
        department.trim(),
        priority || "Normal",
        requestType || "New Purchase",
        purpose.trim(),
        deliveryLocation?.trim() || null,
        deliveryDepartment?.trim() || null,
        deliveryAddress?.trim() || null,
        requiredDeliveryDate || null,
        deliveryInstructions?.trim() || null,
        "Pending",
        status || "Pending Approval",
      ],
    );

    const requisitionId = result.insertId;

    // Generate PR number
    const prNumber = generatePRNumber(requisitionId);

    await connection.query(
      `UPDATE purchase_requisitions
       SET pr_number = ?
       WHERE id = ?`,
      [prNumber, requisitionId],
    );

    // Insert all products
    await insertItems(connection, requisitionId, items);

    await connection.commit();

    const requisition = await getRequisitionDetails(db, requisitionId);

    return res.status(201).json({
      success: true,
      message: "Purchase requisition created successfully.",
      requisition,
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Create Requisition Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create purchase requisition.",
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
};

// ======================================================
// 5. UPDATE PURCHASE REQUISITION
// PUT /api/purchase-requisitions/:id
// ======================================================

const updateRequisition = async (req, res) => {
  let connection;

  try {
    const { id } = req.params;

    const {
      requiredByDate,
      requestedBy,
      employeeId,
      department,
      priority,
      requestType,
      purpose,
      deliveryLocation,
      deliveryDepartment,
      deliveryAddress,
      requiredDeliveryDate,
      deliveryInstructions,
      items,
    } = req.body;

    if (!Number.isInteger(Number(id)) || Number(id) < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid requisition ID.",
      });
    }

    if (
      !requiredByDate ||
      !requestedBy?.trim() ||
      !employeeId?.trim() ||
      !department?.trim() ||
      !purpose?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please complete all required requisition fields.",
      });
    }

    if (
      !validPriorities.includes(priority || "Normal") ||
      !validRequestTypes.includes(requestType || "New Purchase")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid priority or request type.",
      });
    }

    const itemError = validateItems(items);

    if (itemError) {
      return res.status(400).json({
        success: false,
        message: itemError,
      });
    }

    connection = await db.getConnection();

    const [existing] = await connection.query(
      `SELECT id, status
       FROM purchase_requisitions
       WHERE id = ?`,
      [id],
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Purchase requisition not found.",
      });
    }

    if (!["Draft", "Pending Approval"].includes(existing[0].status)) {
      return res.status(400).json({
        success: false,
        message: "Only draft or pending requisitions can be edited.",
      });
    }

    await connection.beginTransaction();

    await connection.query(
      `UPDATE purchase_requisitions SET
        required_by_date = ?,
        requested_by = ?,
        employee_id = ?,
        department = ?,
        priority = ?,
        request_type = ?,
        purpose = ?,
        delivery_location = ?,
        delivery_department = ?,
        delivery_address = ?,
        required_delivery_date = ?,
        delivery_instructions = ?
       WHERE id = ?`,
      [
        requiredByDate,
        requestedBy.trim(),
        employeeId.trim(),
        department.trim(),
        priority || "Normal",
        requestType || "New Purchase",
        purpose.trim(),
        deliveryLocation?.trim() || null,
        deliveryDepartment?.trim() || null,
        deliveryAddress?.trim() || null,
        requiredDeliveryDate || null,
        deliveryInstructions?.trim() || null,
        id,
      ],
    );

    // Replace existing products with updated products
    await connection.query(
      `DELETE FROM purchase_requisition_items
       WHERE requisition_id = ?`,
      [id],
    );

    await insertItems(connection, id, items);

    await connection.commit();

    const requisition = await getRequisitionDetails(db, id);

    return res.status(200).json({
      success: true,
      message: "Purchase requisition updated successfully.",
      requisition,
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Update Requisition Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update purchase requisition.",
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
};

// ======================================================
// 6. CANCEL PURCHASE REQUISITION
// PATCH /api/purchase-requisitions/:id/cancel
// ======================================================

const cancelRequisition = async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query(
      `SELECT id, status
       FROM purchase_requisitions
       WHERE id = ?`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Purchase requisition not found.",
      });
    }

    if (!["Draft", "Pending Approval"].includes(rows[0].status)) {
      return res.status(400).json({
        success: false,
        message: "This requisition cannot be cancelled.",
      });
    }

    await db.query(
      `UPDATE purchase_requisitions
       SET status = 'Cancelled'
       WHERE id = ?`,
      [id],
    );

    return res.status(200).json({
      success: true,
      message: "Purchase requisition cancelled successfully.",
    });
  } catch (error) {
    console.error("Cancel Requisition Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to cancel purchase requisition.",
    });
  }
};

// ======================================================
// 7. UPDATE APPROVAL STATUS
// PATCH /api/purchase-requisitions/:id/approval
// ======================================================

const updateApprovalStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const { approvalStatus, departmentHead, approvedBy, approvalRemarks } =
      req.body;

    if (!validApprovalStatuses.includes(approvalStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid approval status.",
      });
    }

    const [existing] = await db.query(
      `SELECT id, status
       FROM purchase_requisitions
       WHERE id = ?`,
      [id],
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Purchase requisition not found.",
      });
    }

    if (!["Draft", "Pending Approval"].includes(existing[0].status)) {
      return res.status(400).json({
        success: false,
        message: "This requisition is no longer awaiting approval.",
      });
    }

    if (
      approvalStatus !== "Pending" &&
      (!departmentHead?.trim() || !approvedBy?.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Approver information is required.",
      });
    }

    const newStatus =
      approvalStatus === "Approved"
        ? "Approved"
        : approvalStatus === "Rejected"
          ? "Rejected"
          : "Pending Approval";

    await db.query(
      `UPDATE purchase_requisitions SET
        department_head = ?,
        approved_by = ?,
        approval_status = ?,
        approval_remarks = ?,
        status = ?
       WHERE id = ?`,
      [
        departmentHead?.trim() || null,
        approvedBy?.trim() || null,
        approvalStatus,
        approvalRemarks?.trim() || null,
        newStatus,
        id,
      ],
    );

    return res.status(200).json({
      success: true,
      message: `Requisition ${approvalStatus.toLowerCase()} successfully.`,
      status: newStatus,
    });
  } catch (error) {
    console.error("Approval Update Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update approval status.",
    });
  }
};

// ======================================================
// 8. DELETE DRAFT PURCHASE REQUISITION
// DELETE /api/purchase-requisitions/:id
// ======================================================

const deleteRequisition = async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query(
      `SELECT id, status
       FROM purchase_requisitions
       WHERE id = ?`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Purchase requisition not found.",
      });
    }

    if (rows[0].status !== "Draft") {
      return res.status(400).json({
        success: false,
        message:
          "Only draft requisitions can be permanently deleted. Cancel submitted requests instead.",
      });
    }

    await db.query(
      `DELETE FROM purchase_requisitions
       WHERE id = ?`,
      [id],
    );

    return res.status(200).json({
      success: true,
      message: "Draft requisition deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Requisition Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete purchase requisition.",
    });
  }
};

// ======================================================
// EXPORT CONTROLLERS
// ======================================================

module.exports = {
  getElectronicsCategories,
  getAllRequisitions,
  getRequisitionById,
  createRequisition,
  updateRequisition,
  cancelRequisition,
  updateApprovalStatus,
  deleteRequisition,
};
