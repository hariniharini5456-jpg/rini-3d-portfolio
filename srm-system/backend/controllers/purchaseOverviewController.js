const db = require("../config/db");

// Helper: validate and build date filter
const getDateFilter = (period, startDate, endDate) => {
  const today = new Date();
  const dateString = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  let start = null;
  let end = null;

  if (period === "today") {
    start = end = dateString(today);
  } else if (period === "yesterday") {
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    start = end = dateString(yesterday);
  } else if (period === "week") {
    const first = new Date(today);
    first.setDate(today.getDate() - 6);
    start = dateString(first);
    end = dateString(today);
  } else if (period === "month") {
    start = dateString(new Date(today.getFullYear(), today.getMonth(), 1));
    end = dateString(today);
  } else if (period === "year") {
    start = dateString(new Date(today.getFullYear(), 0, 1));
    end = dateString(today);
  } else if (period === "custom") {
    start = startDate;
    end = endDate;
  }

  return { start, end };
};

const validDate = (value) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

// GET /api/purchase-overview
// Dashboard cards, requisition counts and purchase totals
exports.getDashboardOverview = async (req, res) => {
  try {
    const period = req.query.period || "all";
    const { startDate, endDate } = req.query;

    const allowedPeriods = [
      "all",
      "today",
      "yesterday",
      "week",
      "month",
      "year",
      "custom",
    ];

    if (!allowedPeriods.includes(period)) {
      return res.status(400).json({
        success: false,
        message: "Invalid date filter.",
      });
    }

    const range = getDateFilter(period, startDate, endDate);

    if (
      period === "custom" &&
      (!validDate(range.start) ||
        !validDate(range.end) ||
        range.start > range.end)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid startDate and endDate.",
      });
    }

    let dateCondition = "";
    const params = [];

    if (range.start && range.end) {
      dateCondition = "WHERE request_date BETWEEN ? AND ?";
      params.push(range.start, range.end);
    }

    const [summaryRows] = await db.query(
      `
      SELECT
        COUNT(*) AS total_requisitions,
        SUM(approval_status = 'Pending') AS pending,
        SUM(approval_status = 'Approved') AS approved,
        SUM(approval_status = 'Rejected') AS rejected,
        COALESCE(SUM(
          (SELECT COALESCE(SUM(i.estimated_total), 0)
           FROM purchase_requisition_items i
           WHERE i.requisition_id = pr.id)
        ), 0) AS estimated_purchase_value
      FROM purchase_requisitions pr
      ${dateCondition}
      `,
      params,
    );

    const [orderRows] = await db.query(
      `
      SELECT
        COUNT(*) AS total_purchase_orders,
        COALESCE(SUM(grand_total), 0) AS total_order_value,
     COALESCE(SUM(order_status = 'Completed'), 0) AS completed_orders,
COALESCE(SUM(order_status = 'Issued'), 0) AS issued_orders
      FROM purchase_orders
      ${range.start && range.end ? "WHERE order_date BETWEEN ? AND ?" : ""}
      `,
      range.start && range.end ? [range.start, range.end] : [],
    );

    const [departmentRows] = await db.query(
      `
      SELECT
        department,
        COUNT(*) AS requisition_count,
        COALESCE(SUM(
          (SELECT COALESCE(SUM(i.estimated_total), 0)
           FROM purchase_requisition_items i
           WHERE i.requisition_id = pr.id)
        ), 0) AS estimated_value
      FROM purchase_requisitions pr
      ${dateCondition}
      GROUP BY department
      ORDER BY requisition_count DESC
      `,
      params,
    );

    res.json({
      success: true,
      period,
      dateRange: range,
      summary: summaryRows[0],
      purchaseOrders: orderRows[0],
      departments: departmentRows,
    });
  } catch (error) {
    console.error("Dashboard overview error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load purchase overview.",
      error: error.message,
    });
  }
};

// GET /api/purchase-overview/requisitions
// All requisitions with their product details
exports.getOverviewRequisitions = async (req, res) => {
  try {
    const status = req.query.status || "All";
    const period = req.query.period || "all";
    const { startDate, endDate, search } = req.query;

    const allowedStatuses = ["All", "Pending", "Approved", "Rejected"];
    const allowedPeriods = [
      "all",
      "today",
      "yesterday",
      "week",
      "month",
      "year",
      "custom",
    ];

    if (!allowedStatuses.includes(status) || !allowedPeriods.includes(period)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status or date filter.",
      });
    }

    const range = getDateFilter(period, startDate, endDate);

    if (
      period === "custom" &&
      (!validDate(range.start) ||
        !validDate(range.end) ||
        range.start > range.end)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid startDate and endDate.",
      });
    }

    let where = [];
    let params = [];

    if (status !== "All") {
      where.push("pr.approval_status = ?");
      params.push(status);
    }

    if (range.start && range.end) {
      where.push("pr.request_date BETWEEN ? AND ?");
      params.push(range.start, range.end);
    }

    if (search && search.trim()) {
      where.push(
        `(pr.pr_number LIKE ? OR pr.requested_by LIKE ? OR
          pr.employee_id LIKE ? OR pr.department LIKE ?)`,
      );
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term);
    }

    const whereSQL = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const [requisitions] = await db.query(
      `
      SELECT
        pr.*,
        COALESCE(items.item_count, 0) AS item_count,
        COALESCE(items.estimated_total, 0) AS estimated_total,
        po.id AS purchase_order_id,
        po.po_number,
        po.supplier_id,
        po.order_date,
        po.expected_delivery_date,
        po.completed_date,
        po.order_status,
        s.supplier_code,
        s.supplier_name,
        s.company_name
      FROM purchase_requisitions pr
      LEFT JOIN (
        SELECT
          requisition_id,
          COUNT(*) AS item_count,
          SUM(estimated_total) AS estimated_total
        FROM purchase_requisition_items
        GROUP BY requisition_id
      ) items ON items.requisition_id = pr.id
      LEFT JOIN purchase_orders po ON po.requisition_id = pr.id
      LEFT JOIN suppliers s ON s.id = po.supplier_id
      ${whereSQL}
      ORDER BY pr.created_at DESC
      `,
      params,
    );

    const ids = requisitions.map((item) => item.id);
    let itemMap = {};

    if (ids.length) {
      const placeholders = ids.map(() => "?").join(",");
      const [items] = await db.query(
        `
        SELECT *
        FROM purchase_requisition_items
        WHERE requisition_id IN (${placeholders})
        ORDER BY id ASC
        `,
        ids,
      );

      itemMap = items.reduce((acc, item) => {
        if (!acc[item.requisition_id]) acc[item.requisition_id] = [];
        acc[item.requisition_id].push(item);
        return acc;
      }, {});
    }

    const result = requisitions.map((row) => ({
      ...row,
      items: itemMap[row.id] || [],
    }));

    res.json({
      success: true,
      count: result.length,
      requisitions: result,
    });
  } catch (error) {
    console.error("Get requisitions error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch requisitions.",
      error: error.message,
    });
  }
};

// GET /api/purchase-overview/history
// Purchase order history with supplier details
exports.getPurchaseHistory = async (req, res) => {
  try {
    const period = req.query.period || "all";
    const { startDate, endDate, search } = req.query;

    const allowedPeriods = [
      "all",
      "today",
      "yesterday",
      "week",
      "month",
      "year",
      "custom",
    ];

    if (!allowedPeriods.includes(period)) {
      return res.status(400).json({
        success: false,
        message: "Invalid date filter.",
      });
    }

    const range = getDateFilter(period, startDate, endDate);

    if (
      period === "custom" &&
      (!validDate(range.start) ||
        !validDate(range.end) ||
        range.start > range.end)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid startDate and endDate.",
      });
    }

    let where = [];
    let params = [];

    if (range.start && range.end) {
      where.push("po.order_date BETWEEN ? AND ?");
      params.push(range.start, range.end);
    }

    if (search && search.trim()) {
      where.push(
        `(po.po_number LIKE ? OR pr.pr_number LIKE ? OR
          s.supplier_code LIKE ? OR s.supplier_name LIKE ?)`,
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
        s.contact_person,
        s.email,
        s.phone,
        s.gst_number,
        s.address,
        s.city,
        s.state
      FROM purchase_orders po
      INNER JOIN purchase_requisitions pr ON pr.id = po.requisition_id
      INNER JOIN suppliers s ON s.id = po.supplier_id
      ${whereSQL}
      ORDER BY po.order_date DESC, po.id DESC
      `,
      params,
    );

    res.json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("Purchase history error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch purchase history.",
      error: error.message,
    });
  }
};

// GET /api/purchase-overview/suppliers/:id
// Fetch one supplier and their purchase history
exports.getSupplierDetails = async (req, res) => {
  try {
    const supplierId = Number(req.params.id);

    if (!Number.isInteger(supplierId) || supplierId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid supplier ID.",
      });
    }

    const [suppliers] = await db.query(
      "SELECT * FROM suppliers WHERE id = ? LIMIT 1",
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
        po.id,
        po.po_number,
        po.order_date,
        po.expected_delivery_date,
        po.completed_date,
        po.order_status,
        po.grand_total,
        pr.pr_number,
        pr.department
      FROM purchase_orders po
      INNER JOIN purchase_requisitions pr ON pr.id = po.requisition_id
      WHERE po.supplier_id = ?
      ORDER BY po.order_date DESC
      `,
      [supplierId],
    );

    res.json({
      success: true,
      supplier: suppliers[0],
      orders,
    });
  } catch (error) {
    console.error("Supplier details error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch supplier details.",
      error: error.message,
    });
  }
};
