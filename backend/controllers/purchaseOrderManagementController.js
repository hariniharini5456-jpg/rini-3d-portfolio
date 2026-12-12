const db = require("../config/db");

// ======================================================
// HELPERS
// ======================================================

const validDate = (value) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

const generatePONumber = async (connection) => {
  const [rows] = await connection.query(
    "SELECT id FROM purchase_orders ORDER BY id DESC LIMIT 1 FOR UPDATE",
  );

  const nextNumber = Number(rows[0]?.id || 0) + 1;
  return `PO-${String(nextNumber).padStart(4, "0")}`;
};

// ======================================================
// GET ALL PURCHASE ORDERS
// GET /api/purchase-orders
// ======================================================

exports.getAllPurchaseOrders = async (req, res) => {
  try {
    const { status, search, period, startDate, endDate } = req.query;

    const allowedStatuses = [
      "Draft",
      "Issued",
      "Partially Received",
      "Completed",
      "Cancelled",
    ];

    const conditions = [];
    const params = [];

    if (status && status !== "All") {
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid purchase order status.",
        });
      }

      conditions.push("po.order_status = ?");
      params.push(status);
    }

    if (period === "custom") {
      if (!validDate(startDate) || !validDate(endDate) || startDate > endDate) {
        return res.status(400).json({
          success: false,
          message: "Valid start and end dates are required.",
        });
      }

      conditions.push("po.order_date BETWEEN ? AND ?");
      params.push(startDate, endDate);
    }

    if (search?.trim()) {
      conditions.push(`(
        po.po_number LIKE ?
        OR r.rfq_number LIKE ?
        OR s.supplier_name LIKE ?
        OR s.supplier_code LIKE ?
        OR pr.pr_number LIKE ?
      )`);

      const term = `%${search.trim()}%`;
      params.push(term, term, term, term, term);
    }

    const whereSQL = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const [orders] = await db.query(
      `
      SELECT
        po.*,
        pr.pr_number,
        pr.requested_by,
        pr.employee_id,
        pr.department,

        s.id AS supplier_id,
        s.supplier_code,
        s.supplier_name,
        s.company_name,
        s.contact_person,
        s.email AS supplier_email,
        s.phone AS supplier_phone,
        s.city AS supplier_city,
        s.state AS supplier_state,

        r.rfq_number,
        q.quotation_number

      FROM purchase_orders po

      INNER JOIN purchase_requisitions pr
        ON pr.id = po.requisition_id

      INNER JOIN suppliers s
        ON s.id = po.supplier_id

      LEFT JOIN rfqs r
        ON r.id = po.rfq_id

      LEFT JOIN supplier_quotations q
        ON q.id = po.quotation_id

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

// ======================================================
// GET SINGLE PURCHASE ORDER WITH ITEMS
// GET /api/purchase-orders/:id
// ======================================================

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

        s.id AS supplier_id,
        s.supplier_code,
        s.supplier_name,
        s.company_name,
        s.department_name,
        s.contact_person,
        s.email AS supplier_email,
        s.phone AS supplier_phone,
        s.gst_number,
        s.address AS supplier_address,
        s.city AS supplier_city,
        s.state AS supplier_state,
        s.status AS supplier_status,

        r.rfq_number,
        q.quotation_number,
        q.delivery_days,
        q.payment_terms

      FROM purchase_orders po

      INNER JOIN purchase_requisitions pr
        ON pr.id = po.requisition_id

      INNER JOIN suppliers s
        ON s.id = po.supplier_id

      LEFT JOIN rfqs r
        ON r.id = po.rfq_id

      LEFT JOIN supplier_quotations q
        ON q.id = po.quotation_id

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

// ======================================================
// GET APPROVED RFQS AVAILABLE FOR PO GENERATION
// GET /api/purchase-orders/approved-rfqs
// ======================================================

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

        s.supplier_code,
        s.supplier_name,
        s.company_name,
        s.contact_person,
        s.email,
        s.phone,
        s.city,
        s.state

      FROM rfq_approvals a

      INNER JOIN rfqs r
        ON r.id = a.rfq_id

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

    const results = [];

    for (const approval of approvals) {
      const [items] = await db.query(
        `
        SELECT
          sqi.rfq_item_id,
          ri.requisition_item_id,
          COALESCE(pri.item_name, ri.item_name) AS item_name,
          COALESCE(pri.description, ri.description) AS description,
          COALESCE(pri.specification, ri.specification) AS specification,
          sqi.quantity,
          COALESCE(pri.unit, ri.unit, 'Pieces') AS unit,
          sqi.unit_price,
          sqi.discount_amount,
          sqi.tax_amount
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

      results.push({
        ...approval,
        items,
      });
    }

    res.json({
      success: true,
      count: results.length,
      approvals: results,
    });
  } catch (error) {
    console.error("Approved RFQ fetch error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch approved RFQs.",
      error: error.message,
    });
  }
};
// ======================================================
// GENERATE PURCHASE ORDER FROM APPROVED RFQ
// POST /api/purchase-orders/from-approved-rfq/:approvalId
// ======================================================

exports.createPOFromApprovedRFQ = async (req, res) => {
  let connection;

  try {
    const approvalId = Number(req.params.approvalId);

    if (!Number.isInteger(approvalId) || approvalId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid RFQ approval ID.",
      });
    }

    const requestedDeliveryDate = req.body.expected_delivery_date;

    if (requestedDeliveryDate && !validDate(requestedDeliveryDate)) {
      return res.status(400).json({
        success: false,
        message: "Expected delivery date must be YYYY-MM-DD.",
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    // 1. Fetch and lock approved recommendation

    const [approvals] = await connection.query(
      `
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
        q.payment_terms

      FROM rfq_approvals a

      INNER JOIN rfqs r
        ON r.id = a.rfq_id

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
        message: "Only approved RFQs can generate purchase orders.",
      });
    }

    if (!approval.requisition_id) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "The approved RFQ has no linked requisition.",
      });
    }

    // 2. Prevent duplicate PO generation

    const [existingPO] = await connection.query(
      `
      SELECT id, po_number
      FROM purchase_orders
      WHERE rfq_id = ?
         OR requisition_id = ?
      LIMIT 1
      FOR UPDATE
      `,
      [approval.rfq_id, approval.requisition_id],
    );

    if (existingPO.length) {
      await connection.rollback();

      return res.status(409).json({
        success: false,
        message: "A purchase order already exists for this RFQ or requisition.",
        existingPO: existingPO[0],
      });
    }

    // 3. Get accepted negotiation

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
        message: "Invalid negotiated amount. Verify the approved quotation.",
      });
    }

    // 4. Verify actual active supplier

    const [suppliers] = await connection.query(
      `
      SELECT
        id,
        supplier_code,
        supplier_name,
        company_name,
        contact_person,
        email,
        phone,
        address,
        city,
        state,
        gst_number,
        status
      FROM suppliers
      WHERE id = ?
        AND status = 'active'
      `,
      [approval.supplier_id],
    );

    if (!suppliers.length) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Approved supplier was not found or is inactive.",
      });
    }

    const supplier = suppliers[0];

    // 5. Fetch all approved quotation items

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
        sqi.tax_amount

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
        message: "No products found in the approved quotation.",
      });
    }

    // 6. Validate quotation items

    let originalSubtotal = 0;

    for (const item of quotationItems) {
      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unit_price);
      const discount = Number(item.discount_amount || 0);

      if (
        !item.requisition_item_id ||
        !item.item_name ||
        !Number.isInteger(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(unitPrice) ||
        unitPrice < 0 ||
        !Number.isFinite(discount) ||
        discount < 0
      ) {
        await connection.rollback();

        return res.status(400).json({
          success: false,
          message: "An approved quotation item contains invalid information.",
          rfq_item_id: item.rfq_item_id,
        });
      }

      const lineTotal = quantity * unitPrice - discount;

      if (lineTotal < 0) {
        await connection.rollback();

        return res.status(400).json({
          success: false,
          message: "A product discount exceeds its line amount.",
        });
      }

      originalSubtotal += lineTotal;
    }

    // 7. Allocate negotiated discount proportionally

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
        quantity * Number(item.unit_price) - Number(item.discount_amount || 0);

      const allocatedDiscount =
        originalSubtotal > 0
          ? negotiatedDiscount * (originalLineSubtotal / originalSubtotal)
          : 0;

      const adjustedLineSubtotal = originalLineSubtotal - allocatedDiscount;

      return {
        requisition_item_id: Number(item.requisition_item_id),
        item_name: item.item_name,
        quantity,
        unit: item.unit || "Pieces",
        unit_price: Number((adjustedLineSubtotal / quantity).toFixed(2)),
      };
    });

    const subtotal = Number(
      preparedItems
        .reduce((sum, item) => sum + item.quantity * item.unit_price, 0)
        .toFixed(2),
    );

    // Negotiated amount is treated as the final tax-inclusive total,
    // consistent with the existing controller's calculation.

    const taxAmount = Number((agreedTotal - subtotal).toFixed(2));
    const grandTotal = agreedTotal;

    if (taxAmount < 0) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "Unable to reconcile the negotiated total.",
      });
    }

    // 8. Determine delivery date

    let expectedDeliveryDate = requestedDeliveryDate || null;

    if (!expectedDeliveryDate && approval.delivery_days) {
      const days = Number(approval.delivery_days);

      if (Number.isInteger(days) && days >= 0) {
        const delivery = new Date();
        delivery.setDate(delivery.getDate() + days);

        expectedDeliveryDate = [
          delivery.getFullYear(),
          String(delivery.getMonth() + 1).padStart(2, "0"),
          String(delivery.getDate()).padStart(2, "0"),
        ].join("-");
      }
    }

    // 9. Generate PO number and date

    const poNumber = await generatePONumber(connection);

    const today = new Date();
    const orderDate = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-");

    // 10. Insert purchase order header

    const [poResult] = await connection.query(
      `
      INSERT INTO purchase_orders (
        po_number,
        requisition_id,
        rfq_id,
        quotation_id,
        supplier_id,
        order_date,
        expected_delivery_date,
        order_status,
        subtotal,
        tax_amount,
        grand_total,
        notes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, 'Draft', ?, ?, ?, ?)
      `,
      [
        poNumber,
        approval.requisition_id,
        approval.rfq_id,
        approval.quotation_id,
        approval.supplier_id,
        orderDate,
        expectedDeliveryDate,
        subtotal,
        taxAmount,
        grandTotal,
        `Generated from approved RFQ ${approval.rfq_number}. Accepted quotation: ${approval.quotation_number}. Payment terms: ${approval.payment_terms || "Not specified"}.`,
      ],
    );

    const purchaseOrderId = poResult.insertId;

    // 11. Insert all purchase order items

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
        requisition_id: approval.requisition_id,
        rfq_id: approval.rfq_id,
        quotation_id: approval.quotation_id,
        supplier_id: supplier.id,
        supplier_code: supplier.supplier_code,
        supplier_name: supplier.supplier_name,
        expected_delivery_date: expectedDeliveryDate,
        order_status: "Draft",
        subtotal,
        tax_amount: taxAmount,
        grand_total: grandTotal,
        items: preparedItems,
      },
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Generate purchase order error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to generate Purchase Order.",
      error: error.message,
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
};

// ======================================================
// UPDATE PURCHASE ORDER STATUS
// PATCH /api/purchase-orders/:id/status
// ======================================================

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

    if (expected_delivery_date && !validDate(expected_delivery_date)) {
      return res.status(400).json({
        success: false,
        message: "Invalid expected delivery date.",
      });
    }

    if (completed_date && !validDate(completed_date)) {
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
    expected_delivery_date = ?,
    completed_date = ?,
    notes = ?
  WHERE id = ?
  `,
      [
        order_status,
        expected_delivery_date || null,
        finalCompletedDate,
        notes || "",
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
      message: "Purchase order status updated successfully.",
    });
  } catch (error) {
    console.error("Update PO status error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to update purchase order status.",
      error: error.message,
    });
  }
};

// ======================================================
// GET SUPPLIER PROFILE FROM PURCHASE ORDER MODULE
// GET /api/purchase-orders/suppliers/:supplierId
// ======================================================

exports.getSupplierProfileForPO = async (req, res) => {
  try {
    const supplierId = Number(req.params.supplierId);

    if (!Number.isInteger(supplierId) || supplierId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid supplier ID.",
      });
    }

    const [suppliers] = await db.query(
      `
      SELECT
        id,
        supplier_code,
        supplier_name,
        company_name,
        department_name,
        contact_person,
        email,
        phone,
        gst_number,
        address,
        city,
        state,
        status,
        gender,
        created_at
      FROM suppliers
      WHERE id = ?
      LIMIT 1
      `,
      [supplierId],
    );

    if (!suppliers.length) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found.",
      });
    }

    const [orders] = await db.query(
      `
      SELECT
        id,
        po_number,
        order_date,
        expected_delivery_date,
        order_status,
        grand_total
      FROM purchase_orders
      WHERE supplier_id = ?
      ORDER BY created_at DESC
      `,
      [supplierId],
    );

    const summary = {
      total_orders: orders.length,
      completed_orders: orders.filter(
        (order) => order.order_status === "Completed",
      ).length,
      pending_orders: orders.filter(
        (order) =>
          order.order_status === "Draft" ||
          order.order_status === "Issued" ||
          order.order_status === "Partially Received",
      ).length,
      total_purchase_value: Number(
        orders
          .reduce((sum, order) => sum + Number(order.grand_total || 0), 0)
          .toFixed(2),
      ),
    };

    res.json({
      success: true,
      supplier: suppliers[0],
      summary,
      purchaseHistory: orders,
    });
  } catch (error) {
    console.error("Supplier profile error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch supplier profile.",
      error: error.message,
    });
  }
};
