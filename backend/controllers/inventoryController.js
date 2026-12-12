const db = require("../config/db");

// ==========================================
// COMMON HELPERS
// ==========================================

const makeMovementNumber = (prefix = "ADJ") => {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
};

const isValidPositiveId = (value) => {
  return Number.isInteger(Number(value)) && Number(value) > 0;
};

const validateItemDetails = (data, requireStatus = false) => {
  const {
    item_code,
    item_name,
    unit,
    unit_price,
    minimum_stock,
    reorder_level,
    item_status,
  } = data;

  const price = Number(unit_price ?? 0);
  const minimum = Number(minimum_stock ?? 0);
  const reorder = Number(reorder_level ?? 0);

  if (!item_code || !item_name || !unit) {
    return "Item code, item name and unit are required.";
  }

  if (
    !Number.isFinite(price) ||
    price < 0 ||
    !Number.isInteger(minimum) ||
    minimum < 0 ||
    !Number.isInteger(reorder) ||
    reorder < 0
  ) {
    return "Enter valid price and stock levels.";
  }

  if (requireStatus && !["Active", "Inactive"].includes(item_status)) {
    return "Please select a valid item status.";
  }

  return null;
};

// ==========================================
// 1. INVENTORY DASHBOARD
// ==========================================

exports.getInventoryDashboard = async (req, res) => {
  try {
    const [[summary]] = await db.query(`
            SELECT
                COUNT(*) AS total_items,

                COALESCE(SUM(stock.total_stock), 0)
                    AS total_stock,

                COALESCE(SUM(
                    stock.total_stock * i.unit_price
                ), 0) AS inventory_value,

                COUNT(CASE
                    WHEN stock.total_available <= i.minimum_stock
                         AND stock.total_available > 0
                    THEN 1
                END) AS low_stock_items,

                COUNT(CASE
                    WHEN stock.total_available = 0
                    THEN 1
                END) AS out_of_stock_items

            FROM inventory_items i

            LEFT JOIN (
                SELECT
                    item_id,
                    COALESCE(SUM(quantity), 0) AS total_stock,
                    COALESCE(SUM(available_quantity), 0)
                        AS total_available
                FROM inventory_stock
                GROUP BY item_id
            ) stock ON stock.item_id = i.id

            WHERE i.item_status = 'Active'
        `);

    const [[movementSummary]] = await db.query(`
            SELECT
                COALESCE(SUM(
                    CASE
                        WHEN movement_type IN (
                            'IN',
                            'ADJUSTMENT_IN',
                            'TRANSFER_IN',
                            'RETURN_IN'
                        )
                        THEN quantity ELSE 0
                    END
                ), 0) AS total_stock_in,

                COALESCE(SUM(
                    CASE
                        WHEN movement_type IN (
                            'OUT',
                            'ADJUSTMENT_OUT',
                            'TRANSFER_OUT'
                        )
                        THEN quantity ELSE 0
                    END
                ), 0) AS total_stock_out

            FROM stock_movements
            WHERE DATE(transaction_date) = CURDATE()
        `);

    res.json({
      success: true,
      summary,
      movementSummary,
    });
  } catch (error) {
    console.error("Inventory Dashboard Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load inventory dashboard.",
    });
  }
};

// ==========================================
// 2. GET ALL ITEMS
// ==========================================

exports.getInventoryItems = async (req, res) => {
  try {
    const [items] = await db.query(`
            SELECT
                i.*,

                COALESCE(SUM(s.quantity), 0)
                    AS total_stock,

                COALESCE(SUM(s.reserved_quantity), 0)
                    AS reserved_stock,

                COALESCE(SUM(s.available_quantity), 0)
                    AS available_stock,

                CASE
                    WHEN COALESCE(SUM(s.available_quantity), 0) = 0
                        THEN 'Out of Stock'

                    WHEN COALESCE(SUM(s.available_quantity), 0)
                        <= i.minimum_stock
                        THEN 'Low Stock'

                    ELSE 'In Stock'
                END AS stock_status

            FROM inventory_items i

            LEFT JOIN inventory_stock s
                ON s.item_id = i.id

            GROUP BY i.id

            ORDER BY i.created_at DESC
        `);

    res.json({
      success: true,
      items,
    });
  } catch (error) {
    console.error("Get Inventory Items Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch inventory items.",
    });
  }
};

// ==========================================
// 3. ADD NEW ITEM
// ==========================================

exports.createInventoryItem = async (req, res) => {
  try {
    const {
      item_code,
      item_name,
      category,
      description,
      unit,
      unit_price,
      minimum_stock,
      reorder_level,
    } = req.body;

    const validationError = validateItemDetails(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const price = Number(unit_price ?? 0);
    const minimum = Number(minimum_stock ?? 0);
    const reorder = Number(reorder_level ?? 0);

    const [result] = await db.query(
      `
                INSERT INTO inventory_items (
                    item_code,
                    item_name,
                    category,
                    description,
                    unit,
                    unit_price,
                    minimum_stock,
                    reorder_level
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `,
      [
        item_code.trim(),
        item_name.trim(),
        category || null,
        description || null,
        unit,
        price,
        minimum,
        reorder,
      ],
    );

    res.status(201).json({
      success: true,
      message: "Inventory item created successfully.",
      itemId: result.insertId,
    });
  } catch (error) {
    console.error("Create Inventory Item Error:", error);

    res.status(error.code === "ER_DUP_ENTRY" ? 409 : 500).json({
      success: false,
      message:
        error.code === "ER_DUP_ENTRY"
          ? "Item code already exists."
          : "Unable to create inventory item.",
    });
  }
};

// ==========================================
// 4. UPDATE ITEM
// ==========================================

exports.updateInventoryItem = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidPositiveId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid inventory item ID.",
      });
    }

    const {
      item_code,
      item_name,
      category,
      description,
      unit,
      unit_price,
      minimum_stock,
      reorder_level,
      item_status,
    } = req.body;

    const validationError = validateItemDetails(req.body, true);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const price = Number(unit_price);
    const minimum = Number(minimum_stock);
    const reorder = Number(reorder_level);

    const [result] = await db.query(
      `
                UPDATE inventory_items
                SET
                    item_code = ?,
                    item_name = ?,
                    category = ?,
                    description = ?,
                    unit = ?,
                    unit_price = ?,
                    minimum_stock = ?,
                    reorder_level = ?,
                    item_status = ?
                WHERE id = ?
            `,
      [
        item_code.trim(),
        item_name.trim(),
        category || null,
        description || null,
        unit,
        price,
        minimum,
        reorder,
        item_status,
        Number(id),
      ],
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        success: false,
        message: "Inventory item not found.",
      });
    }

    res.json({
      success: true,
      message: "Inventory item updated successfully.",
    });
  } catch (error) {
    console.error("Update Inventory Item Error:", error);

    res.status(error.code === "ER_DUP_ENTRY" ? 409 : 500).json({
      success: false,
      message:
        error.code === "ER_DUP_ENTRY"
          ? "Item code already exists."
          : "Unable to update inventory item.",
    });
  }
};

// ==========================================
// 5. DELETE ITEM
// ==========================================

exports.deleteInventoryItem = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidPositiveId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid inventory item ID.",
      });
    }

    const [result] = await db.query(
      `
                DELETE FROM inventory_items
                WHERE id = ?
            `,
      [Number(id)],
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        success: false,
        message: "Inventory item not found.",
      });
    }

    res.json({
      success: true,
      message: "Inventory item deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Inventory Item Error:", error);

    res.status(409).json({
      success: false,
      message:
        "Cannot delete item with existing stock or transaction history. Mark it inactive instead.",
    });
  }
};

// ==========================================
// 6. GET WAREHOUSES
// ==========================================

exports.getWarehouses = async (req, res) => {
  try {
    const [warehouses] = await db.query(`
            SELECT
                w.*,

                COUNT(DISTINCT s.item_id) AS total_items,

                COALESCE(SUM(s.quantity), 0) AS total_stock

            FROM warehouses w

            LEFT JOIN inventory_stock s
                ON s.warehouse_id = w.id

            GROUP BY w.id

            ORDER BY w.created_at DESC
        `);

    res.json({
      success: true,
      warehouses,
    });
  } catch (error) {
    console.error("Get Warehouses Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch warehouses.",
    });
  }
};

// ==========================================
// 7. CREATE WAREHOUSE
// ==========================================

exports.createWarehouse = async (req, res) => {
  try {
    const {
      warehouse_code,
      warehouse_name,
      location,
      manager_name,
      contact_number,
    } = req.body;

    if (!warehouse_code || !warehouse_name) {
      return res.status(400).json({
        success: false,
        message: "Warehouse code and name are required.",
      });
    }

    const [result] = await db.query(
      `
                INSERT INTO warehouses (
                    warehouse_code,
                    warehouse_name,
                    location,
                    manager_name,
                    contact_number
                )
                VALUES (?, ?, ?, ?, ?)
            `,
      [
        warehouse_code.trim(),
        warehouse_name.trim(),
        location || null,
        manager_name || null,
        contact_number || null,
      ],
    );

    res.status(201).json({
      success: true,
      message: "Warehouse created successfully.",
      warehouseId: result.insertId,
    });
  } catch (error) {
    console.error("Create Warehouse Error:", error);

    res.status(error.code === "ER_DUP_ENTRY" ? 409 : 500).json({
      success: false,
      message:
        error.code === "ER_DUP_ENTRY"
          ? "Warehouse code already exists."
          : "Unable to create warehouse.",
    });
  }
};

// ==========================================
// 8. GET STOCK
// ==========================================

exports.getInventoryStock = async (req, res) => {
  try {
    const [stock] = await db.query(`
            SELECT
                s.id,
                i.id AS item_id,
                i.item_code,
                i.item_name,
                i.category,
                i.unit,
                w.id AS warehouse_id,
                w.warehouse_name,
                s.quantity,
                s.reserved_quantity,
                s.available_quantity,

                CASE
                    WHEN s.available_quantity = 0
                        THEN 'Out of Stock'

                    WHEN s.available_quantity <= i.minimum_stock
                        THEN 'Low Stock'

                    ELSE 'In Stock'
                END AS stock_status

            FROM inventory_stock s

            INNER JOIN inventory_items i
                ON i.id = s.item_id

            INNER JOIN warehouses w
                ON w.id = s.warehouse_id

            ORDER BY i.item_name, w.warehouse_name
        `);

    res.json({
      success: true,
      stock,
    });
  } catch (error) {
    console.error("Get Inventory Stock Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch stock.",
    });
  }
};

// ==========================================
// 9. STOCK ADJUSTMENT
// ==========================================

exports.adjustStock = async (req, res) => {
  const connection = await db.getConnection();

  let transactionStarted = false;

  try {
    const {
      item_id,
      warehouse_id,
      adjustment_type,
      quantity,
      reason,
      remarks,
    } = req.body;

    const adjustmentQuantity = Number(quantity);
    const itemId = Number(item_id);
    const warehouseId = Number(warehouse_id);

    if (
      !isValidPositiveId(itemId) ||
      !isValidPositiveId(warehouseId) ||
      !["IN", "OUT"].includes(adjustment_type) ||
      !Number.isInteger(adjustmentQuantity) ||
      adjustmentQuantity <= 0 ||
      !reason
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Provide valid item, warehouse, adjustment type, quantity and reason.",
      });
    }

    await connection.beginTransaction();
    transactionStarted = true;

    // --------------------------------------
    // CHECK ACTIVE ITEM
    // --------------------------------------

    const [items] = await connection.query(
      `
                SELECT id
                FROM inventory_items
                WHERE id = ?
                  AND item_status = 'Active'
                FOR UPDATE
            `,
      [itemId],
    );

    // --------------------------------------
    // CHECK ACTIVE WAREHOUSE
    // --------------------------------------

    const [warehouses] = await connection.query(
      `
                SELECT id
                FROM warehouses
                WHERE id = ?
                  AND warehouse_status = 'Active'
                FOR UPDATE
            `,
      [warehouseId],
    );

    if (!items.length || !warehouses.length) {
      await connection.rollback();
      transactionStarted = false;

      return res.status(404).json({
        success: false,
        message: "Active item or warehouse not found.",
      });
    }

    // --------------------------------------
    // CREATE STOCK ROW IF NOT EXISTS
    // --------------------------------------

    await connection.query(
      `
                INSERT IGNORE INTO inventory_stock (
                    item_id,
                    warehouse_id,
                    quantity,
                    reserved_quantity
                )
                VALUES (?, ?, 0, 0)
            `,
      [itemId, warehouseId],
    );

    // --------------------------------------
    // LOCK CURRENT STOCK
    // --------------------------------------

    const [stockRows] = await connection.query(
      `
                SELECT
                    quantity,
                    reserved_quantity
                FROM inventory_stock
                WHERE item_id = ?
                  AND warehouse_id = ?
                FOR UPDATE
            `,
      [itemId, warehouseId],
    );

    const currentStock = Number(stockRows[0].quantity);
    const reservedStock = Number(stockRows[0].reserved_quantity);

    const availableStock = currentStock - reservedStock;

    if (adjustment_type === "OUT" && adjustmentQuantity > availableStock) {
      await connection.rollback();
      transactionStarted = false;

      return res.status(409).json({
        success: false,
        message: "Insufficient available stock.",
      });
    }

    const newStock =
      adjustment_type === "IN"
        ? currentStock + adjustmentQuantity
        : currentStock - adjustmentQuantity;

    // --------------------------------------
    // UPDATE STOCK
    // --------------------------------------

    await connection.query(
      `
                UPDATE inventory_stock
                SET quantity = ?
                WHERE item_id = ?
                  AND warehouse_id = ?
            `,
      [newStock, itemId, warehouseId],
    );

    // --------------------------------------
    // RECORD STOCK MOVEMENT
    // --------------------------------------

    const movementNumber = makeMovementNumber("ADJ");

    await connection.query(
      `
                INSERT INTO stock_movements (
                    movement_number,
                    item_id,
                    warehouse_id,
                    movement_type,
                    quantity,
                    reference_type,
                    reason,
                    remarks
                )
                VALUES (?, ?, ?, ?, ?, 'MANUAL_ADJUSTMENT', ?, ?)
            `,
      [
        movementNumber,
        itemId,
        warehouseId,
        adjustment_type === "IN" ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT",
        adjustmentQuantity,
        reason,
        remarks || null,
      ],
    );

    await connection.commit();
    transactionStarted = false;

    res.json({
      success: true,
      message: "Stock adjusted successfully.",
      movementNumber,
      previousStock: currentStock,
      newStock,
    });
  } catch (error) {
    if (transactionStarted) {
      await connection.rollback();
    }

    console.error("Stock Adjustment Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to adjust stock.",
    });
  } finally {
    connection.release();
  }
};

// ==========================================
// 10. STOCK MOVEMENT HISTORY
// ==========================================

exports.getStockMovements = async (req, res) => {
  try {
    const [movements] = await db.query(`
            SELECT
                m.*,
                i.item_code,
                i.item_name,
                i.unit,
                w.warehouse_name

            FROM stock_movements m

            INNER JOIN inventory_items i
                ON i.id = m.item_id

            INNER JOIN warehouses w
                ON w.id = m.warehouse_id

            ORDER BY m.transaction_date DESC, m.id DESC
        `);

    res.json({
      success: true,
      movements,
    });
  } catch (error) {
    console.error("Get Stock Movements Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch stock movements.",
    });
  }
};
// ==========================================
// 11. STOCK TRANSFER
// ==========================================

exports.transferStock = async (req, res) => {
  const connection = await db.getConnection();

  try {
    const {
      item_id,
      source_warehouse_id,
      destination_warehouse_id,
      quantity,
      reference,
      remarks,
    } = req.body;

    const itemId = Number(item_id);
    const sourceId = Number(source_warehouse_id);
    const destinationId = Number(destination_warehouse_id);
    const qty = Number(quantity);

    if (
      !Number.isInteger(itemId) ||
      itemId <= 0 ||
      !Number.isInteger(sourceId) ||
      sourceId <= 0 ||
      !Number.isInteger(destinationId) ||
      destinationId <= 0 ||
      !Number.isInteger(qty) ||
      qty <= 0 ||
      sourceId === destinationId
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide valid item, warehouses and transfer quantity.",
      });
    }

    await connection.beginTransaction();

    const [items] = await connection.query(
      `SELECT id
       FROM inventory_items
       WHERE id = ? AND item_status = 'Active'
       FOR UPDATE`,
      [itemId],
    );

    const [warehouses] = await connection.query(
      `SELECT id
       FROM warehouses
       WHERE id IN (?, ?)
         AND warehouse_status = 'Active'
       FOR UPDATE`,
      [sourceId, destinationId],
    );

    if (items.length === 0 || warehouses.length !== 2) {
      throw new Error("Active item or warehouse not found.");
    }

    await connection.query(
      `INSERT IGNORE INTO inventory_stock
       (item_id, warehouse_id, quantity, reserved_quantity)
       VALUES (?, ?, 0, 0), (?, ?, 0, 0)`,
      [itemId, sourceId, itemId, destinationId],
    );

    const [stockRows] = await connection.query(
      `SELECT warehouse_id, quantity, reserved_quantity
       FROM inventory_stock
       WHERE item_id = ?
         AND warehouse_id IN (?, ?)
       ORDER BY warehouse_id
       FOR UPDATE`,
      [itemId, sourceId, destinationId],
    );

    const sourceStock = stockRows.find(
      (row) => Number(row.warehouse_id) === sourceId,
    );

    const destinationStock = stockRows.find(
      (row) => Number(row.warehouse_id) === destinationId,
    );

    if (!sourceStock || !destinationStock) {
      throw new Error("Unable to retrieve warehouse stock.");
    }

    const available =
      Number(sourceStock.quantity) - Number(sourceStock.reserved_quantity);

    if (qty > available) {
      throw new Error(
        `Insufficient available stock. Available quantity: ${available}`,
      );
    }

    const newSource = Number(sourceStock.quantity) - qty;
    const newDestination = Number(destinationStock.quantity) + qty;

    await connection.query(
      `UPDATE inventory_stock
       SET quantity = ?
       WHERE item_id = ? AND warehouse_id = ?`,
      [newSource, itemId, sourceId],
    );

    await connection.query(
      `UPDATE inventory_stock
       SET quantity = ?
       WHERE item_id = ? AND warehouse_id = ?`,
      [newDestination, itemId, destinationId],
    );

    const movementNumber = `TRF-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

    await connection.query(
      `INSERT INTO stock_movements
       (movement_number, item_id, warehouse_id, movement_type,
        quantity, reference_type, reference_id, reason, remarks)
       VALUES
       (?, ?, ?, 'TRANSFER_OUT', ?, 'STOCK_TRANSFER', NULL, ?, ?),
       (?, ?, ?, 'TRANSFER_IN', ?, 'STOCK_TRANSFER', NULL, ?, ?)`,
      [
        movementNumber + "-OUT",
        itemId,
        sourceId,
        qty,
        "Stock transferred to another warehouse",
        remarks || reference || null,

        movementNumber + "-IN",
        itemId,
        destinationId,
        qty,
        "Stock received from another warehouse",
        remarks || reference || null,
      ],
    );

    await connection.commit();

    res.json({
      success: true,
      message: "Stock transferred successfully.",
      movementNumber,
      sourceBalance: newSource,
      destinationBalance: newDestination,
    });
  } catch (error) {
    await connection.rollback();

    console.error("Stock Transfer Error:", error);

    res.status(400).json({
      success: false,
      message: error.message || "Unable to transfer stock.",
    });
  } finally {
    connection.release();
  }
};
