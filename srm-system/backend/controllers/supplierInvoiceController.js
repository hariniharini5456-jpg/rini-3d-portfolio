const db = require("../config/db");

// =====================================================
// HELPERS
// =====================================================

const calculateTotals = (subtotal, discount, gstType, gstRate) => {
  const discountAmount = Number(discount || 0);
  const rate = Number(gstRate || 0);

  if (
    !Number.isFinite(discountAmount) ||
    !Number.isFinite(subtotal) ||
    subtotal < 0 ||
    discountAmount < 0 ||
    discountAmount > subtotal
  ) {
    throw new Error("Invalid discount amount.");
  }

  if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
    throw new Error("Invalid GST rate.");
  }

  const taxableAmount = Number((subtotal - discountAmount).toFixed(2));

  let cgst = 0;
  let sgst = 0;
  let igst = 0;

  if (gstType === "Inter-State") {
    igst = (taxableAmount * rate) / 100;
  } else {
    cgst = (taxableAmount * rate) / 200;
    sgst = (taxableAmount * rate) / 200;
  }

  cgst = Number(cgst.toFixed(2));
  sgst = Number(sgst.toFixed(2));
  igst = Number(igst.toFixed(2));

  const grandTotal = Number((taxableAmount + cgst + sgst + igst).toFixed(2));

  return {
    subtotal,
    discount: discountAmount,
    taxableAmount,
    cgst,
    sgst,
    igst,
    grandTotal,
  };
};

const getPaymentStatus = (paid, total) => {
  if (paid >= total && total > 0) return "Paid";
  if (paid > 0) return "Partially Paid";
  return "Pending";
};

const formatDate = (value) => {
  if (!value) return null;

  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }

  return String(value).slice(0, 10);
};

// =====================================================
// GET PO AND GRN OPTIONS
// GET /api/supplier-invoices/options
// =====================================================

exports.getInvoiceOptions = async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT
        grn.id AS grn_id,
        grn.grn_number,
        grn.grn_date,
        grn.purchase_order_id,
        grn.supplier_id,
        po.po_number,
        s.supplier_name
      FROM goods_received_notes grn
      INNER JOIN purchase_orders po
        ON po.id = grn.purchase_order_id
      INNER JOIN suppliers s
        ON s.id = grn.supplier_id
      WHERE EXISTS (
        SELECT 1
        FROM goods_received_items gri
        WHERE gri.grn_id = grn.id
          AND gri.accepted_quantity > 0
      )
      ORDER BY grn.id DESC
    `);

    res.status(200).json({
      success: true,
      data: rows.map((row) => ({
        grnId: row.grn_id,
        grnNo: row.grn_number,
        grnDate: formatDate(row.grn_date),
        poId: row.purchase_order_id,
        poNo: row.po_number,
        supplierId: row.supplier_id,
        supplier: row.supplier_name,
      })),
    });
  } catch (error) {
    console.error("Supplier Invoice Options Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load PO and GRN options.",
      error: error.message,
    });
  }
};

// =====================================================
// GET ACCEPTED ITEMS FOR SELECTED GRN
// GET /api/supplier-invoices/grn/:grnId/items
// =====================================================

exports.getGRNItems = async (req, res) => {
  try {
    const grnId = Number(req.params.grnId);

    if (!Number.isInteger(grnId) || grnId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid GRN ID.",
      });
    }

    const [items] = await db.execute(
      `
      SELECT
        gri.id AS grn_item_id,
        gri.po_item_id,
        gri.item_code,
        gri.item_name,
        gri.accepted_quantity,
        gri.unit_price,
        poi.unit
      FROM goods_received_items gri
      INNER JOIN purchase_order_items poi
        ON poi.id = gri.po_item_id
      WHERE gri.grn_id = ?
        AND gri.accepted_quantity > 0
      ORDER BY gri.id
      `,
      [grnId],
    );

    const output = [];

    for (const item of items) {
      const [usedRows] = await db.execute(
        `
        SELECT COALESCE(SUM(invoice_quantity), 0)
          AS invoiced_quantity
        FROM supplier_invoice_items
        WHERE grn_item_id = ?
        `,
        [item.grn_item_id],
      );

      const accepted = Number(item.accepted_quantity || 0);
      const invoiced = Number(usedRows[0].invoiced_quantity || 0);

      output.push({
        grnItemId: item.grn_item_id,
        poItemId: item.po_item_id,
        code: item.item_code || `ITEM-${item.po_item_id}`,
        name: item.item_name,
        accepted,
        invoiced,
        remaining: Math.max(0, accepted - invoiced),
        unit: item.unit || "Pieces",
        rate: Number(item.unit_price || 0),
      });
    }

    res.status(200).json({
      success: true,
      data: output,
    });
  } catch (error) {
    console.error("Supplier Invoice GRN Items Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load accepted GRN items.",
      error: error.message,
    });
  }
};

// =====================================================
// GET ALL SUPPLIER INVOICES
// GET /api/supplier-invoices
// =====================================================

exports.getInvoices = async (req, res) => {
  try {
    const [invoices] = await db.execute(`
      SELECT
        si.*,
        po.po_number,
        grn.grn_number,
        s.supplier_name
      FROM supplier_invoices si
      INNER JOIN purchase_orders po
        ON po.id = si.purchase_order_id
      LEFT JOIN goods_received_notes grn
        ON grn.id = si.grn_id
      INNER JOIN suppliers s
        ON s.id = si.supplier_id
      ORDER BY si.id DESC
    `);

    const output = [];

    for (const invoice of invoices) {
      const [items] = await db.execute(
        `
        SELECT
          id,
          grn_item_id,
          po_item_id,
          item_code,
          item_name,
          accepted_quantity,
          invoice_quantity,
          unit,
          unit_price,
          total_amount
        FROM supplier_invoice_items
        WHERE supplier_invoice_id = ?
        ORDER BY id
        `,
        [invoice.id],
      );

      output.push({
        id: invoice.id,
        invoiceNo: invoice.invoice_number,
        date: formatDate(invoice.invoice_date),
        dueDate: formatDate(invoice.due_date),

        poId: invoice.purchase_order_id,
        poNo: invoice.po_number,

        grnId: invoice.grn_id,
        grnNo: invoice.grn_number || "",

        supplierId: invoice.supplier_id,
        supplier: invoice.supplier_name,

        gstType: invoice.gst_type,
        gstRate: Number(invoice.gst_rate),

        subtotal: Number(invoice.subtotal),
        discount: Number(invoice.discount),
        taxableAmount: Number(invoice.taxable_amount),

        cgst: Number(invoice.cgst_amount),
        sgst: Number(invoice.sgst_amount),
        igst: Number(invoice.igst_amount),

        grandTotal: Number(invoice.grand_total),
        amountPaid: Number(invoice.amount_paid),
        balanceDue: Number(invoice.balance_due),

        status: invoice.payment_status,
        invoiceStatus: invoice.invoice_status,
        remarks: invoice.remarks || "",

        items: items.map((item) => ({
          id: item.id,
          grnItemId: item.grn_item_id,
          poItemId: item.po_item_id,
          code: item.item_code || `ITEM-${item.po_item_id}`,
          name: item.item_name,
          accepted: Number(item.accepted_quantity),
          quantity: Number(item.invoice_quantity),
          rate: Number(item.unit_price),
          unit: item.unit,
          amount: Number(item.total_amount),
        })),
      });
    }

    res.status(200).json({
      success: true,
      data: output,
    });
  } catch (error) {
    console.error("Get Supplier Invoices Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch supplier invoices.",
      error: error.message,
    });
  }
};

// =====================================================
// CREATE SUPPLIER INVOICE
// POST /api/supplier-invoices
// =====================================================

exports.createInvoice = async (req, res) => {
  let connection;
  let transactionStarted = false;

  try {
    const {
      invoiceNo,
      date,
      dueDate,
      poId,
      grnId,
      supplierId,
      gstType,
      gstRate,
      discount,
      remarks,
      items,
    } = req.body;

    if (
      !invoiceNo ||
      !date ||
      !poId ||
      !grnId ||
      !supplierId ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Complete all required invoice details.",
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    // Verify selected GRN, PO and supplier
    const [grns] = await connection.execute(
      `
      SELECT id, grn_number
      FROM goods_received_notes
      WHERE id = ?
        AND purchase_order_id = ?
        AND supplier_id = ?
      FOR UPDATE
      `,
      [Number(grnId), Number(poId), Number(supplierId)],
    );

    if (!grns.length) {
      throw new Error("Selected GRN does not match the PO and supplier.");
    }

    const preparedItems = [];
    let subtotal = 0;

    for (const item of items) {
      const grnItemId = Number(item.grnItemId);
      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unitPrice);

      if (
        !Number.isInteger(grnItemId) ||
        !Number.isInteger(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(unitPrice) ||
        unitPrice < 0
      ) {
        throw new Error("Invalid invoice item quantity or rate.");
      }

      // Get accepted GRN item
      const [grnItems] = await connection.execute(
        `
        SELECT
          id,
          po_item_id,
          item_code,
          item_name,
          accepted_quantity,
          unit_price
        FROM goods_received_items
        WHERE id = ?
          AND grn_id = ?
        FOR UPDATE
        `,
        [grnItemId, Number(grnId)],
      );

      if (!grnItems.length) {
        throw new Error("An item does not belong to the selected GRN.");
      }

      const grnItem = grnItems[0];

      // Check already invoiced quantity
      const [usedRows] = await connection.execute(
        `
        SELECT COALESCE(SUM(invoice_quantity), 0)
          AS invoiced_quantity
        FROM supplier_invoice_items
        WHERE grn_item_id = ?
        `,
        [grnItemId],
      );

      const accepted = Number(grnItem.accepted_quantity);
      const alreadyInvoiced = Number(usedRows[0].invoiced_quantity);

      const remaining = accepted - alreadyInvoiced;

      if (quantity > remaining) {
        throw new Error(
          `${grnItem.item_name}: only ${remaining} accepted quantity remains available for invoicing.`,
        );
      }

      const lineTotal = Number((quantity * unitPrice).toFixed(2));

      subtotal += lineTotal;

      preparedItems.push({
        grnItemId,
        poItemId: grnItem.po_item_id,
        itemCode: grnItem.item_code,
        itemName: grnItem.item_name,
        accepted,
        quantity,
        unitPrice,
        lineTotal,
      });
    }

    subtotal = Number(subtotal.toFixed(2));

    const totals = calculateTotals(
      subtotal,
      discount,
      gstType || "Intra-State",
      gstRate,
    );

    // Payments are recorded separately through Accounts.
    const amountPaid = 0;
    const balanceDue = totals.grandTotal;
    const paymentStatus = getPaymentStatus(amountPaid, totals.grandTotal);

    // Insert supplier invoice
    const [result] = await connection.execute(
      `
      INSERT INTO supplier_invoices (
        invoice_number,
        invoice_date,
        due_date,
        purchase_order_id,
        grn_id,
        supplier_id,
        gst_type,
        gst_rate,
        subtotal,
        discount,
        taxable_amount,
        cgst_amount,
        sgst_amount,
        igst_amount,
        grand_total,
        amount_paid,
        balance_due,
        payment_status,
        remarks
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        invoiceNo.trim(),
        date,
        dueDate || null,
        Number(poId),
        Number(grnId),
        Number(supplierId),
        gstType || "Intra-State",
        Number(gstRate || 0),
        totals.subtotal,
        totals.discount,
        totals.taxableAmount,
        totals.cgst,
        totals.sgst,
        totals.igst,
        totals.grandTotal,
        amountPaid,
        balanceDue,
        paymentStatus,
        remarks || null,
      ],
    );

    const invoiceId = result.insertId;

    // Insert invoice items
    for (const item of preparedItems) {
      const [poItems] = await connection.execute(
        `
        SELECT unit
        FROM purchase_order_items
        WHERE id = ?
        `,
        [item.poItemId],
      );

      if (!poItems.length) {
        throw new Error(`Purchase order item not found: ${item.itemName}`);
      }

      await connection.execute(
        `
        INSERT INTO supplier_invoice_items (
          supplier_invoice_id,
          grn_item_id,
          po_item_id,
          item_code,
          item_name,
          accepted_quantity,
          invoice_quantity,
          unit,
          unit_price,
          total_amount
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          invoiceId,
          item.grnItemId,
          item.poItemId,
          item.itemCode,
          item.itemName,
          item.accepted,
          item.quantity,
          poItems[0].unit || "Pieces",
          item.unitPrice,
          item.lineTotal,
        ],
      );
    }

    await connection.commit();
    transactionStarted = false;

    res.status(201).json({
      success: true,
      message: "Supplier invoice created successfully.",
      invoiceId,
    });
  } catch (error) {
    if (connection && transactionStarted) {
      await connection.rollback();
    }

    console.error("Create Supplier Invoice Error:", error);

    res.status(400).json({
      success: false,
      message:
        error.code === "ER_DUP_ENTRY"
          ? "This supplier invoice number already exists."
          : error.message,
    });
  } finally {
    if (connection) connection.release();
  }
};

// =====================================================
// UPDATE SUPPLIER INVOICE
// PUT /api/supplier-invoices/:id
// =====================================================

exports.updateInvoice = async (req, res) => {
  let connection;
  let transactionStarted = false;

  try {
    const invoiceId = Number(req.params.id);

    const {
      invoiceNo,
      date,
      dueDate,
      gstType,
      gstRate,
      discount,
      remarks,
      items,
    } = req.body;

    if (!Number.isInteger(invoiceId) || invoiceId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID.",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invoice must contain at least one item.",
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [existingRows] = await connection.execute(
      `
      SELECT *
      FROM supplier_invoices
      WHERE id = ?
      FOR UPDATE
      `,
      [invoiceId],
    );

    if (!existingRows.length) {
      throw new Error("Supplier invoice not found.");
    }

    const existing = existingRows[0];

    const preparedItems = [];
    let subtotal = 0;

    for (const item of items) {
      const grnItemId = Number(item.grnItemId);
      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unitPrice);

      if (
        !Number.isInteger(grnItemId) ||
        !Number.isInteger(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(unitPrice) ||
        unitPrice < 0
      ) {
        throw new Error("Invalid invoice item quantity or rate.");
      }

      const [grnItems] = await connection.execute(
        `
        SELECT
          id,
          po_item_id,
          item_code,
          item_name,
          accepted_quantity
        FROM goods_received_items
        WHERE id = ?
          AND grn_id = ?
        FOR UPDATE
        `,
        [grnItemId, existing.grn_id],
      );

      if (!grnItems.length) {
        throw new Error("Invoice item does not belong to the original GRN.");
      }

      const [usedRows] = await connection.execute(
        `
        SELECT COALESCE(SUM(invoice_quantity), 0)
          AS invoiced_quantity
        FROM supplier_invoice_items
        WHERE grn_item_id = ?
          AND supplier_invoice_id <> ?
        `,
        [grnItemId, invoiceId],
      );

      const accepted = Number(grnItems[0].accepted_quantity);

      const alreadyInvoiced = Number(usedRows[0].invoiced_quantity);

      const remaining = accepted - alreadyInvoiced;

      if (quantity > remaining) {
        throw new Error(
          `${grnItems[0].item_name}: maximum available invoice quantity is ${remaining}.`,
        );
      }

      const lineTotal = Number((quantity * unitPrice).toFixed(2));

      subtotal += lineTotal;

      preparedItems.push({
        grnItemId,
        poItemId: grnItems[0].po_item_id,
        itemCode: grnItems[0].item_code,
        itemName: grnItems[0].item_name,
        accepted,
        quantity,
        unitPrice,
        lineTotal,
      });
    }

    subtotal = Number(subtotal.toFixed(2));

    const finalGstType = gstType || existing.gst_type;

    const finalGstRate =
      gstRate === undefined ? Number(existing.gst_rate) : Number(gstRate);

    const totals = calculateTotals(
      subtotal,
      discount,
      finalGstType,
      finalGstRate,
    );

    const paid = Number(existing.amount_paid);

    const balance = Number((totals.grandTotal - paid).toFixed(2));

    if (balance < 0) {
      throw new Error(
        "Invoice total cannot be less than the amount already paid.",
      );
    }

    const status = getPaymentStatus(paid, totals.grandTotal);

    // Update invoice
    await connection.execute(
      `
      UPDATE supplier_invoices
      SET
        invoice_number = ?,
        invoice_date = ?,
        due_date = ?,
        gst_type = ?,
        gst_rate = ?,
        subtotal = ?,
        discount = ?,
        taxable_amount = ?,
        cgst_amount = ?,
        sgst_amount = ?,
        igst_amount = ?,
        grand_total = ?,
        balance_due = ?,
        payment_status = ?,
        remarks = ?
      WHERE id = ?
      `,
      [
        invoiceNo || existing.invoice_number,
        date || formatDate(existing.invoice_date),
        dueDate || null,
        finalGstType,
        finalGstRate,
        totals.subtotal,
        totals.discount,
        totals.taxableAmount,
        totals.cgst,
        totals.sgst,
        totals.igst,
        totals.grandTotal,
        balance,
        status,
        remarks || null,
        invoiceId,
      ],
    );

    // Remove old items
    await connection.execute(
      `
      DELETE FROM supplier_invoice_items
      WHERE supplier_invoice_id = ?
      `,
      [invoiceId],
    );

    // Insert updated items
    for (const item of preparedItems) {
      const [poItems] = await connection.execute(
        `
        SELECT unit
        FROM purchase_order_items
        WHERE id = ?
        `,
        [item.poItemId],
      );

      if (!poItems.length) {
        throw new Error(`Purchase order item not found: ${item.itemName}`);
      }

      await connection.execute(
        `
        INSERT INTO supplier_invoice_items (
          supplier_invoice_id,
          grn_item_id,
          po_item_id,
          item_code,
          item_name,
          accepted_quantity,
          invoice_quantity,
          unit,
          unit_price,
          total_amount
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          invoiceId,
          item.grnItemId,
          item.poItemId,
          item.itemCode,
          item.itemName,
          item.accepted,
          item.quantity,
          poItems[0].unit || "Pieces",
          item.unitPrice,
          item.lineTotal,
        ],
      );
    }

    await connection.commit();
    transactionStarted = false;

    res.status(200).json({
      success: true,
      message: "Supplier invoice updated successfully.",
    });
  } catch (error) {
    if (connection && transactionStarted) {
      await connection.rollback();
    }

    console.error("Update Supplier Invoice Error:", error);

    res.status(400).json({
      success: false,
      message:
        error.code === "ER_DUP_ENTRY"
          ? "This invoice number already exists."
          : error.message,
    });
  } finally {
    if (connection) connection.release();
  }
};

// =====================================================
// DELETE SUPPLIER INVOICE
// DELETE /api/supplier-invoices/:id
// =====================================================

exports.deleteInvoice = async (req, res) => {
  let connection;
  let transactionStarted = false;

  try {
    const invoiceId = Number(req.params.id);

    if (!Number.isInteger(invoiceId) || invoiceId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID.",
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [existing] = await connection.execute(
      `
      SELECT id
      FROM supplier_invoices
      WHERE id = ?
      FOR UPDATE
      `,
      [invoiceId],
    );

    if (!existing.length) {
      await connection.rollback();
      transactionStarted = false;

      return res.status(404).json({
        success: false,
        message: "Supplier invoice not found.",
      });
    }

    // Delete child records first
    await connection.execute(
      `
      DELETE FROM supplier_invoice_items
      WHERE supplier_invoice_id = ?
      `,
      [invoiceId],
    );

    // Delete invoice
    await connection.execute(
      `
      DELETE FROM supplier_invoices
      WHERE id = ?
      `,
      [invoiceId],
    );

    await connection.commit();
    transactionStarted = false;

    res.status(200).json({
      success: true,
      message: "Supplier invoice deleted successfully.",
    });
  } catch (error) {
    if (connection && transactionStarted) {
      await connection.rollback();
    }

    console.error("Delete Supplier Invoice Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to delete supplier invoice.",
      error: error.message,
    });
  } finally {
    if (connection) connection.release();
  }
};
