const db = require("../config/db");

const allowedStatuses = [
  "Order Placed",
  "Confirmed",
  "Shipped",
  "In Transit",
  "Delivered",
  "Delayed",
  "Cancelled",
];

const validDate = (value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value);

// GET /api/order-tracking/eligible-pos
// Get issued POs that do not have tracking records yet.
exports.getEligiblePurchaseOrders = async (req, res) => {
  try {
    const [orders] = await db.query(
      `SELECT
          po.id,
          po.po_number,
          po.supplier_id,
          po.order_date,
          po.expected_delivery_date,
          s.supplier_name,
          s.company_name,
          (
            SELECT GROUP_CONCAT(
              CONCAT(poi.item_name, ' (', poi.quantity, ' ', poi.unit, ')')
              SEPARATOR ', '
            )
            FROM purchase_order_items poi
            WHERE poi.purchase_order_id = po.id
          ) AS items
       FROM purchase_orders po
       INNER JOIN suppliers s ON s.id = po.supplier_id
       LEFT JOIN order_tracking ot ON ot.po_id = po.id
       WHERE po.order_status IN ('Issued', 'Partially Received')
         AND ot.id IS NULL
       ORDER BY po.id DESC`,
    );

    res.json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("Eligible PO error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load eligible purchase orders.",
    });
  }
};

// GET /api/order-tracking
// Get all shipment tracking records.
exports.getAllTracking = async (req, res) => {
  try {
    const [shipments] = await db.query(
      `SELECT
          ot.*,
          po.po_number,
          po.order_date,
          po.supplier_id,
          s.supplier_name,
          s.company_name,
          (
            SELECT GROUP_CONCAT(
              CONCAT(poi.item_name, ' (', poi.quantity, ' ', poi.unit, ')')
              SEPARATOR ', '
            )
            FROM purchase_order_items poi
            WHERE poi.purchase_order_id = po.id
          ) AS items
       FROM order_tracking ot
       INNER JOIN purchase_orders po ON po.id = ot.po_id
       INNER JOIN suppliers s ON s.id = po.supplier_id
       ORDER BY ot.updated_at DESC`,
    );

    res.json({
      success: true,
      count: shipments.length,
      shipments,
    });
  } catch (error) {
    console.error("Get tracking error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load shipment records.",
    });
  }
};

// GET /api/order-tracking/:id
// Get one shipment with its PO and supplier information.
exports.getTrackingById = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT
          ot.*,
          po.po_number,
          po.order_date,
          po.supplier_id,
          s.supplier_name,
          s.company_name
       FROM order_tracking ot
       INNER JOIN purchase_orders po ON po.id = ot.po_id
       INNER JOIN suppliers s ON s.id = po.supplier_id
       WHERE ot.id = ?`,
      [req.params.id],
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: "Shipment record not found.",
      });
    }

    const [items] = await db.query(
      `SELECT item_name, quantity, unit, unit_price
       FROM purchase_order_items
       WHERE purchase_order_id = ?`,
      [rows[0].po_id],
    );

    res.json({
      success: true,
      shipment: rows[0],
      items,
    });
  } catch (error) {
    console.error("Get tracking details error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load shipment details.",
    });
  }
};

// POST /api/order-tracking
// Create tracking for an existing issued PO.
exports.createTracking = async (req, res) => {
  const {
    po_id,
    tracking_number,
    courier_name,
    dispatch_date,
    expected_delivery_date,
    delivery_location,
    shipment_status = "Order Placed",
    admin_notes,
  } = req.body;

  if (!po_id) {
    return res.status(400).json({
      success: false,
      message: "Please select a purchase order.",
    });
  }

  if (!allowedStatuses.includes(shipment_status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid shipment status.",
    });
  }

  if (!validDate(dispatch_date) || !validDate(expected_delivery_date)) {
    return res.status(400).json({
      success: false,
      message: "Please provide valid dates in YYYY-MM-DD format.",
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [orders] = await connection.query(
      `SELECT id, order_status
       FROM purchase_orders
       WHERE id = ?
       FOR UPDATE`,
      [po_id],
    );

    if (!orders.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Purchase order not found.",
      });
    }

    if (!["Issued", "Partially Received"].includes(orders[0].order_status)) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message:
          "Only issued or partially received purchase orders can be tracked.",
      });
    }

    const [existing] = await connection.query(
      "SELECT id FROM order_tracking WHERE po_id = ?",
      [po_id],
    );

    if (existing.length) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "Tracking already exists for this purchase order.",
      });
    }

    const [result] = await connection.query(
      `INSERT INTO order_tracking (
        po_id,
        tracking_number,
        courier_name,
        dispatch_date,
        expected_delivery_date,
        shipment_status,
        delivery_location,
        admin_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        po_id,
        tracking_number || null,
        courier_name || null,
        dispatch_date || null,
        expected_delivery_date || null,
        shipment_status,
        delivery_location || null,
        admin_notes || null,
      ],
    );

    await connection.query(
      `INSERT INTO order_tracking_history
       (tracking_id, previous_status, new_status, remarks, updated_by)
       VALUES (?, NULL, ?, ?, ?)`,
      [
        result.insertId,
        shipment_status,
        admin_notes || "Tracking record created.",
        "Admin",
      ],
    );

    await connection.commit();

    res.status(201).json({
      success: true,
      message: "Order tracking created successfully.",
      trackingId: result.insertId,
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Create tracking error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create tracking record.",
    });
  } finally {
    if (connection) connection.release();
  }
};

// PATCH /api/order-tracking/:id
// Update shipment details and record status changes.
exports.updateTracking = async (req, res) => {
  const {
    tracking_number,
    courier_name,
    dispatch_date,
    expected_delivery_date,
    delivered_date,
    shipment_status,
    delivery_location,
    admin_notes,
  } = req.body;

  if (shipment_status && !allowedStatuses.includes(shipment_status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid shipment status.",
    });
  }

  if (
    !validDate(dispatch_date) ||
    !validDate(expected_delivery_date) ||
    !validDate(delivered_date)
  ) {
    return res.status(400).json({
      success: false,
      message: "Please provide valid dates in YYYY-MM-DD format.",
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [rows] = await connection.query(
      "SELECT * FROM order_tracking WHERE id = ? FOR UPDATE",
      [req.params.id],
    );

    if (!rows.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Tracking record not found.",
      });
    }

    const old = rows[0];
    const nextStatus = shipment_status || old.shipment_status;

    const nextDeliveredDate =
      nextStatus === "Delivered"
        ? delivered_date ||
          old.delivered_date ||
          new Date().toISOString().slice(0, 10)
        : delivered_date !== undefined
          ? delivered_date || null
          : old.delivered_date;

    await connection.query(
      `UPDATE order_tracking SET
        tracking_number = ?,
        courier_name = ?,
        dispatch_date = ?,
        expected_delivery_date = ?,
        delivered_date = ?,
        shipment_status = ?,
        delivery_location = ?,
        admin_notes = ?
       WHERE id = ?`,
      [
        tracking_number !== undefined ? tracking_number : old.tracking_number,
        courier_name !== undefined ? courier_name : old.courier_name,
        dispatch_date !== undefined ? dispatch_date || null : old.dispatch_date,
        expected_delivery_date !== undefined
          ? expected_delivery_date || null
          : old.expected_delivery_date,
        nextDeliveredDate,
        nextStatus,
        delivery_location !== undefined
          ? delivery_location
          : old.delivery_location,
        admin_notes !== undefined ? admin_notes : old.admin_notes,
        req.params.id,
      ],
    );

    if (nextStatus !== old.shipment_status) {
      await connection.query(
        `INSERT INTO order_tracking_history
         (tracking_id, previous_status, new_status, remarks, updated_by)
         VALUES (?, ?, ?, ?, ?)`,
        [
          req.params.id,
          old.shipment_status,
          nextStatus,
          admin_notes || null,
          "Admin",
        ],
      );
    }

    await connection.commit();

    res.json({
      success: true,
      message: "Shipment details updated successfully.",
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Update tracking error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update shipment details.",
    });
  } finally {
    if (connection) connection.release();
  }
};

// GET /api/order-tracking/:id/history
// Get the status update timeline.
exports.getTrackingHistory = async (req, res) => {
  try {
    const [history] = await db.query(
      `SELECT *
       FROM order_tracking_history
       WHERE tracking_id = ?
       ORDER BY created_at DESC, id DESC`,
      [req.params.id],
    );

    res.json({
      success: true,
      count: history.length,
      history,
    });
  } catch (error) {
    console.error("Tracking history error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load shipment history.",
    });
  }
};

// DELETE /api/order-tracking/:id
exports.deleteTracking = async (req, res) => {
  try {
    const [result] = await db.query("DELETE FROM order_tracking WHERE id = ?", [
      req.params.id,
    ]);

    if (!result.affectedRows) {
      return res.status(404).json({
        success: false,
        message: "Tracking record not found.",
      });
    }

    res.json({
      success: true,
      message: "Tracking record deleted successfully.",
    });
  } catch (error) {
    console.error("Delete tracking error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete tracking record.",
    });
  }
};
