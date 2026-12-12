const db = require("../config/db");

// =====================================================
// HELPERS
// =====================================================

const money = (value) => Number(Number(value || 0).toFixed(2));

const generatePaymentNumber = () => {
  const year = new Date().getFullYear();
  const unique = Date.now().toString().slice(-8);
  return `PAY-${year}-${unique}`;
};

const validatePayment = (body) => {
  const { supplierId, date, method, reference, amount, allocations } = body;

  if (!supplierId || !date || !method || !reference?.trim()) {
    throw new Error("Complete all required payment details.");
  }

  if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
    throw new Error("Enter a valid payment amount.");
  }

  if (!Array.isArray(allocations) || allocations.length === 0) {
    throw new Error("Allocate payment to at least one invoice.");
  }

  const seen = new Set();

  for (const allocation of allocations) {
    const invoiceId = Number(allocation.invoiceId);
    const allocatedAmount = Number(allocation.amount);

    if (
      !Number.isInteger(invoiceId) ||
      invoiceId <= 0 ||
      !Number.isFinite(allocatedAmount) ||
      allocatedAmount <= 0
    ) {
      throw new Error("Invalid invoice allocation.");
    }

    if (seen.has(invoiceId)) {
      throw new Error("An invoice cannot be allocated more than once.");
    }

    seen.add(invoiceId);
  }
};

const recalculateInvoice = async (connection, invoiceId) => {
  const [rows] = await connection.execute(
    `
    SELECT
      si.grand_total,
      COALESCE(SUM(spa.allocated_amount), 0) AS paid_amount
    FROM supplier_invoices si
    LEFT JOIN supplier_payment_allocations spa
      ON spa.supplier_invoice_id = si.id
    WHERE si.id = ?
    GROUP BY si.id
    `,
    [invoiceId],
  );

  if (!rows.length) {
    throw new Error(`Invoice ${invoiceId} not found.`);
  }

  const total = money(rows[0].grand_total);
  const paid = money(rows[0].paid_amount);
  const balance = money(Math.max(0, total - paid));

  let status = "Pending";

  if (paid >= total && total > 0) {
    status = "Paid";
  } else if (paid > 0) {
    status = "Partially Paid";
  }

  await connection.execute(
    `
    UPDATE supplier_invoices
    SET
      amount_paid = ?,
      balance_due = ?,
      payment_status = ?
    WHERE id = ?
    `,
    [paid, balance, status, invoiceId],
  );
};

const saveAllocations = async (
  connection,
  paymentId,
  supplierId,
  allocations,
) => {
  const affectedInvoices = [];

  for (const allocation of allocations) {
    const invoiceId = Number(allocation.invoiceId);
    const amount = money(allocation.amount);

    const [rows] = await connection.execute(
      `
      SELECT
        id,
        supplier_id,
        grand_total,
        invoice_status
      FROM supplier_invoices
      WHERE id = ?
      FOR UPDATE
      `,
      [invoiceId],
    );

    if (!rows.length) {
      throw new Error(`Invoice ${invoiceId} does not exist.`);
    }

    const invoice = rows[0];

    if (Number(invoice.supplier_id) !== Number(supplierId)) {
      throw new Error("Selected invoice does not belong to this supplier.");
    }

    const [paidRows] = await connection.execute(
      `
      SELECT COALESCE(SUM(allocated_amount), 0) AS paid
      FROM supplier_payment_allocations
      WHERE supplier_invoice_id = ?
      `,
      [invoiceId],
    );

    const paid = money(paidRows[0].paid);
    const balance = money(Number(invoice.grand_total) - paid);

    if (amount > balance) {
      throw new Error(
        `Invoice ${invoiceId} has only ₹${balance.toFixed(2)} outstanding.`,
      );
    }

    await connection.execute(
      `
      INSERT INTO supplier_payment_allocations (
        supplier_payment_id,
        supplier_invoice_id,
        allocated_amount
      )
      VALUES (?, ?, ?)
      `,
      [paymentId, invoiceId, amount],
    );

    affectedInvoices.push(invoiceId);
  }

  return affectedInvoices;
};

// =====================================================
// GET OUTSTANDING INVOICES AND SUPPLIERS
// GET /api/supplier-payments/invoices
// =====================================================

exports.getOutstandingInvoices = async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT
        si.id,
        si.invoice_number,
        si.invoice_date,
        si.due_date,
        si.purchase_order_id,
        si.grand_total,
        si.amount_paid,
        si.balance_due,
        si.payment_status,
        si.supplier_id,
        s.supplier_name
      FROM supplier_invoices si
      INNER JOIN suppliers s
        ON s.id = si.supplier_id
      
      ORDER BY si.due_date ASC, si.id ASC
    `);

    const invoices = rows.map((row) => ({
      id: row.id,
      invoiceNo: row.invoice_number,
      supplierId: String(row.supplier_id),
      supplier: row.supplier_name,
      date: row.invoice_date ? String(row.invoice_date).slice(0, 10) : null,
      dueDate: row.due_date ? String(row.due_date).slice(0, 10) : null,
      total: money(row.grand_total),
      paid: money(row.amount_paid),
      balance: money(row.balance_due),
      status: row.payment_status,
      poId: row.purchase_order_id,
    }));

    const supplierMap = new Map();

    invoices.forEach((invoice) => {
      if (!supplierMap.has(invoice.supplierId)) {
        supplierMap.set(invoice.supplierId, {
          id: invoice.supplierId,
          name: invoice.supplier,
          total: 0,
          paid: 0,
          balance: 0,
          invoiceCount: 0,
        });
      }

      const supplier = supplierMap.get(invoice.supplierId);

      supplier.total += invoice.total;
      supplier.paid += invoice.paid;
      supplier.balance += invoice.balance;
      supplier.invoiceCount += 1;
    });

    const [creditRows] = await db.execute(`
      SELECT
        supplier_id,
        COALESCE(SUM(credit_amount), 0) AS credit
      FROM supplier_payments
      GROUP BY supplier_id
    `);

    const credits = {};

    creditRows.forEach((row) => {
      credits[String(row.supplier_id)] = money(row.credit);
    });

    res.status(200).json({
      success: true,
      data: {
        invoices,
        suppliers: Array.from(supplierMap.values()).sort(
          (a, b) => b.balance - a.balance,
        ),
        credits,
      },
    });
  } catch (error) {
    console.error("Get Outstanding Invoices Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch outstanding invoices.",
      error: error.message,
    });
  }
};

// =====================================================
// GET PAYMENT HISTORY
// GET /api/supplier-payments
// =====================================================

exports.getPayments = async (req, res) => {
  try {
    const [payments] = await db.execute(`
      SELECT
        sp.*,
        s.supplier_name
      FROM supplier_payments sp
      INNER JOIN suppliers s
        ON s.id = sp.supplier_id
      ORDER BY sp.id DESC
    `);

    const output = [];

    for (const payment of payments) {
      const [allocations] = await db.execute(
        `
        SELECT
          spa.id,
          spa.supplier_invoice_id,
          spa.allocated_amount,
          si.invoice_number
        FROM supplier_payment_allocations spa
        INNER JOIN supplier_invoices si
          ON si.id = spa.supplier_invoice_id
        WHERE spa.supplier_payment_id = ?
        ORDER BY spa.id
        `,
        [payment.id],
      );

      output.push({
        id: payment.id,
        paymentNo: payment.payment_number,
        supplierId: String(payment.supplier_id),
        supplier: payment.supplier_name,
        date: String(payment.payment_date).slice(0, 10),
        method: payment.payment_method,
        reference: payment.reference_number,
        amount: money(payment.total_amount),
        allocatedAmount: money(payment.allocated_amount),
        credit: money(payment.credit_amount),
        notes: payment.notes || "",
        invoiceAllocations: allocations.map((item) => ({
          id: item.id,
          invoiceId: item.supplier_invoice_id,
          invoiceNo: item.invoice_number,
          amount: money(item.allocated_amount),
        })),
      });
    }

    res.status(200).json({
      success: true,
      data: output,
    });
  } catch (error) {
    console.error("Get Payments Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch payment history.",
      error: error.message,
    });
  }
};

// =====================================================
// CREATE PAYMENT
// POST /api/supplier-payments
// =====================================================

exports.createPayment = async (req, res) => {
  let connection;
  let transactionStarted = false;

  try {
    validatePayment(req.body);

    const { supplierId, date, method, reference, amount, allocations, notes } =
      req.body;

    const totalAmount = money(amount);

    const allocatedAmount = money(
      allocations.reduce((sum, item) => sum + Number(item.amount), 0),
    );

    if (allocatedAmount > totalAmount) {
      throw new Error("Invoice allocations cannot exceed the payment amount.");
    }

    const creditAmount = money(totalAmount - allocatedAmount);

    connection = await db.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [supplierRows] = await connection.execute(
      `SELECT id FROM suppliers WHERE id = ? FOR UPDATE`,
      [Number(supplierId)],
    );

    if (!supplierRows.length) {
      throw new Error("Supplier not found.");
    }

    const paymentNumber = generatePaymentNumber();

    const [result] = await connection.execute(
      `
      INSERT INTO supplier_payments (
        payment_number,
        supplier_id,
        payment_date,
        payment_method,
        reference_number,
        total_amount,
        allocated_amount,
        credit_amount,
        notes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        paymentNumber,
        Number(supplierId),
        date,
        method,
        reference.trim(),
        totalAmount,
        allocatedAmount,
        creditAmount,
        notes || null,
      ],
    );

    const paymentId = result.insertId;

    const affectedInvoices = await saveAllocations(
      connection,
      paymentId,
      Number(supplierId),
      allocations,
    );

    for (const invoiceId of affectedInvoices) {
      await recalculateInvoice(connection, invoiceId);
    }

    await connection.commit();
    transactionStarted = false;

    res.status(201).json({
      success: true,
      message: "Payment recorded successfully.",
      data: {
        id: paymentId,
        paymentNo: paymentNumber,
        credit: creditAmount,
      },
    });
  } catch (error) {
    if (connection && transactionStarted) {
      await connection.rollback();
    }

    console.error("Create Payment Error:", error);

    res.status(400).json({
      success: false,
      message: error.message,
    });
  } finally {
    if (connection) connection.release();
  }
};

// =====================================================
// UPDATE PAYMENT
// PUT /api/supplier-payments/:id
// =====================================================

exports.updatePayment = async (req, res) => {
  let connection;
  let transactionStarted = false;

  try {
    validatePayment(req.body);

    const paymentId = Number(req.params.id);

    if (!Number.isInteger(paymentId) || paymentId <= 0) {
      throw new Error("Invalid payment ID.");
    }

    const { supplierId, date, method, reference, amount, allocations, notes } =
      req.body;

    const totalAmount = money(amount);

    const allocatedAmount = money(
      allocations.reduce((sum, item) => sum + Number(item.amount), 0),
    );

    if (allocatedAmount > totalAmount) {
      throw new Error("Invoice allocations cannot exceed the payment amount.");
    }

    const creditAmount = money(totalAmount - allocatedAmount);

    connection = await db.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [paymentRows] = await connection.execute(
      `
      SELECT *
      FROM supplier_payments
      WHERE id = ?
      FOR UPDATE
      `,
      [paymentId],
    );

    if (!paymentRows.length) {
      throw new Error("Payment not found.");
    }

    const oldSupplierId = Number(paymentRows[0].supplier_id);

    const [oldAllocations] = await connection.execute(
      `
      SELECT supplier_invoice_id
      FROM supplier_payment_allocations
      WHERE supplier_payment_id = ?
      `,
      [paymentId],
    );

    const affectedInvoices = new Set(
      oldAllocations.map((item) => Number(item.supplier_invoice_id)),
    );

    await connection.execute(
      `
      DELETE FROM supplier_payment_allocations
      WHERE supplier_payment_id = ?
      `,
      [paymentId],
    );

    const [supplierRows] = await connection.execute(
      `SELECT id FROM suppliers WHERE id = ? FOR UPDATE`,
      [Number(supplierId)],
    );

    if (!supplierRows.length) {
      throw new Error("Supplier not found.");
    }

    const newInvoiceIds = await saveAllocations(
      connection,
      paymentId,
      Number(supplierId),
      allocations,
    );

    newInvoiceIds.forEach((id) => affectedInvoices.add(id));

    await connection.execute(
      `
      UPDATE supplier_payments
      SET
        supplier_id = ?,
        payment_date = ?,
        payment_method = ?,
        reference_number = ?,
        total_amount = ?,
        allocated_amount = ?,
        credit_amount = ?,
        notes = ?
      WHERE id = ?
      `,
      [
        Number(supplierId),
        date,
        method,
        reference.trim(),
        totalAmount,
        allocatedAmount,
        creditAmount,
        notes || null,
        paymentId,
      ],
    );

    for (const invoiceId of affectedInvoices) {
      await recalculateInvoice(connection, invoiceId);
    }

    await connection.commit();
    transactionStarted = false;

    res.status(200).json({
      success: true,
      message: "Payment updated successfully.",
      data: {
        id: paymentId,
        credit: creditAmount,
        previousSupplierId: oldSupplierId,
      },
    });
  } catch (error) {
    if (connection && transactionStarted) {
      await connection.rollback();
    }

    console.error("Update Payment Error:", error);

    res.status(400).json({
      success: false,
      message: error.message,
    });
  } finally {
    if (connection) connection.release();
  }
};

// =====================================================
// DELETE PAYMENT
// DELETE /api/supplier-payments/:id
// =====================================================

exports.deletePayment = async (req, res) => {
  let connection;
  let transactionStarted = false;

  try {
    const paymentId = Number(req.params.id);

    if (!Number.isInteger(paymentId) || paymentId <= 0) {
      throw new Error("Invalid payment ID.");
    }

    connection = await db.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [paymentRows] = await connection.execute(
      `
      SELECT id
      FROM supplier_payments
      WHERE id = ?
      FOR UPDATE
      `,
      [paymentId],
    );

    if (!paymentRows.length) {
      throw new Error("Payment not found.");
    }

    const [allocations] = await connection.execute(
      `
      SELECT supplier_invoice_id
      FROM supplier_payment_allocations
      WHERE supplier_payment_id = ?
      `,
      [paymentId],
    );

    const affectedInvoices = allocations.map((item) =>
      Number(item.supplier_invoice_id),
    );

    // Allocation rows are deleted by ON DELETE CASCADE.
    await connection.execute(`DELETE FROM supplier_payments WHERE id = ?`, [
      paymentId,
    ]);

    for (const invoiceId of affectedInvoices) {
      await recalculateInvoice(connection, invoiceId);
    }

    await connection.commit();
    transactionStarted = false;

    res.status(200).json({
      success: true,
      message: "Payment deleted and invoice balances recalculated.",
    });
  } catch (error) {
    if (connection && transactionStarted) {
      await connection.rollback();
    }

    console.error("Delete Payment Error:", error);

    res.status(400).json({
      success: false,
      message: error.message,
    });
  } finally {
    if (connection) connection.release();
  }
};
