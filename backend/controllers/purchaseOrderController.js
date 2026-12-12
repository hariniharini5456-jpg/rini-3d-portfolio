const db = require("../config/db");

// GET /api/purchase-orders
exports.getAllPurchaseOrders = async (req, res) => {
  try {
    const { status, period, startDate, endDate, search } = req.query;

    const allowedStatuses = [
      "Draft",
      "Issued",
      "Partially Received",
      "Completed",
      "Cancelled",
    ];

    let where = [];
    let params = [];

    if (status && status !== "All") {
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid purchase order status.",
        });
      }
      where.push("po.order_status = ?");
      params.push(status);
    }

    if (period === "custom") {
      if (
        !startDate ||
        !endDate ||
        !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(endDate) ||
        startDate > endDate
      ) {
        return res.status(400).json({
          success: false,
          message: "Valid startDate and endDate are required.",
        });
      }

      where.push("po.order_date BETWEEN ? AND ?");
      params.push(startDate, endDate);
    }

    if (search && search.trim()) {
      where.push(
        `(po.po_number LIKE ? OR pr.pr_number LIKE ? OR
          s.supplier_name LIKE ? OR s.supplier_code LIKE ?)`,
      );
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term);
    }

    const whereSQL = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const [orders] = await db.query(
      `
      SELECT
        po.*,
        pr.pr_number,
        pr.requested_by,
        pr.employee_id,
        pr.department,
        s.supplier_code,
        s.supplier_name,
        s.company_name,
        s.phone,
        s.email
      FROM purchase_orders po
      INNER JOIN purchase_requisitions pr
        ON pr.id = po.requisition_id
      INNER JOIN suppliers s
        ON s.id = po.supplier_id
      ${whereSQL}
      ORDER BY po.created_at DESC
      `,
      params,
    );

    res.json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("Get purchase orders error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch purchase orders.",
      error: error.message,
    });
  }
};

// GET /api/purchase-orders/:id
exports.getPurchaseOrderById = async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid purchase order ID.",
      });
    }

    const [orders] = await db.query(
      `
      SELECT
        po.*,
        pr.pr_number,
        pr.request_date,
        pr.required_by_date,
        pr.requested_by,
        pr.employee_id,
        pr.department,
        pr.purpose,
        s.*
      FROM purchase_orders po
      INNER JOIN purchase_requisitions pr
        ON pr.id = po.requisition_id
      INNER JOIN suppliers s
        ON s.id = po.supplier_id
      WHERE po.id = ?
      LIMIT 1
      `,
      [id],
    );

    if (!orders.length) {
      return res.status(404).json({
        success: false,
        message: "Purchase order not found.",
      });
    }

    const [items] = await db.query(
      `
      SELECT *
      FROM purchase_order_items
      WHERE purchase_order_id = ?
      ORDER BY id ASC
      `,
      [id],
    );

    res.json({
      success: true,
      order: orders[0],
      items,
    });
  } catch (error) {
    console.error("Purchase order details error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch purchase order details.",
      error: error.message,
    });
  }
};

// POST /api/purchase-orders
// Create an order from an approved requisition
exports.createPurchaseOrder = async (req, res) => {
  let connection;

  try {
    const {
      requisition_id,
      supplier_id,
      order_date,
      expected_delivery_date,
      notes,
      items,
    } = req.body;

    if (
      !Number.isInteger(Number(requisition_id)) ||
      Number(requisition_id) <= 0 ||
      !Number.isInteger(Number(supplier_id)) ||
      Number(supplier_id) <= 0 ||
      !order_date ||
      !Array.isArray(items) ||
      !items.length
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Requisition, supplier, order date and at least one item are required.",
      });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(order_date)) {
      return res.status(400).json({
        success: false,
        message: "Order date must be in YYYY-MM-DD format.",
      });
    }

    if (
      expected_delivery_date &&
      !/^\d{4}-\d{2}-\d{2}$/.test(expected_delivery_date)
    ) {
      return res.status(400).json({
        success: false,
        message: "Expected delivery date must be in YYYY-MM-DD format.",
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    const [requisitions] = await connection.query(
      `
      SELECT id, pr_number, approval_status, status
      FROM purchase_requisitions
      WHERE id = ?
      FOR UPDATE
      `,
      [requisition_id],
    );

    if (!requisitions.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Requisition not found.",
      });
    }

    if (
      requisitions[0].approval_status !== "Approved" ||
      requisitions[0].status !== "Approved"
    ) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Only approved requisitions can become purchase orders.",
      });
    }

    const [existingOrders] = await connection.query(
      "SELECT id FROM purchase_orders WHERE requisition_id = ? LIMIT 1",
      [requisition_id],
    );

    if (existingOrders.length) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "A purchase order already exists for this requisition.",
      });
    }

    const [suppliers] = await connection.query(
      "SELECT id FROM suppliers WHERE id = ? AND status = 'active'",
      [supplier_id],
    );

    if (!suppliers.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Active supplier not found.",
      });
    }

    const [requestedItems] = await connection.query(
      `
      SELECT *
      FROM purchase_requisition_items
      WHERE requisition_id = ?
      ORDER BY id ASC
      `,
      [requisition_id],
    );

    if (!requestedItems.length) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "This requisition has no product items.",
      });
    }

    const suppliedItemMap = new Map();

    for (const item of items) {
      const itemId = Number(item.requisition_item_id);
      const unitPrice = Number(item.unit_price);

      if (
        !Number.isInteger(itemId) ||
        !Number.isFinite(unitPrice) ||
        unitPrice < 0
      ) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: "Every item needs a valid item ID and unit price.",
        });
      }

      if (suppliedItemMap.has(itemId)) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: "Duplicate requisition item supplied.",
        });
      }

      suppliedItemMap.set(itemId, unitPrice);
    }

    let subtotal = 0;

    for (const requestedItem of requestedItems) {
      const unitPrice = suppliedItemMap.has(requestedItem.id)
        ? suppliedItemMap.get(requestedItem.id)
        : Number(requestedItem.estimated_unit_price || 0);

      subtotal += Number(requestedItem.quantity) * unitPrice;
    }

    const taxAmount = Number(req.body.tax_amount || 0);

    if (!Number.isFinite(taxAmount) || taxAmount < 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Invalid tax amount.",
      });
    }

    const grandTotal = subtotal + taxAmount;

    const [lastOrder] = await connection.query(
      "SELECT id FROM purchase_orders ORDER BY id DESC LIMIT 1",
    );

    const nextNumber = (lastOrder[0]?.id || 0) + 1;
    const poNumber = `PO-${String(nextNumber).padStart(4, "0")}`;

    const [insertResult] = await connection.query(
      `
      INSERT INTO purchase_orders (
        po_number,
        requisition_id,
        supplier_id,
        order_date,
        expected_delivery_date,
        order_status,
        subtotal,
        tax_amount,
        grand_total,
        notes
      )
      VALUES (?, ?, ?, ?, ?, 'Draft', ?, ?, ?, ?)
      `,
      [
        poNumber,
        requisition_id,
        supplier_id,
        order_date,
        expected_delivery_date || null,
        subtotal,
        taxAmount,
        grandTotal,
        notes || null,
      ],
    );

    const orderId = insertResult.insertId;

    for (const requestedItem of requestedItems) {
      const unitPrice = suppliedItemMap.has(requestedItem.id)
        ? suppliedItemMap.get(requestedItem.id)
        : Number(requestedItem.estimated_unit_price || 0);

      await connection.query(
        `
        INSERT INTO purchase_order_items (
          purchase_order_id,
          requisition_item_id,
          item_name,
          quantity,
          unit,
          unit_price
        )
        VALUES (?, ?, ?, ?, ?, ?)
        `,
        [
          orderId,
          requestedItem.id,
          requestedItem.item_name,
          requestedItem.quantity,
          requestedItem.unit || "Pieces",
          unitPrice,
        ],
      );
    }

    await connection.commit();

    res.status(201).json({
      success: true,
      message: "Purchase order created successfully.",
      purchaseOrder: {
        id: orderId,
        po_number: poNumber,
        requisition_id,
        supplier_id,
        subtotal,
        tax_amount: taxAmount,
        grand_total: grandTotal,
      },
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Create purchase order error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to create purchase order.",
      error: error.message,
    });
  } finally {
    if (connection) connection.release();
  }
};

// PATCH /api/purchase-orders/:id/status
// Update order status and completion date
exports.updatePurchaseOrderStatus = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { order_status, expected_delivery_date, completed_date, notes } =
      req.body;

    const allowedStatuses = [
      "Draft",
      "Issued",
      "Partially Received",
      "Completed",
      "Cancelled",
    ];

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid purchase order ID.",
      });
    }

    if (!allowedStatuses.includes(order_status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid purchase order status.",
      });
    }

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (expected_delivery_date && !datePattern.test(expected_delivery_date)) {
      return res.status(400).json({
        success: false,
        message: "Invalid expected delivery date.",
      });
    }

    if (completed_date && !datePattern.test(completed_date)) {
      return res.status(400).json({
        success: false,
        message: "Invalid completion date.",
      });
    }

    const finalCompletedDate =
      order_status === "Completed"
        ? completed_date || new Date().toISOString().slice(0, 10)
        : null;

    const [result] = await db.query(
      `
      UPDATE purchase_orders
      SET
        order_status = ?,
        expected_delivery_date = COALESCE(?, expected_delivery_date),
        completed_date = ?,
        notes = COALESCE(?, notes)
      WHERE id = ?
      `,
      [
        order_status,
        expected_delivery_date || null,
        finalCompletedDate,
        notes === undefined ? null : notes,
        id,
      ],
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        success: false,
        message: "Purchase order not found.",
      });
    }

    res.json({
      success: true,
      message: "Purchase order updated successfully.",
    });
  } catch (error) {
    console.error("Update purchase order error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to update purchase order.",
      error: error.message,
    });
  }
};
// ==========================================
// GET APPROVED RFQ RECOMMENDATIONS FOR PO
// ==========================================
exports.getApprovedRFQsForPO = async (req, res) => {
  try {
    const [approvals] = await db.query(`
      SELECT
        a.id AS approval_id,
        a.rfq_id,
        a.quotation_id,
        a.recommended_supplier_id AS supplier_id,
        a.approval_status,
        r.requisition_id,
        r.rfq_number,
        q.quotation_number,
        q.grand_total AS quotation_total,
        q.delivery_days,
        q.payment_terms,
        s.supplier_name,
        s.company_name
      FROM rfq_approvals a
      INNER JOIN rfqs r ON r.id = a.rfq_id
      INNER JOIN supplier_quotations q
        ON q.id = a.quotation_id
       AND q.rfq_id = a.rfq_id
      INNER JOIN suppliers s
        ON s.id = a.recommended_supplier_id
      LEFT JOIN purchase_orders po
        ON po.rfq_id = a.rfq_id
      WHERE a.approval_status = 'Approved'
        AND po.id IS NULL
      ORDER BY a.approved_at DESC
    `);

    res.json({
      success: true,
      count: approvals.length,
      approvals,
    });
  } catch (error) {
    console.error("Get approved RFQs for PO error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch approved RFQ recommendations.",
      error: error.message,
    });
  }
};

// ==========================================
// CREATE PO FROM APPROVED RFQ
// ==========================================
exports.createPOFromApprovedRFQ = async (req, res) => {
  let connection;

  try {
    const approvalId = Number(req.params.approvalId);

    if (!Number.isInteger(approvalId) || approvalId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid approval ID.",
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    // 1. Get and lock approved recommendation
    const [approvals] = await connection.query(
      `
      SELECT
        a.id AS approval_id,
        a.rfq_id,
        a.quotation_id,
        a.recommended_supplier_id AS supplier_id,
        a.approval_status,
        r.requisition_id,
        q.quotation_number,
        q.grand_total AS quotation_total
      FROM rfq_approvals a
      INNER JOIN rfqs r ON r.id = a.rfq_id
      INNER JOIN supplier_quotations q
        ON q.id = a.quotation_id
       AND q.rfq_id = a.rfq_id
      WHERE a.id = ?
      FOR UPDATE
      `,
      [approvalId],
    );

    if (!approvals.length) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "RFQ approval not found.",
      });
    }

    const approval = approvals[0];

    if (approval.approval_status !== "Approved") {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "Only approved RFQ recommendations can generate a PO.",
      });
    }

    // 2. Check for an existing PO
    const [existingPO] = await connection.query(
      `
      SELECT id, po_number
      FROM purchase_orders
      WHERE rfq_id = ?
         OR requisition_id = ?
      LIMIT 1
      `,
      [approval.rfq_id, approval.requisition_id],
    );

    if (existingPO.length) {
      await connection.rollback();

      return res.status(409).json({
        success: false,
        message: "A Purchase Order already exists for this RFQ or requisition.",
        existingPO: existingPO[0],
      });
    }

    // 3. Get the accepted negotiation
    const [negotiations] = await connection.query(
      `
      SELECT revised_amount, status, round_number
      FROM rfq_negotiations
      WHERE rfq_id = ?
        AND quotation_id = ?
        AND status = 'Accepted'
      ORDER BY round_number DESC
      LIMIT 1
      `,
      [approval.rfq_id, approval.quotation_id],
    );

    if (!negotiations.length) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "No accepted negotiation was found for this quotation.",
      });
    }

    const agreedTotal = Number(negotiations[0].revised_amount);
    const quotationTotal = Number(approval.quotation_total);

    if (
      !Number.isFinite(agreedTotal) ||
      agreedTotal <= 0 ||
      !Number.isFinite(quotationTotal) ||
      quotationTotal <= 0 ||
      agreedTotal > quotationTotal
    ) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "Invalid negotiated amount. Please verify the quotation.",
      });
    }

    // 4. Verify supplier
    const [suppliers] = await connection.query(
      "SELECT id FROM suppliers WHERE id = ?",
      [approval.supplier_id],
    );

    if (!suppliers.length) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Recommended supplier not found.",
      });
    }

    // 5. Get quotation items and their original PR item references
    const [quotationItems] = await connection.query(
      `
      SELECT
        sqi.rfq_item_id,
        ri.requisition_item_id,
        COALESCE(pri.item_name, ri.item_name) AS item_name,
        sqi.quantity,
        COALESCE(pri.unit, ri.unit, 'Pieces') AS unit,
        sqi.unit_price,
        sqi.discount_amount,
        sqi.tax_amount,
        sqi.total_amount
      FROM supplier_quotation_items sqi
      INNER JOIN rfq_items ri
        ON ri.id = sqi.rfq_item_id
      LEFT JOIN purchase_requisition_items pri
        ON pri.id = ri.requisition_item_id
      WHERE sqi.quotation_id = ?
      ORDER BY sqi.id ASC
      `,
      [approval.quotation_id],
    );

    if (!quotationItems.length) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "No items found in the approved supplier quotation.",
      });
    }

    // 6. Validate and prepare item prices
    let originalSubtotal = 0;

    for (const item of quotationItems) {
      if (
        !item.requisition_item_id ||
        !item.item_name ||
        !Number.isInteger(Number(item.quantity)) ||
        Number(item.quantity) <= 0
      ) {
        await connection.rollback();

        return res.status(400).json({
          success: false,
          message: "A quotation item has invalid PR mapping or quantity.",
          rfq_item_id: item.rfq_item_id,
        });
      }

      const lineSubtotal =
        Number(item.unit_price) * Number(item.quantity) -
        Number(item.discount_amount || 0);

      if (!Number.isFinite(lineSubtotal) || lineSubtotal < 0) {
        await connection.rollback();

        return res.status(400).json({
          success: false,
          message: "Invalid quotation item price.",
        });
      }

      originalSubtotal += lineSubtotal;
    }

    // Negotiated reduction is allocated across item prices.
    const negotiatedDiscount = quotationTotal - agreedTotal;

    if (negotiatedDiscount > originalSubtotal) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "Negotiated discount exceeds the item subtotal.",
      });
    }

    const preparedItems = quotationItems.map((item) => {
      const quantity = Number(item.quantity);

      const originalLineSubtotal =
        Number(item.unit_price) * quantity - Number(item.discount_amount || 0);

      const allocatedDiscount =
        originalSubtotal > 0
          ? negotiatedDiscount * (originalLineSubtotal / originalSubtotal)
          : 0;

      const adjustedLineSubtotal = originalLineSubtotal - allocatedDiscount;

      const unitPrice = Number((adjustedLineSubtotal / quantity).toFixed(2));

      return {
        requisition_item_id: Number(item.requisition_item_id),
        item_name: item.item_name,
        quantity,
        unit: item.unit || "Pieces",
        unit_price: unitPrice,
      };
    });

    // Calculate actual PO item subtotal after rounding
    const subtotal = Number(
      preparedItems
        .reduce((sum, item) => sum + item.quantity * item.unit_price, 0)
        .toFixed(2),
    );

    // The negotiated amount is the final tax-inclusive PO total.
    const taxAmount = Number((agreedTotal - subtotal).toFixed(2));

    if (taxAmount < 0) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "Unable to reconcile negotiated total with item prices.",
      });
    }

    const grandTotal = agreedTotal;

    // 7. Generate PO number
    const [lastOrders] = await connection.query(
      "SELECT id FROM purchase_orders ORDER BY id DESC LIMIT 1 FOR UPDATE",
    );

    const nextNumber = Number(lastOrders[0]?.id || 0) + 1;
    const poNumber = `PO-${String(nextNumber).padStart(4, "0")}`;

    const orderDate = new Date().toISOString().slice(0, 10);

    // 8. Insert PO header
    const [poResult] = await connection.query(
      `
      INSERT INTO purchase_orders (
        po_number,
        requisition_id,
        rfq_id,
        quotation_id,
        supplier_id,
        order_date,
        order_status,
        subtotal,
        tax_amount,
        grand_total,
        notes
      )
      VALUES (?, ?, ?, ?, ?, ?, 'Draft', ?, ?, ?, ?)
      `,
      [
        poNumber,
        approval.requisition_id,
        approval.rfq_id,
        approval.quotation_id,
        approval.supplier_id,
        orderDate,
        subtotal,
        taxAmount,
        grandTotal,
        `Generated from approved RFQ recommendation #${approvalId}. Accepted negotiated total: ${grandTotal.toFixed(2)}.`,
      ],
    );

    const purchaseOrderId = poResult.insertId;

    // 9. Insert PO items
    for (const item of preparedItems) {
      await connection.query(
        `
        INSERT INTO purchase_order_items (
          purchase_order_id,
          requisition_item_id,
          item_name,
          quantity,
          unit,
          unit_price
        )
        VALUES (?, ?, ?, ?, ?, ?)
        `,
        [
          purchaseOrderId,
          item.requisition_item_id,
          item.item_name,
          item.quantity,
          item.unit,
          item.unit_price,
        ],
      );
    }

    await connection.commit();

    res.status(201).json({
      success: true,
      message: "Purchase Order generated successfully.",
      purchaseOrder: {
        id: purchaseOrderId,
        po_number: poNumber,
        rfq_id: approval.rfq_id,
        quotation_id: approval.quotation_id,
        supplier_id: approval.supplier_id,
        negotiated_total: grandTotal,
        subtotal,
        tax_amount: taxAmount,
        grand_total: grandTotal,
        items: preparedItems,
      },
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Create PO from approved RFQ error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to generate Purchase Order.",
      error: error.message,
    });
  } finally {
    if (connection) connection.release();
  }
};
