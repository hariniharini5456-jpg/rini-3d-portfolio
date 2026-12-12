const db = require("../config/db");

// GET /api/staff/overview/stats
exports.getStaffOverviewStats = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        (
          SELECT COUNT(*)
          FROM suppliers
          WHERE LOWER(status) = 'active'
        ) AS activeSuppliers,

        (
          SELECT COUNT(*)
          FROM purchase_requisitions
          WHERE status = 'Pending Approval'
            AND approval_status = 'Pending'
        ) AS pendingRequests,

        (
          SELECT COUNT(*)
          FROM rfqs
          WHERE status IN (
            'Draft',
            'Sent to Suppliers',
            'Collecting Quotes',
            'Quotes Received'
          )
        ) AS openRFQs,

        (
          SELECT COUNT(*)
          FROM supplier_quotations
        ) AS receivedQuotations,

        (
          SELECT COUNT(*)
          FROM purchase_orders
        ) AS totalPurchaseOrders,

        (
          SELECT COUNT(*)
          FROM order_tracking
          WHERE shipment_status = 'In Transit'
        ) AS shipmentsInTransit,

        (
          SELECT COUNT(*)
          FROM goods_received_notes
          WHERE grn_status IN (
            'Pending',
            'Partial',
            'Under Inspection'
          )
        ) AS awaitingGRNs,

        (
          SELECT COUNT(*)
          FROM supplier_invoices
          WHERE invoice_status = 'Pending Verification'
        ) AS pendingInvoices,

        (
          SELECT COUNT(*)
          FROM supplier_invoices
          WHERE invoice_status = 'Verified'
            AND balance_due > 0
        ) AS pendingPayments
    `);

    const row = rows[0];

    const stats = {
      suppliers: Number(row.activeSuppliers || 0),
      purchaseRequests: Number(row.pendingRequests || 0),
      rfqs: Number(row.openRFQs || 0),
      quotations: Number(row.receivedQuotations || 0),
      purchaseOrders: Number(row.totalPurchaseOrders || 0),
      orderTracking: Number(row.shipmentsInTransit || 0),
      goodsReceipt: Number(row.awaitingGRNs || 0),
      supplierInvoices: Number(row.pendingInvoices || 0),
      payments: Number(row.pendingPayments || 0),
    };

    return res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error("Staff Overview Stats Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load procurement overview statistics.",
      error: error.message,
    });
  }
};
