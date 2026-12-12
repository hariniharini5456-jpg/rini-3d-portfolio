const db = require("../config/db");

// GET /api/transaction-history
const getTransactionHistory = async (req, res) => {
  try {
    const [invoiceRows] = await db.execute(`
      SELECT
        si.id,
        si.invoice_date AS transaction_date,
        si.invoice_number AS reference_number,
        s.id AS supplier_id,
        s.supplier_name,
        si.grand_total,
        si.invoice_status,
        si.payment_status,
        si.remarks
      FROM supplier_invoices si
      INNER JOIN suppliers s ON s.id = si.supplier_id
      WHERE si.invoice_status = 'Verified'
    `);

    const [paymentRows] = await db.execute(`
      SELECT
        sp.id,
        sp.payment_number,
        sp.payment_date AS transaction_date,
        sp.reference_number,
        sp.supplier_id,
        s.supplier_name,
        sp.payment_method,
        sp.total_amount,
        sp.notes
      FROM supplier_payments sp
      INNER JOIN suppliers s ON s.id = sp.supplier_id
    `);

    const transactions = [
      ...invoiceRows.map((row) => ({
        id: `INV-${row.id}`,
        date: row.transaction_date,
        transactionId: `INV-TXN-${row.id}`,
        supplier: row.supplier_name,
        supplierId: row.supplier_id,
        reference: row.reference_number,
        type: "Supplier Invoice",
        journal: "Purchase",
        debit: 0,
        credit: Number(row.grand_total || 0),
        method: "-",
        status: row.invoice_status,
        description: row.remarks || "Supplier invoice",
        createdBy: "Accounts",
      })),

      ...paymentRows.map((row) => ({
        id: `PAY-${row.id}`,
        date: row.transaction_date,
        transactionId: row.payment_number,
        supplier: row.supplier_name,
        supplierId: row.supplier_id,
        reference: row.reference_number,
        type: "Supplier Payment",
        journal: row.payment_method === "Cash" ? "Cash" : "Bank",
        debit: Number(row.total_amount || 0),
        credit: 0,
        method: row.payment_method,
        status: "Completed",
        description: row.notes || "Payment to supplier",
        createdBy: "Accounts",
      })),
    ];

    // Calculate running balance separately for each supplier.
    const sorted = transactions.sort(
      (a, b) =>
        new Date(a.date) - new Date(b.date) ||
        String(a.id).localeCompare(String(b.id)),
    );

    const balances = {};

    const ledgerRows = sorted.map((item) => {
      const supplierKey = item.supplierId;

      balances[supplierKey] =
        (balances[supplierKey] || 0) + item.credit - item.debit;

      return {
        ...item,
        balance: Number(balances[supplierKey].toFixed(2)),
      };
    });

    ledgerRows.sort(
      (a, b) =>
        new Date(b.date) - new Date(a.date) ||
        String(b.id).localeCompare(String(a.id)),
    );

    return res.status(200).json({
      success: true,
      count: ledgerRows.length,
      data: ledgerRows,
    });
  } catch (error) {
    console.error("Transaction History Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load transaction history",
      error: error.message,
    });
  }
};

module.exports = {
  getTransactionHistory,
};
