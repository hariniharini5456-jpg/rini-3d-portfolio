const db = require("../config/db");

// ==========================================
// COMMON HELPERS
// ==========================================

const logActivity = async (
  connection,
  rfqId,
  action,
  description,
  performedBy = "Staff",
  supplierId = null,
) => {
  await connection.query(
    `INSERT INTO rfq_activity_logs
     (rfq_id, supplier_id, action, description, performed_by)
     VALUES (?, ?, ?, ?, ?)`,
    [rfqId, supplierId, action, description, performedBy],
  );
};

const generateRFQNumber = async (connection, id) => {
  const rfqNumber = `RFQ-${String(id).padStart(4, "0")}`;

  await connection.query("UPDATE rfqs SET rfq_number = ? WHERE id = ?", [
    rfqNumber,
    id,
  ]);

  return rfqNumber;
};

const getDateCondition = (period, startDate, endDate, column) => {
  switch (period) {
    case "today":
      return { sql: `DATE(${column}) = CURDATE()`, values: [] };

    case "yesterday":
      return {
        sql: `DATE(${column}) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)`,
        values: [],
      };

    case "week":
    case "last7days":
      return {
        sql: `${column} >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
              AND ${column} < DATE_ADD(CURDATE(), INTERVAL 1 DAY)`,
        values: [],
      };

    case "month":
      return {
        sql: `YEAR(${column}) = YEAR(CURDATE())
              AND MONTH(${column}) = MONTH(CURDATE())`,
        values: [],
      };

    case "custom":
      if (!startDate || !endDate) {
        throw new Error("Custom date range requires startDate and endDate.");
      }
      return {
        sql: `DATE(${column}) BETWEEN ? AND ?`,
        values: [startDate, endDate],
      };

    default:
      return { sql: "1=1", values: [] };
  }
};

// ==========================================
// 1. GET APPROVED PURCHASE REQUISITIONS
// ==========================================

const getApprovedRequisitions = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        pr.id,
        pr.pr_number,
        pr.request_date,
        pr.required_by_date,
        pr.requested_by,
        pr.department,
        pr.priority,
        pr.purpose,
        pr.approval_status,
        pr.status,
        (
          SELECT COUNT(*)
          FROM purchase_orders po
          WHERE po.requisition_id = pr.id
        ) AS existing_purchase_orders
      FROM purchase_requisitions pr
      WHERE pr.approval_status = 'Approved'
        AND pr.status = 'Approved'
        AND NOT EXISTS (
          SELECT 1
          FROM rfqs r
          WHERE r.requisition_id = pr.id
            AND r.status <> 'Cancelled'
        )
      ORDER BY pr.id DESC
    `);

    const requisitions = [];

    for (const row of rows) {
      const [items] = await db.query(
        `SELECT
          id, item_name, description, specification,
          quantity, unit, estimated_unit_price, estimated_total
         FROM purchase_requisition_items
         WHERE requisition_id = ?`,
        [row.id],
      );

      requisitions.push({ ...row, items });
    }

    res.json({
      success: true,
      count: requisitions.length,
      requisitions,
    });
  } catch (error) {
    console.error("Approved Requisitions Error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch approved requisitions.",
      error: error.message,
    });
  }
};

// ==========================================
// 2. GET ALL RFQs
// ==========================================

const getAllRFQs = async (req, res) => {
  try {
    const {
      period = "all",
      startDate,
      endDate,
      status = "All",
      search = "",
    } = req.query;

    const dateFilter = getDateCondition(
      period,
      startDate,
      endDate,
      "r.rfq_date",
    );

    let sql = `
      SELECT
        r.*,
        pr.pr_number,
        pr.department,
        pr.requested_by,

        COUNT(DISTINCT rs.id) AS suppliers_invited,
        COUNT(DISTINCT q.id) AS quotes_received,
        COUNT(DISTINCT n.id) AS negotiation_count,

        COUNT(DISTINCT CASE
          WHEN rs.invitation_status IN ('Pending', 'Sent', 'Viewed')
          THEN rs.id
        END) AS awaiting_responses,

        (
          SELECT a.id
          FROM rfq_approvals a
          WHERE a.rfq_id = r.id
          ORDER BY a.id DESC LIMIT 1
        ) AS approval_id,

        (
          SELECT a.approval_status
          FROM rfq_approvals a
          WHERE a.rfq_id = r.id
          ORDER BY a.id DESC LIMIT 1
        ) AS approval_status,

        (
          SELECT po.id
          FROM purchase_orders po
          WHERE po.rfq_id = r.id
             OR (po.rfq_id IS NULL
                 AND po.requisition_id = r.requisition_id)
          ORDER BY po.id DESC LIMIT 1
        ) AS purchase_order_id,

        (
          SELECT po.po_number
          FROM purchase_orders po
          WHERE po.rfq_id = r.id
             OR (po.rfq_id IS NULL
                 AND po.requisition_id = r.requisition_id)
          ORDER BY po.id DESC LIMIT 1
        ) AS po_number

      FROM rfqs r
      LEFT JOIN purchase_requisitions pr
        ON pr.id = r.requisition_id
      LEFT JOIN rfq_suppliers rs
        ON rs.rfq_id = r.id
      LEFT JOIN supplier_quotations q
        ON q.rfq_supplier_id = rs.id
      LEFT JOIN rfq_negotiations n
        ON n.rfq_id = r.id
      WHERE ${dateFilter.sql}
    `;

    const values = [...dateFilter.values];

    if (status !== "All") {
      sql += " AND r.status = ?";
      values.push(status);
    }

    if (search.trim()) {
      sql += ` AND (
        r.rfq_number LIKE ?
        OR r.rfq_title LIKE ?
        OR pr.pr_number LIKE ?
      )`;

      const term = `%${search.trim()}%`;
      values.push(term, term, term);
    }

    sql += `
      GROUP BY r.id
      ORDER BY r.id DESC
    `;

    const [rows] = await db.query(sql, values);

    const formattedRFQs = rows.map((record) => ({
      ...record,
      approval: record.approval_id
        ? {
            id: record.approval_id,
            approval_status: record.approval_status,
          }
        : null,

      purchaseOrder: record.purchase_order_id
        ? {
            id: record.purchase_order_id,
            po_number: record.po_number,
          }
        : null,
    }));

    res.json({
      success: true,
      count: formattedRFQs.length,
      rfqs: formattedRFQs,
    });
  } catch (error) {
    console.error("Get RFQs Error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Unable to fetch RFQs.",
    });
  }
};

// ==========================================
// 3. GET SINGLE RFQ DETAILS
// ==========================================

const getRFQById = async (req, res) => {
  try {
    const { id } = req.params;

    const [rfqs] = await db.query(
      `SELECT r.*, pr.pr_number, pr.department,
              pr.requested_by, pr.request_date
       FROM rfqs r
       LEFT JOIN purchase_requisitions pr
         ON pr.id = r.requisition_id
       WHERE r.id = ?`,
      [id],
    );

    if (!rfqs.length) {
      return res.status(404).json({
        success: false,
        message: "RFQ not found.",
      });
    }

    const [items] = await db.query("SELECT * FROM rfq_items WHERE rfq_id = ?", [
      id,
    ]);

    const [suppliers] = await db.query(
      `SELECT rs.*, s.supplier_code, s.supplier_name,
              s.company_name, s.contact_person, s.email, s.phone
       FROM rfq_suppliers rs
       JOIN suppliers s ON s.id = rs.supplier_id
       WHERE rs.rfq_id = ?`,
      [id],
    );

    const [quotations] = await db.query(
      `SELECT q.*, rs.supplier_id,
              s.supplier_name, s.supplier_code, s.company_name
       FROM supplier_quotations q
       JOIN rfq_suppliers rs ON rs.id = q.rfq_supplier_id
       JOIN suppliers s ON s.id = rs.supplier_id
       WHERE q.rfq_id = ?`,
      [id],
    );

    const [approvals] = await db.query(
      `SELECT a.*, s.supplier_name, s.company_name,
              q.quotation_number,
              q.grand_total AS quotation_total
       FROM rfq_approvals a
       LEFT JOIN suppliers s
         ON s.id = a.recommended_supplier_id
       LEFT JOIN supplier_quotations q
         ON q.id = a.quotation_id
       WHERE a.rfq_id = ?
       ORDER BY a.id DESC
       LIMIT 1`,
      [id],
    );

    const [purchaseOrders] = await db.query(
      `SELECT po.*, s.supplier_name, s.company_name
       FROM purchase_orders po
       LEFT JOIN suppliers s ON s.id = po.supplier_id
       WHERE po.rfq_id = ?
          OR (po.rfq_id IS NULL AND po.requisition_id = ?)
       ORDER BY po.id DESC
       LIMIT 1`,
      [id, rfqs[0].requisition_id],
    );

    let purchaseOrder = purchaseOrders[0] || null;

    if (purchaseOrder) {
      const [poItems] = await db.query(
        `SELECT *
         FROM purchase_order_items
         WHERE purchase_order_id = ?
         ORDER BY id ASC`,
        [purchaseOrder.id],
      );

      purchaseOrder = {
        ...purchaseOrder,
        items: poItems,
      };
    }

    const [activity] = await db.query(
      `SELECT l.*, s.supplier_code, s.supplier_name
       FROM rfq_activity_logs l
       LEFT JOIN suppliers s ON s.id = l.supplier_id
       WHERE l.rfq_id = ?
       ORDER BY l.created_at DESC`,
      [id],
    );

    res.json({
      success: true,
      rfq: rfqs[0],
      items,
      suppliers,
      quotations,
      approval: approvals[0] || null,
      purchaseOrder,
      activity,
    });
  } catch (error) {
    console.error("Get RFQ Details Error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch RFQ details.",
      error: error.message,
    });
  }
};

// ==========================================
// 4. CREATE RFQ
// ==========================================

const createRFQ = async (req, res) => {
  const connection = await db.getConnection();

  try {
    const {
      requisitionId,
      title,
      description,
      rfqDate,
      deadline,
      requiredDeliveryDate,
      termsConditions,
      supplierIds,
      createdBy,
    } = req.body;

    if (!requisitionId || !title?.trim() || !deadline) {
      return res.status(400).json({
        success: false,
        message: "Requisition, RFQ title and deadline are required.",
      });
    }

    if (!Array.isArray(supplierIds) || supplierIds.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Select at least two suppliers.",
      });
    }

    const uniqueSupplierIds = [...new Set(supplierIds.map(Number))];

    if (
      uniqueSupplierIds.some((id) => !Number.isSafeInteger(id) || id <= 0) ||
      uniqueSupplierIds.length !== supplierIds.length
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid or duplicate supplier selection.",
      });
    }

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(deadline) ||
      (requiredDeliveryDate &&
        !/^\d{4}-\d{2}-\d{2}$/.test(requiredDeliveryDate)) ||
      (rfqDate && !/^\d{4}-\d{2}-\d{2}$/.test(rfqDate))
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter valid RFQ dates.",
      });
    }

    if (deadline < (rfqDate || new Date().toISOString().slice(0, 10))) {
      return res.status(400).json({
        success: false,
        message: "Quotation deadline cannot be before the RFQ date.",
      });
    }

    await connection.beginTransaction();

    const [prRows] = await connection.query(
      `SELECT *
       FROM purchase_requisitions
       WHERE id = ?
         AND approval_status = 'Approved'
         AND status = 'Approved'
       FOR UPDATE`,
      [requisitionId],
    );

    if (!prRows.length) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Only approved purchase requisitions can create RFQs.",
      });
    }

    const [existing] = await connection.query(
      `SELECT id FROM rfqs
       WHERE requisition_id = ?
         AND status <> 'Cancelled'`,
      [requisitionId],
    );

    if (existing.length) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "An RFQ already exists for this requisition.",
      });
    }

    const [items] = await connection.query(
      "SELECT * FROM purchase_requisition_items WHERE requisition_id = ?",
      [requisitionId],
    );

    if (!items.length) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "The selected requisition has no items.",
      });
    }

    const placeholders = uniqueSupplierIds.map(() => "?").join(",");

    const [suppliers] = await connection.query(
      `SELECT id FROM suppliers
       WHERE id IN (${placeholders})
         AND LOWER(status) = 'active'`,
      uniqueSupplierIds,
    );

    if (suppliers.length !== uniqueSupplierIds.length) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "One or more selected suppliers are inactive or unavailable.",
      });
    }

    const [result] = await connection.query(
      `INSERT INTO rfqs (
        rfq_number, requisition_id, rfq_title, description,
        rfq_date, submission_deadline, required_delivery_date,
        terms_conditions, status, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Draft', ?)`,
      [
        `TEMP-${Date.now()}-${resultSafeRandom()}`,
        requisitionId,
        title.trim(),
        description || null,
        rfqDate || new Date().toISOString().slice(0, 10),
        deadline,
        requiredDeliveryDate || null,
        termsConditions || null,
        createdBy || "Staff",
      ],
    );

    const rfqId = result.insertId;
    const rfqNumber = await generateRFQNumber(connection, rfqId);

    for (const item of items) {
      await connection.query(
        `INSERT INTO rfq_items (
          rfq_id, requisition_item_id, item_name,
          description, specification, quantity, unit
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          rfqId,
          item.id,
          item.item_name,
          item.description || null,
          item.specification || null,
          item.quantity,
          item.unit || null,
        ],
      );
    }

    for (const supplierId of uniqueSupplierIds) {
      await connection.query(
        `INSERT INTO rfq_suppliers
         (rfq_id, supplier_id, invitation_status)
         VALUES (?, ?, 'Pending')`,
        [rfqId, supplierId],
      );
    }

    await logActivity(
      connection,
      rfqId,
      "RFQ Created",
      `${rfqNumber} created from ${prRows[0].pr_number}. ${uniqueSupplierIds.length} suppliers selected.`,
      createdBy || "Staff",
    );

    await connection.commit();

    res.status(201).json({
      success: true,
      message: "RFQ created successfully.",
      rfqId,
      rfqNumber,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Create RFQ Error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to create RFQ.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
};

const resultSafeRandom = () => Math.random().toString(36).slice(2, 9);

// ==========================================
// 5. SEND RFQ TO SUPPLIERS
// ==========================================

const sendRFQ = async (req, res) => {
  const connection = await db.getConnection();

  try {
    const { id } = req.params;
    const { performedBy } = req.body;

    await connection.beginTransaction();

    const [rfqs] = await connection.query(
      "SELECT * FROM rfqs WHERE id = ? FOR UPDATE",
      [id],
    );

    if (!rfqs.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "RFQ not found.",
      });
    }

    if (rfqs[0].status !== "Draft") {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Only draft RFQs can be sent.",
      });
    }

    const [suppliers] = await connection.query(
      "SELECT * FROM rfq_suppliers WHERE rfq_id = ?",
      [id],
    );

    if (suppliers.length < 2) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "At least two suppliers are required.",
      });
    }

    for (const supplier of suppliers) {
      await connection.query(
        `UPDATE rfq_suppliers
         SET invitation_status = 'Sent', sent_at = NOW()
         WHERE id = ?`,
        [supplier.id],
      );
    }

    await connection.query(
      "UPDATE rfqs SET status = 'Sent to Suppliers' WHERE id = ?",
      [id],
    );

    await logActivity(
      connection,
      id,
      "RFQ Sent",
      `${suppliers.length} supplier invitations marked as sent.`,
      performedBy || "Staff",
    );

    await connection.commit();

    res.json({
      success: true,
      message: "RFQ invitations recorded successfully.",
      suppliersSent: suppliers.length,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Send RFQ Error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to send RFQ.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
};

// ==========================================
// 6. GET INVITED SUPPLIERS
// ==========================================

const getRFQSuppliers = async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query(
      `SELECT rs.*, s.supplier_code, s.supplier_name,
              s.company_name, s.contact_person, s.email,
              s.phone, s.gst_number, s.address,
              s.status AS supplier_status
       FROM rfq_suppliers rs
       JOIN suppliers s ON s.id = rs.supplier_id
       WHERE rs.rfq_id = ?
       ORDER BY rs.id DESC`,
      [id],
    );

    res.json({
      success: true,
      count: rows.length,
      suppliers: rows,
    });
  } catch (error) {
    console.error("Get RFQ Suppliers Error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch invited suppliers.",
      error: error.message,
    });
  }
};

// ==========================================
// 7. GET RFQ QUOTATIONS
// ==========================================

const getRFQQuotations = async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query(
      `SELECT q.*, rs.supplier_id,
              s.supplier_code, s.supplier_name, s.company_name
       FROM supplier_quotations q
       JOIN rfq_suppliers rs ON rs.id = q.rfq_supplier_id
       JOIN suppliers s ON s.id = rs.supplier_id
       WHERE q.rfq_id = ?
       ORDER BY q.submitted_at DESC`,
      [id],
    );

    for (const quotation of rows) {
      const [items] = await db.query(
        "SELECT * FROM supplier_quotation_items WHERE quotation_id = ?",
        [quotation.id],
      );
      quotation.items = items;
    }

    res.json({
      success: true,
      count: rows.length,
      quotations: rows,
    });
  } catch (error) {
    console.error("Get RFQ Quotations Error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch quotations.",
      error: error.message,
    });
  }
};

// ==========================================
// 8. ADD SUPPLIER QUOTATION
// ==========================================

const addQuotation = async (req, res) => {
  const connection = await db.getConnection();

  try {
    const { id } = req.params;

    const {
      rfqSupplierId,
      quotationNumber,
      quotationDate,
      validUntil,
      discountAmount = 0,
      taxAmount = 0,
      deliveryDays,
      warrantyPeriod,
      paymentTerms,
      remarks,
      items,
    } = req.body;

    if (!rfqSupplierId || !Array.isArray(items) || !items.length) {
      return res.status(400).json({
        success: false,
        message: "Supplier invitation and quotation items are required.",
      });
    }

    await connection.beginTransaction();

    const [rfqRows] = await connection.query(
      "SELECT * FROM rfqs WHERE id = ? FOR UPDATE",
      [id],
    );

    if (!rfqRows.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "RFQ not found.",
      });
    }

    if (
      ["Awarded", "Closed", "Cancelled", "Rejected"].includes(rfqRows[0].status)
    ) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "This RFQ is no longer accepting quotations.",
      });
    }

    const [invitation] = await connection.query(
      `SELECT * FROM rfq_suppliers
       WHERE id = ? AND rfq_id = ?`,
      [rfqSupplierId, id],
    );

    if (!invitation.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Supplier invitation not found.",
      });
    }

    const [existing] = await connection.query(
      "SELECT id FROM supplier_quotations WHERE rfq_supplier_id = ?",
      [rfqSupplierId],
    );

    if (existing.length) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "A quotation is already recorded for this supplier.",
      });
    }

    const [rfqItems] = await connection.query(
      "SELECT * FROM rfq_items WHERE rfq_id = ?",
      [id],
    );

    const itemMap = new Map(rfqItems.map((item) => [item.id, item]));

    let subtotal = 0;
    let itemTax = 0;
    const validatedItems = [];

    for (const item of items) {
      const rfqItem = itemMap.get(Number(item.rfqItemId));
      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unitPrice);
      const discount = Number(item.discountAmount || 0);
      const taxRate = Number(item.taxRate || 0);

      if (
        !rfqItem ||
        !Number.isFinite(unitPrice) ||
        unitPrice < 0 ||
        quantity !== Number(rfqItem.quantity) ||
        !Number.isFinite(discount) ||
        discount < 0 ||
        !Number.isFinite(taxRate) ||
        taxRate < 0 ||
        taxRate > 100 ||
        discount > quantity * unitPrice
      ) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: "Invalid quotation item details.",
        });
      }

      const gross = quantity * unitPrice;
      const taxable = gross - discount;
      const tax = (taxable * taxRate) / 100;
      const total = taxable + tax;

      subtotal += gross;
      itemTax += tax;

      validatedItems.push({
        rfqItemId: rfqItem.id,
        quantity,
        unitPrice,
        discount,
        taxRate,
        tax,
        total,
      });
    }

    if (validatedItems.length !== rfqItems.length) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Submit a quotation for every RFQ item.",
      });
    }

    const discount = Number(discountAmount);
    const tax = Number(taxAmount);

    if (
      !Number.isFinite(discount) ||
      discount < 0 ||
      !Number.isFinite(tax) ||
      tax < 0
    ) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Invalid quotation discount or tax.",
      });
    }

    const grandTotal = subtotal - discount + itemTax + tax;

    const [result] = await connection.query(
      `INSERT INTO supplier_quotations (
        rfq_id, rfq_supplier_id, quotation_number,
        quotation_date, valid_until, subtotal,
        discount_amount, tax_amount, grand_total,
        delivery_days, warranty_period, payment_terms, remarks
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        rfqSupplierId,
        quotationNumber || null,
        quotationDate || null,
        validUntil || null,
        subtotal,
        discount,
        itemTax + tax,
        grandTotal,
        deliveryDays || null,
        warrantyPeriod || null,
        paymentTerms || null,
        remarks || null,
      ],
    );

    for (const item of validatedItems) {
      await connection.query(
        `INSERT INTO supplier_quotation_items (
          quotation_id, rfq_item_id, unit_price,
          quantity, discount_amount, tax_rate,
          tax_amount, total_amount
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          result.insertId,
          item.rfqItemId,
          item.unitPrice,
          item.quantity,
          item.discount,
          item.taxRate,
          item.tax,
          item.total,
        ],
      );
    }

    await connection.query(
      `UPDATE rfq_suppliers
       SET invitation_status = 'Responded', response_date = NOW()
       WHERE id = ?`,
      [rfqSupplierId],
    );

    const [quoteCounts] = await connection.query(
      `SELECT COUNT(*) AS total,
              SUM(invitation_status = 'Responded') AS responded
       FROM rfq_suppliers
       WHERE rfq_id = ?`,
      [id],
    );

    const newStatus =
      Number(quoteCounts[0].responded) >= Number(quoteCounts[0].total)
        ? "Quotes Received"
        : "Collecting Quotes";

    await connection.query("UPDATE rfqs SET status = ? WHERE id = ?", [
      newStatus,
      id,
    ]);

    await logActivity(
      connection,
      id,
      "Quotation Received",
      `Quotation ${quotationNumber || result.insertId} recorded. Total: ${grandTotal}.`,
      "Staff",
      invitation[0].supplier_id,
    );

    await connection.commit();

    res.status(201).json({
      success: true,
      message: "Supplier quotation recorded successfully.",
      quotationId: result.insertId,
      grandTotal,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Add Quotation Error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to save quotation.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
};

// ==========================================
// 9. ADD NEGOTIATION
// ==========================================

const addNegotiation = async (req, res) => {
  const connection = await db.getConnection();

  try {
    const { id } = req.params;

    const {
      quotationId,
      revisedAmount,
      remarks,
      negotiatedBy,
      status = "In Progress",
    } = req.body;

    if (
      !quotationId ||
      !Number.isFinite(Number(revisedAmount)) ||
      Number(revisedAmount) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid quotation and revised amount are required.",
      });
    }

    const allowedStatuses = [
      "In Progress",
      "Offer Received",
      "Accepted",
      "Rejected",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid negotiation status.",
      });
    }

    await connection.beginTransaction();

    const [quotations] = await connection.query(
      `SELECT * FROM supplier_quotations
       WHERE id = ? AND rfq_id = ?
       FOR UPDATE`,
      [quotationId, id],
    );

    if (!quotations.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Quotation not found.",
      });
    }

    const [rounds] = await connection.query(
      `SELECT COALESCE(MAX(round_number), 0) AS last_round
       FROM rfq_negotiations
       WHERE quotation_id = ?`,
      [quotationId],
    );

    const roundNumber = Number(rounds[0].last_round) + 1;
    const originalAmount = Number(quotations[0].grand_total);
    const revised = Number(revisedAmount);

    const [result] = await connection.query(
      `INSERT INTO rfq_negotiations (
        rfq_id, quotation_id, round_number,
        original_amount, revised_amount,
        negotiation_remarks, negotiated_by, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        quotationId,
        roundNumber,
        originalAmount,
        revised,
        remarks || null,
        negotiatedBy || "Staff",
        status,
      ],
    );

    await connection.query(
      "UPDATE rfqs SET status = 'Under Negotiation' WHERE id = ?",
      [id],
    );

    await logActivity(
      connection,
      id,
      "Negotiation Updated",
      `Round ${roundNumber}: revised offer ${revised}. ${remarks || ""}`,
      negotiatedBy || "Staff",
    );

    await connection.commit();

    res.status(201).json({
      success: true,
      message: "Negotiation recorded successfully.",
      negotiationId: result.insertId,
      roundNumber,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Negotiation Error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to record negotiation.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
};

// ==========================================
// 10. SUBMIT SUPPLIER RECOMMENDATION
// ==========================================
const submitRecommendation = async (req, res) => {
  const connection = await db.getConnection();

  try {
    const { id } = req.params;
    const { quotationId, reason, submittedBy } = req.body;

    if (!quotationId || !reason?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Select a quotation and enter recommendation reason.",
      });
    }

    await connection.beginTransaction();

    // Verify quotation and check its latest negotiation status.
    const [quotations] = await connection.query(
      `SELECT
          q.id,
          q.rfq_id,
          q.grand_total,
          rs.supplier_id,
          (
            SELECT n.status
            FROM rfq_negotiations n
            WHERE n.quotation_id = q.id
            ORDER BY n.round_number DESC, n.id DESC
            LIMIT 1
          ) AS latest_negotiation_status
       FROM supplier_quotations q
       INNER JOIN rfq_suppliers rs
         ON rs.id = q.rfq_supplier_id
       WHERE q.id = ? AND q.rfq_id = ?
       FOR UPDATE`,
      [quotationId, id],
    );

    if (!quotations.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Selected quotation does not belong to this RFQ.",
      });
    }

    if (quotations[0].latest_negotiation_status !== "Accepted") {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message:
          "The supplier negotiation must be accepted before submitting a recommendation.",
      });
    }

    // Prevent duplicate pending recommendations.
    const [existing] = await connection.query(
      `SELECT id
       FROM rfq_approvals
       WHERE rfq_id = ?
         AND approval_status = 'Pending'
       LIMIT 1`,
      [id],
    );

    if (existing.length) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "An approval request is already pending.",
      });
    }

    // Save recommendation as Pending.
    const [result] = await connection.query(
      `INSERT INTO rfq_approvals (
        rfq_id,
        quotation_id,
        recommended_supplier_id,
        recommendation_reason,
        approval_status,
        submitted_by
      )
      VALUES (?, ?, ?, ?, 'Pending', ?)`,
      [
        id,
        quotationId,
        quotations[0].supplier_id,
        reason.trim(),
        submittedBy || "Staff",
      ],
    );

    await connection.query(
      "UPDATE rfqs SET status = 'Pending Approval' WHERE id = ?",
      [id],
    );

    await logActivity(
      connection,
      id,
      "Supplier Recommendation Submitted",
      `Recommendation submitted for quotation ${quotationId}.`,
      submittedBy || "Staff",
      quotations[0].supplier_id,
    );

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: "Supplier recommendation submitted for admin approval.",
      approvalId: result.insertId,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Submit Recommendation Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to submit recommendation.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
};

// ==========================================
// 11. APPROVE OR REJECT RECOMMENDATION
// ==========================================

const updateApproval = async (req, res) => {
  const connection = await db.getConnection();

  try {
    const { id } = req.params;
    const { approvalId, approvalStatus, approvedBy, remarks } = req.body;

    if (!approvalId || !["Approved", "Rejected"].includes(approvalStatus)) {
      return res.status(400).json({
        success: false,
        message: "Valid approval ID and status are required.",
      });
    }

    await connection.beginTransaction();

    const [approvals] = await connection.query(
      `SELECT * FROM rfq_approvals
       WHERE id = ? AND rfq_id = ?
       FOR UPDATE`,
      [approvalId, id],
    );

    if (!approvals.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Approval request not found.",
      });
    }

    if (approvals[0].approval_status !== "Pending") {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "This approval has already been processed.",
      });
    }

    await connection.query(
      `UPDATE rfq_approvals
       SET approval_status = ?,
           approved_by = ?,
           approval_remarks = ?,
           approved_at = NOW()
       WHERE id = ?`,
      [
        approvalStatus,
        approvedBy || "Administrator",
        remarks || null,
        approvalId,
      ],
    );

    await connection.query("UPDATE rfqs SET status = ? WHERE id = ?", [
      approvalStatus === "Approved" ? "Approved" : "Rejected",
      id,
    ]);

    await logActivity(
      connection,
      id,
      `Recommendation ${approvalStatus}`,
      remarks || `Supplier recommendation ${approvalStatus}.`,
      approvedBy || "Administrator",
      approvals[0].recommended_supplier_id,
    );

    await connection.commit();

    res.json({
      success: true,
      message: `Supplier recommendation ${approvalStatus.toLowerCase()}.`,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Approval Error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to update approval.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
};

// ==========================================
// 12. GET RFQ ACTIVITY HISTORY
// ==========================================

const getRFQHistory = async (req, res) => {
  try {
    const { period = "all", startDate, endDate, rfqId } = req.query;

    const dateFilter = getDateCondition(
      period,
      startDate,
      endDate,
      "l.created_at",
    );

    let sql = `
      SELECT l.*, r.rfq_number, r.rfq_title,
             s.supplier_code, s.supplier_name
      FROM rfq_activity_logs l
      JOIN rfqs r ON r.id = l.rfq_id
      LEFT JOIN suppliers s ON s.id = l.supplier_id
      WHERE ${dateFilter.sql}
    `;

    const values = [...dateFilter.values];

    if (rfqId) {
      sql += " AND l.rfq_id = ?";
      values.push(rfqId);
    }

    sql += " ORDER BY l.created_at DESC";

    const [rows] = await db.query(sql, values);

    res.json({
      success: true,
      count: rows.length,
      history: rows,
    });
  } catch (error) {
    console.error("RFQ History Error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Unable to fetch RFQ history.",
      error: error.message,
    });
  }
};

// ==========================================
// 13. GET PENDING RFQ APPROVALS - ADMIN
// ==========================================
const getPendingRFQApprovals = async (req, res) => {
  try {
    const [approvals] = await db.query(`
      SELECT
        a.id AS approval_id,
        a.rfq_id,
        a.quotation_id,
        a.recommended_supplier_id,
        a.recommendation_reason,
        a.approval_status,
        a.submitted_by,
        a.submitted_at,

        r.rfq_number,
        r.rfq_title,

        pr.pr_number,
        pr.department,

        s.supplier_name,
        s.supplier_code,
        s.company_name,

        q.quotation_number,
        q.grand_total

      FROM rfq_approvals a

      INNER JOIN rfqs r
        ON r.id = a.rfq_id

      LEFT JOIN purchase_requisitions pr
        ON pr.id = r.requisition_id

      LEFT JOIN suppliers s
        ON s.id = a.recommended_supplier_id

      LEFT JOIN supplier_quotations q
        ON q.id = a.quotation_id

      WHERE a.approval_status = 'Pending'

      ORDER BY a.submitted_at DESC, a.id DESC
    `);

    return res.status(200).json({
      success: true,
      count: approvals.length,
      approvals,
    });
  } catch (error) {
    console.error("Pending RFQ Approval Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch pending RFQ approvals.",
      error: error.message,
    });
  }
};

// ==========================================
// 14. GET APPROVED RFQ RECOMMENDATIONS - ADMIN
// ==========================================

const getApprovedRFQRecommendations = async (req, res) => {
  try {
    const [approvals] = await db.query(`
      SELECT
        a.id AS approval_id,
        a.rfq_id,
        a.quotation_id,
        a.recommended_supplier_id,
        a.recommendation_reason,
        a.approval_status,
        a.submitted_by,
        a.submitted_at,
        a.approved_by,
        a.approval_remarks,
        a.approved_at,

        r.rfq_number,
        r.rfq_title,

        pr.pr_number,
        pr.department,

        s.supplier_name,
        s.supplier_code,
        s.company_name,

        q.quotation_number,
        q.grand_total

      FROM rfq_approvals a

      INNER JOIN rfqs r
        ON r.id = a.rfq_id

      LEFT JOIN purchase_requisitions pr
        ON pr.id = r.requisition_id

      LEFT JOIN suppliers s
        ON s.id = a.recommended_supplier_id

      LEFT JOIN supplier_quotations q
        ON q.id = a.quotation_id

      WHERE a.approval_status = 'Approved'

      ORDER BY a.approved_at DESC, a.id DESC
    `);

    return res.status(200).json({
      success: true,
      count: approvals.length,
      approvals,
    });
  } catch (error) {
    console.error("Approved RFQ Recommendations Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch approved RFQ recommendations.",
      error: error.message,
    });
  }
};
// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  getApprovedRequisitions,
  getAllRFQs,
  getRFQById,
  createRFQ,
  sendRFQ,
  getRFQSuppliers,
  getRFQQuotations,
  addQuotation,
  addNegotiation,
  submitRecommendation,
  updateApproval,
  getRFQHistory,
  getPendingRFQApprovals,
  getApprovedRFQRecommendations,
};
