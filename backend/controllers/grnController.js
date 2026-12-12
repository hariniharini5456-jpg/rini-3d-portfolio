const db = require("../config/db");

// ==================================================
// HELPERS
// ==================================================

const makeGRNNumber = () => {
  const date = new Date();

  const ymd = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("");

  return `GRN-${ymd}-${Date.now().toString().slice(-6)}`;
};

const makeMovementNumber = () => {
  return `GRN-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
};

// ==================================================
// CALCULATE GRN STATUS
// ==================================================

const calculateGRNStatus = (items, draft) => {
  if (draft) return "Pending";

  const received = items.reduce(
    (sum, item) => sum + Number(item.received || 0),
    0,
  );

  const accepted = items.reduce(
    (sum, item) => sum + Number(item.accepted || 0),
    0,
  );

  const damaged = items.reduce(
    (sum, item) => sum + Number(item.damaged || 0),
    0,
  );

  const rejected = items.reduce(
    (sum, item) => sum + Number(item.rejected || 0),
    0,
  );

  if (received === 0) return "Pending";

  if (accepted === 0 && damaged + rejected >= received) {
    return "Rejected";
  }

  if (damaged > 0 || rejected > 0) {
    return "Under Inspection";
  }

  if (
    items.some((item) => Number(item.received || 0) < Number(item.ordered || 0))
  ) {
    return "Partial";
  }

  return "Accepted";
};

// ==================================================
// VALIDATE ITEMS
// ==================================================

const validateItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Please select at least one item for this GRN.");
  }

  const usedItems = new Set();

  for (const item of items) {
    const poItemId = Number(item.poItemId);

    const received = Number(item.received || 0);
    const accepted = Number(item.accepted || 0);
    const damaged = Number(item.damaged || 0);
    const rejected = Number(item.rejected || 0);
    const ordered = Number(item.ordered || 0);

    if (!Number.isInteger(poItemId) || poItemId <= 0) {
      throw new Error("Invalid Purchase Order item.");
    }

    if (usedItems.has(poItemId)) {
      throw new Error("Duplicate Purchase Order items are not allowed.");
    }

    usedItems.add(poItemId);

    if (
      !Number.isInteger(received) ||
      !Number.isInteger(accepted) ||
      !Number.isInteger(damaged) ||
      !Number.isInteger(rejected) ||
      received < 0 ||
      accepted < 0 ||
      damaged < 0 ||
      rejected < 0
    ) {
      throw new Error("Quantities must be valid non-negative whole numbers.");
    }

    if (received > ordered) {
      throw new Error(
        `Received quantity cannot exceed ordered quantity for ${item.name}.`,
      );
    }

    if (accepted + damaged + rejected > received) {
      throw new Error(
        `Accepted, damaged and rejected quantities cannot exceed received quantity for ${item.name}.`,
      );
    }
  }
};

// ==================================================
// GET PURCHASE ORDER
// ==================================================

const getPurchaseOrder = async (connection, poNumber) => {
  const [rows] = await connection.execute(
    `SELECT
        po.id,
        po.po_number,
        po.supplier_id,
        po.order_status,
        po.expected_delivery_date,
        s.supplier_name
     FROM purchase_orders po
     INNER JOIN suppliers s ON s.id = po.supplier_id
     WHERE po.po_number = ?
     FOR UPDATE`,
    [poNumber],
  );

  return rows[0];
};

// ==================================================
// GET PURCHASE ORDER ITEMS
// ==================================================

const getPurchaseOrderItems = async (connection, poId) => {
  const [rows] = await connection.execute(
    `SELECT
        id,
        item_name,
        quantity,
        received_quantity,
        unit,
        unit_price
     FROM purchase_order_items
     WHERE purchase_order_id = ?
     ORDER BY id`,
    [poId],
  );

  return rows;
};

// ==================================================
// NORMALIZE GRN ITEMS
// ==================================================

const normalizeGRNItems = (items, poItems) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Please select at least one item for this GRN.");
  }

  const poItemMap = new Map(poItems.map((item) => [Number(item.id), item]));

  const normalizedItems = items.map((item) => {
    const poItem = poItemMap.get(Number(item.poItemId));

    if (!poItem) {
      throw new Error("Invalid Purchase Order item selected.");
    }

    return {
      poItemId: Number(item.poItemId),
      name: poItem.item_name,
      ordered: Number(poItem.quantity),
      received: Number(item.received || 0),
      accepted: Number(item.accepted || 0),
      damaged: Number(item.damaged || 0),
      rejected: Number(item.rejected || 0),
      rate: Number(poItem.unit_price || 0),
      unit: poItem.unit || "Nos",
    };
  });

  validateItems(normalizedItems);

  return normalizedItems;
};

// ==================================================
// INVENTORY STOCK INTEGRATION
// Updates inventory_items, inventory_stock,
// and stock_movements.
// Only accepted quantities affect stock.
// ==================================================

const updateInventoryStock = async (
  connection,
  item,
  warehouseName,
  quantityDelta,
  grnId,
) => {
  const delta = Number(quantityDelta || 0);

  if (delta === 0) return;

  const selectedWarehouse = warehouseName || "Main Store";

  // ----------------------------------------------
  // 1. FIND ACTIVE WAREHOUSE
  // ----------------------------------------------

  const [warehouseRows] = await connection.execute(
    `SELECT id
     FROM warehouses
     WHERE warehouse_name = ?
       AND warehouse_status = 'Active'
     FOR UPDATE`,
    [selectedWarehouse],
  );

  if (!warehouseRows.length) {
    throw new Error(`Warehouse '${selectedWarehouse}' not found or inactive.`);
  }

  const warehouseId = warehouseRows[0].id;

  // ----------------------------------------------
  // 2. FIND INVENTORY ITEM BY EXACT ITEM CODE
  // ----------------------------------------------

  const itemCode = `ITEM-${item.poItemId}`;

  const [codeRows] = await connection.execute(
    `SELECT id
     FROM inventory_items
     WHERE item_code = ?
     FOR UPDATE`,
    [itemCode],
  );

  let inventoryItemId;

  if (codeRows.length > 0) {
    inventoryItemId = codeRows[0].id;
  } else {
    // --------------------------------------------
    // 3. IF CODE NOT FOUND, CHECK EXACT ITEM NAME
    // AND UNIT TO AVOID DUPLICATE MASTER ITEMS
    // --------------------------------------------

    const [nameRows] = await connection.execute(
      `SELECT id
       FROM inventory_items
       WHERE item_name = ?
         AND unit = ?
         AND item_status = 'Active'
       ORDER BY id
       LIMIT 2
       FOR UPDATE`,
      [item.name, item.unit || "Nos"],
    );

    if (nameRows.length > 1) {
      throw new Error(
        `Multiple inventory items found for '${item.name}'. Please check the Inventory item master.`,
      );
    }

    if (nameRows.length === 1) {
      inventoryItemId = nameRows[0].id;
    } else {
      // ------------------------------------------
      // 4. CREATE INVENTORY ITEM IF NOT FOUND
      // ------------------------------------------

      if (delta < 0) {
        throw new Error(
          `Inventory item '${item.name}' not found. Cannot reverse stock.`,
        );
      }

      const [insertItem] = await connection.execute(
        `INSERT INTO inventory_items
          (
            item_code,
            item_name,
            unit,
            unit_price
          )
         VALUES (?, ?, ?, ?)`,
        [itemCode, item.name, item.unit || "Nos", Number(item.rate || 0)],
      );

      inventoryItemId = insertItem.insertId;
    }
  }

  // ----------------------------------------------
  // 5. CREATE WAREHOUSE STOCK ROW IF NOT EXISTS
  // ----------------------------------------------

  await connection.execute(
    `INSERT IGNORE INTO inventory_stock
      (
        item_id,
        warehouse_id,
        quantity,
        reserved_quantity
      )
     VALUES (?, ?, 0, 0)`,
    [inventoryItemId, warehouseId],
  );

  // ----------------------------------------------
  // 6. LOCK CURRENT STOCK
  // ----------------------------------------------

  const [stockRows] = await connection.execute(
    `SELECT
        quantity,
        reserved_quantity
     FROM inventory_stock
     WHERE item_id = ?
       AND warehouse_id = ?
     FOR UPDATE`,
    [inventoryItemId, warehouseId],
  );

  if (!stockRows.length) {
    throw new Error("Unable to find or create inventory stock record.");
  }

  const currentStock = Number(stockRows[0].quantity);
  const reservedStock = Number(stockRows[0].reserved_quantity);

  const newStock = currentStock + delta;

  if (newStock < 0) {
    throw new Error(`Insufficient stock to reverse ${item.name}.`);
  }

  if (newStock < reservedStock) {
    throw new Error(
      `Cannot reduce ${item.name} stock below its reserved quantity.`,
    );
  }

  // ----------------------------------------------
  // 7. UPDATE INVENTORY STOCK
  // ----------------------------------------------

  await connection.execute(
    `UPDATE inventory_stock
     SET quantity = ?
     WHERE item_id = ?
       AND warehouse_id = ?`,
    [newStock, inventoryItemId, warehouseId],
  );

  // ----------------------------------------------
  // 8. INSERT STOCK MOVEMENT
  // ----------------------------------------------

  const movementNumber = makeMovementNumber();

  await connection.execute(
    `INSERT INTO stock_movements
      (
        movement_number,
        item_id,
        warehouse_id,
        movement_type,
        quantity,
        reference_type,
        reference_id,
        reason,
        remarks
      )
     VALUES (?, ?, ?, ?, ?, 'GRN', ?, ?, ?)`,
    [
      movementNumber,
      inventoryItemId,
      warehouseId,
      delta > 0 ? "IN" : "OUT",
      Math.abs(delta),
      grnId,
      delta > 0 ? "Goods received" : "GRN stock reversal",
      `GRN reference: ${grnId}`,
    ],
  );
};

// ==================================================
// RECALCULATE PURCHASE ORDER
// ==================================================

const recalculatePurchaseOrder = async (connection, poId) => {
  const [items] = await connection.execute(
    `SELECT
        poi.id,
        poi.quantity,
        COALESCE(
          SUM(
            CASE
              WHEN grn.grn_status <> 'Pending'
              THEN gri.received_quantity
              ELSE 0
            END
          ),
          0
        ) AS total_received
     FROM purchase_order_items poi
     LEFT JOIN goods_received_items gri
       ON gri.po_item_id = poi.id
     LEFT JOIN goods_received_notes grn
       ON grn.id = gri.grn_id
     WHERE poi.purchase_order_id = ?
     GROUP BY poi.id, poi.quantity`,
    [poId],
  );

  let allCompleted = items.length > 0;
  let anyReceived = false;

  for (const item of items) {
    const received = Number(item.total_received || 0);
    const ordered = Number(item.quantity || 0);

    anyReceived = anyReceived || received > 0;

    if (received < ordered) {
      allCompleted = false;
    }

    await connection.execute(
      `UPDATE purchase_order_items
       SET received_quantity = ?
       WHERE id = ?`,
      [received, item.id],
    );
  }

  let status = "Issued";

  if (allCompleted) {
    status = "Completed";
  } else if (anyReceived) {
    status = "Partially Received";
  }

  await connection.execute(
    `UPDATE purchase_orders
     SET order_status = ?
     WHERE id = ?`,
    [status, poId],
  );
};

// ==================================================
// GET ELIGIBLE PURCHASE ORDERS
// ==================================================

exports.getEligiblePurchaseOrders = async (req, res) => {
  try {
    const [orders] = await db.execute(
      `SELECT
          po.id,
          po.po_number,
          po.supplier_id,
          po.order_date,
          po.expected_delivery_date,
          po.order_status,
          s.supplier_name
       FROM purchase_orders po
       INNER JOIN suppliers s ON s.id = po.supplier_id
       WHERE po.order_status IN ('Issued', 'Partially Received')
       ORDER BY po.id DESC`,
    );

    const result = [];

    for (const order of orders) {
      const [items] = await db.execute(
        `SELECT
            poi.id AS po_item_id,
            poi.item_name,
            poi.quantity,
            poi.received_quantity,
            poi.unit,
            poi.unit_price
         FROM purchase_order_items poi
         WHERE poi.purchase_order_id = ?
         ORDER BY poi.id`,
        [order.id],
      );

      const remainingItems = [];

      for (const item of items) {
        const remaining =
          Number(item.quantity) - Number(item.received_quantity || 0);

        if (remaining > 0) {
          remainingItems.push({
            poItemId: item.po_item_id,
            code: `ITEM-${item.po_item_id}`,
            name: item.item_name,
            ordered: Number(item.quantity),
            previouslyReceived: Number(item.received_quantity || 0),
            remaining,
            unit: item.unit || "Nos",
            rate: Number(item.unit_price || 0),
          });
        }
      }

      if (remainingItems.length > 0) {
        result.push({
          id: order.id,
          poNo: order.po_number,
          supplierId: order.supplier_id,
          supplier: order.supplier_name,
          expectedDeliveryDate: order.expected_delivery_date,
          items: remainingItems,
        });
      }
    }

    res.status(200).json({
      success: true,
      purchaseOrders: result,
    });
  } catch (error) {
    console.error("Eligible PO Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to load eligible purchase orders.",
      error: error.message,
    });
  }
};

// ==================================================
// GET ALL GRNs
// ==================================================

exports.getAllGRNs = async (req, res) => {
  try {
    const [records] = await db.execute(
      `SELECT
          grn.id,
          grn.grn_number,
          grn.purchase_order_id,
          grn.supplier_id,
          grn.grn_date,
          grn.invoice_number,
          grn.invoice_date,
          grn.receipt_location,
          grn.remarks,
          grn.grn_status,
          po.po_number,
          s.supplier_name
       FROM goods_received_notes grn
       INNER JOIN purchase_orders po
         ON po.id = grn.purchase_order_id
       INNER JOIN suppliers s
         ON s.id = grn.supplier_id
       ORDER BY grn.id DESC`,
    );

    const output = [];

    for (const record of records) {
      const [items] = await db.execute(
        `SELECT
            gri.id,
            gri.po_item_id,
            gri.item_code,
            gri.item_name,
            gri.ordered_quantity,
            gri.received_quantity,
            gri.accepted_quantity,
            gri.damaged_quantity,
            gri.rejected_quantity,
            gri.unit_price,
            poi.unit
         FROM goods_received_items gri
         INNER JOIN purchase_order_items poi
           ON poi.id = gri.po_item_id
         WHERE gri.grn_id = ?
         ORDER BY gri.id`,
        [record.id],
      );

      output.push({
        id: record.id,
        grnNo: record.grn_number,
        date: record.grn_date,
        poNo: record.po_number,
        supplier: record.supplier_name,
        supplierId: record.supplier_id,
        invoiceNo: record.invoice_number || "",
        invoiceDate: record.invoice_date || "",
        location: record.receipt_location || "Main Store",
        remarks: record.remarks || "",
        status: record.grn_status,

        items: items.map((item) => ({
          id: item.id,
          poItemId: item.po_item_id,
          code: item.item_code || `ITEM-${item.po_item_id}`,
          name: item.item_name,
          ordered: Number(item.ordered_quantity),
          received: Number(item.received_quantity),
          accepted: Number(item.accepted_quantity),
          damaged: Number(item.damaged_quantity),
          rejected: Number(item.rejected_quantity),
          rate: Number(item.unit_price),
          unit: item.unit || "Nos",
        })),
      });
    }

    res.status(200).json({
      success: true,
      records: output,
    });
  } catch (error) {
    console.error("Get GRNs Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch GRN records.",
      error: error.message,
    });
  }
};

// ==================================================
// GET SINGLE GRN
// ==================================================

exports.getGRNById = async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT
          grn.*,
          po.po_number,
          s.supplier_name
       FROM goods_received_notes grn
       INNER JOIN purchase_orders po
         ON po.id = grn.purchase_order_id
       INNER JOIN suppliers s
         ON s.id = grn.supplier_id
       WHERE grn.id = ?`,
      [req.params.id],
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: "GRN not found.",
      });
    }

    const record = rows[0];

    const [items] = await db.execute(
      `SELECT
          gri.*,
          poi.unit
       FROM goods_received_items gri
       INNER JOIN purchase_order_items poi
         ON poi.id = gri.po_item_id
       WHERE gri.grn_id = ?`,
      [record.id],
    );

    res.status(200).json({
      success: true,

      record: {
        ...record,
        grnNo: record.grn_number,
        poNo: record.po_number,
        supplier: record.supplier_name,
        date: record.grn_date,
        invoiceNo: record.invoice_number,
        invoiceDate: record.invoice_date,
        location: record.receipt_location,
        status: record.grn_status,

        items: items.map((item) => ({
          id: item.id,
          poItemId: item.po_item_id,
          code: item.item_code || `ITEM-${item.po_item_id}`,
          name: item.item_name,
          ordered: Number(item.ordered_quantity),
          received: Number(item.received_quantity),
          accepted: Number(item.accepted_quantity),
          damaged: Number(item.damaged_quantity),
          rejected: Number(item.rejected_quantity),
          rate: Number(item.unit_price),
          unit: item.unit || "Nos",
        })),
      },
    });
  } catch (error) {
    console.error("Get GRN Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch GRN.",
      error: error.message,
    });
  }
};

// ==================================================
// CREATE GRN
// ==================================================

exports.createGRN = async (req, res) => {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const {
      poNo,
      date,
      location,
      invoiceNo,
      invoiceDate,
      remarks,
      items,
      draft = false,
    } = req.body;

    if (!poNo || !date) {
      throw new Error("Purchase Order and GRN date are required.");
    }

    if (!Array.isArray(items) || items.length === 0) {
      throw new Error("Please select at least one item for this GRN.");
    }

    const po = await getPurchaseOrder(connection, poNo);

    if (!po) {
      throw new Error("Purchase Order not found.");
    }

    if (!["Issued", "Partially Received"].includes(po.order_status)) {
      throw new Error("This Purchase Order is not available for GRN.");
    }

    const poItems = await getPurchaseOrderItems(connection, po.id);

    const normalizedItems = normalizeGRNItems(items, poItems);

    const status = calculateGRNStatus(normalizedItems, Boolean(draft));

    const grnNumber = makeGRNNumber();

    const [insertResult] = await connection.execute(
      `INSERT INTO goods_received_notes
        (
          grn_number,
          purchase_order_id,
          supplier_id,
          grn_date,
          invoice_number,
          invoice_date,
          receipt_location,
          remarks,
          grn_status
        )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        grnNumber,
        po.id,
        po.supplier_id,
        date,
        invoiceNo || null,
        invoiceDate || null,
        location || "Main Store",
        remarks || null,
        status,
      ],
    );

    const grnId = insertResult.insertId;

    for (const item of normalizedItems) {
      // Check cumulative received quantity.
      if (!draft) {
        const [receivedRows] = await connection.execute(
          `SELECT
              COALESCE(SUM(gri.received_quantity), 0) AS already_received
           FROM goods_received_items gri
           INNER JOIN goods_received_notes grn
             ON grn.id = gri.grn_id
           WHERE gri.po_item_id = ?
             AND grn.grn_status <> 'Pending'`,
          [item.poItemId],
        );

        const alreadyReceived = Number(receivedRows[0].already_received || 0);

        if (alreadyReceived + item.received > item.ordered) {
          throw new Error(
            `Total received quantity exceeds PO quantity for ${item.name}.`,
          );
        }
      }

      await connection.execute(
        `INSERT INTO goods_received_items
          (
            grn_id,
            po_item_id,
            item_code,
            item_name,
            ordered_quantity,
            received_quantity,
            accepted_quantity,
            damaged_quantity,
            rejected_quantity,
            unit_price
          )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          grnId,
          item.poItemId,
          `ITEM-${item.poItemId}`,
          item.name,
          item.ordered,
          item.received,
          item.accepted,
          item.damaged,
          item.rejected,
          item.rate,
        ],
      );

      // Only accepted quantities enter inventory.
      if (!draft && item.accepted > 0) {
        await updateInventoryStock(
          connection,
          item,
          location || "Main Store",
          item.accepted,
          grnId,
        );
      }
    }

    if (!draft) {
      await recalculatePurchaseOrder(connection, po.id);
    }

    await connection.commit();

    res.status(201).json({
      success: true,
      message: draft
        ? "GRN saved as draft successfully."
        : "GRN created successfully and stock updated.",
      id: grnId,
      grnNo: grnNumber,
      status,
    });
  } catch (error) {
    await connection.rollback();

    console.error("Create GRN Error:", error);

    res.status(400).json({
      success: false,
      message: error.message || "Failed to create GRN.",
    });
  } finally {
    connection.release();
  }
};

// ==================================================
// UPDATE GRN
// ==================================================

exports.updateGRN = async (req, res) => {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const grnId = Number(req.params.id);

    const {
      poNo,
      date,
      location,
      invoiceNo,
      invoiceDate,
      remarks,
      items,
      draft = false,
    } = req.body;

    if (!Number.isInteger(grnId) || grnId <= 0) {
      throw new Error("Invalid GRN ID.");
    }

    if (!poNo || !date) {
      throw new Error("Purchase Order and GRN date are required.");
    }

    if (!Array.isArray(items) || items.length === 0) {
      throw new Error("Please select at least one item for this GRN.");
    }

    const [oldRows] = await connection.execute(
      `SELECT *
       FROM goods_received_notes
       WHERE id = ?
       FOR UPDATE`,
      [grnId],
    );

    if (!oldRows.length) {
      throw new Error("GRN not found.");
    }

    const oldGRN = oldRows[0];

    const po = await getPurchaseOrder(connection, poNo);

    if (!po) {
      throw new Error("Purchase Order not found.");
    }

    if (Number(po.id) !== Number(oldGRN.purchase_order_id)) {
      throw new Error(
        "Changing the Purchase Order of an existing GRN is not allowed.",
      );
    }

    const poItems = await getPurchaseOrderItems(connection, po.id);

    const normalizedItems = normalizeGRNItems(items, poItems);

    // Load old GRN items with their actual PO units.
    const [oldItems] = await connection.execute(
      `SELECT
          gri.*,
          COALESCE(poi.unit, 'Nos') AS unit
       FROM goods_received_items gri
       LEFT JOIN purchase_order_items poi
         ON poi.id = gri.po_item_id
       WHERE gri.grn_id = ?
       FOR UPDATE`,
      [grnId],
    );

    // Reverse previous accepted stock.
    if (oldGRN.grn_status !== "Pending") {
      for (const oldItem of oldItems) {
        if (Number(oldItem.accepted_quantity) > 0) {
          await updateInventoryStock(
            connection,
            {
              poItemId: oldItem.po_item_id,
              name: oldItem.item_name,
              unit: oldItem.unit || "Nos",
              rate: oldItem.unit_price,
            },
            oldGRN.receipt_location || "Main Store",
            -Number(oldItem.accepted_quantity),
            grnId,
          );
        }
      }
    }

    const status = calculateGRNStatus(normalizedItems, Boolean(draft));

    await connection.execute(
      `UPDATE goods_received_notes
       SET grn_date = ?,
           invoice_number = ?,
           invoice_date = ?,
           receipt_location = ?,
           remarks = ?,
           grn_status = ?
       WHERE id = ?`,
      [
        date,
        invoiceNo || null,
        invoiceDate || null,
        location || "Main Store",
        remarks || null,
        status,
        grnId,
      ],
    );

    await connection.execute(
      `DELETE FROM goods_received_items
       WHERE grn_id = ?`,
      [grnId],
    );

    for (const item of normalizedItems) {
      // Exclude the current GRN while checking cumulative receipt.
      if (!draft) {
        const [receivedRows] = await connection.execute(
          `SELECT
              COALESCE(SUM(gri.received_quantity), 0) AS already_received
           FROM goods_received_items gri
           INNER JOIN goods_received_notes grn
             ON grn.id = gri.grn_id
           WHERE gri.po_item_id = ?
             AND grn.grn_status <> 'Pending'
             AND grn.id <> ?`,
          [item.poItemId, grnId],
        );

        const alreadyReceived = Number(receivedRows[0].already_received || 0);

        if (alreadyReceived + item.received > item.ordered) {
          throw new Error(
            `Total received quantity exceeds PO quantity for ${item.name}.`,
          );
        }
      }

      await connection.execute(
        `INSERT INTO goods_received_items
          (
            grn_id,
            po_item_id,
            item_code,
            item_name,
            ordered_quantity,
            received_quantity,
            accepted_quantity,
            damaged_quantity,
            rejected_quantity,
            unit_price
          )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          grnId,
          item.poItemId,
          `ITEM-${item.poItemId}`,
          item.name,
          item.ordered,
          item.received,
          item.accepted,
          item.damaged,
          item.rejected,
          item.rate,
        ],
      );

      // Add new accepted stock if this is not a draft.
      if (!draft && item.accepted > 0) {
        await updateInventoryStock(
          connection,
          item,
          location || "Main Store",
          item.accepted,
          grnId,
        );
      }
    }

    await recalculatePurchaseOrder(connection, po.id);

    await connection.commit();

    res.status(200).json({
      success: true,
      message: "GRN updated successfully.",
      status,
    });
  } catch (error) {
    await connection.rollback();

    console.error("Update GRN Error:", error);

    res.status(400).json({
      success: false,
      message: error.message || "Failed to update GRN.",
    });
  } finally {
    connection.release();
  }
};

// ==================================================
// DELETE GRN
// ==================================================

exports.deleteGRN = async (req, res) => {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const grnId = Number(req.params.id);

    if (!Number.isInteger(grnId) || grnId <= 0) {
      throw new Error("Invalid GRN ID.");
    }

    const [rows] = await connection.execute(
      `SELECT *
       FROM goods_received_notes
       WHERE id = ?
       FOR UPDATE`,
      [grnId],
    );

    if (!rows.length) {
      throw new Error("GRN not found.");
    }

    const grn = rows[0];

    // Load old items with actual PO units.
    const [items] = await connection.execute(
      `SELECT
          gri.*,
          COALESCE(poi.unit, 'Nos') AS unit
       FROM goods_received_items gri
       LEFT JOIN purchase_order_items poi
         ON poi.id = gri.po_item_id
       WHERE gri.grn_id = ?
       FOR UPDATE`,
      [grnId],
    );

    // Reverse accepted stock for non-draft GRNs.
    if (grn.grn_status !== "Pending") {
      for (const item of items) {
        if (Number(item.accepted_quantity) > 0) {
          await updateInventoryStock(
            connection,
            {
              poItemId: item.po_item_id,
              name: item.item_name,
              unit: item.unit || "Nos",
              rate: item.unit_price,
            },
            grn.receipt_location || "Main Store",
            -Number(item.accepted_quantity),
            grnId,
          );
        }
      }
    }

    await connection.execute(
      `DELETE FROM goods_received_notes
       WHERE id = ?`,
      [grnId],
    );

    await recalculatePurchaseOrder(connection, grn.purchase_order_id);

    await connection.commit();

    res.status(200).json({
      success: true,
      message: "GRN deleted and stock adjusted successfully.",
    });
  } catch (error) {
    await connection.rollback();

    console.error("Delete GRN Error:", error);

    res.status(400).json({
      success: false,
      message: error.message || "Failed to delete GRN.",
    });
  } finally {
    connection.release();
  }
};
