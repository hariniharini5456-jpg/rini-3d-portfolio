import React, { useCallback, useEffect, useMemo, useState } from "react";

import {
  Search,
  RefreshCw,
  Download,
  Eye,
  ShoppingBag,
  Wallet,
  Clock,
  CheckCircle2,
  Truck,
  Building2,
  FileText,
  CreditCard,
  Package,
  X,
  CalendarDays,
  UserRound,
  MapPin,
  Hash,
  AlertCircle,
} from "lucide-react";

import "./OrderManagement.css";

const API_URL = import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com";

const getToken = () =>
  sessionStorage.getItem("procureflow_token") ||
  localStorage.getItem("procureflow_token") ||
  localStorage.getItem("token") ||
  "";

const apiGet = async (endpoint) => {
  const token = getToken();

  const response = await fetch(`${API_URL}${endpoint}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.message || `Request failed: ${response.status}`);
  }

  return result;
};

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const dateFormat = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getStatus = (order) => order.order_status || order.status || "Unknown";

const getOrderNumber = (order) =>
  order.po_number || order.order_number || `PO-${order.id}`;

const getSupplierName = (order) =>
  order.supplier_name || order.company_name || "Supplier not assigned";

const getOrderAmount = (order) =>
  Number(order.grand_total ?? order.total_amount ?? order.order_value ?? 0);

const statusClass = (status) =>
  String(status || "unknown")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

const StatusBadge = ({ status }) => (
  <span className={`om-status om-status-${statusClass(status)}`}>
    <span />
    {status || "Unknown"}
  </span>
);

const EmptyState = ({ message }) => (
  <div className="om-empty">
    <Package size={30} />
    <strong>No records found</strong>
    <span>{message}</span>
  </div>
);

const SectionTitle = ({ icon: Icon, children }) => (
  <div className="om-section-title">
    <Icon size={18} />
    <h3>{children}</h3>
  </div>
);

const DetailTable = ({ headers, children }) => (
  <div className="om-table-wrapper">
    <table className="om-table om-detail-table">
      <thead>
        <tr>
          {headers.map((header) => (
            <th key={header}>{header}</th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);

const getArray = (result, ...keys) => {
  for (const key of keys) {
    if (Array.isArray(result?.[key])) return result[key];
  }

  return [];
};

const getPOId = (record) =>
  record?.poId ??
  record?.purchase_order_id ??
  record?.po_id ??
  record?.purchaseOrderId;

const getPONumber = (record) =>
  record?.poNo ??
  record?.po_number ??
  record?.po_number_reference ??
  record?.purchase_order_number;

const isSamePO = (record, order) => {
  const recordId = getPOId(record);
  const recordNumber = getPONumber(record);

  const selectedId = order?.id;
  const selectedNumber = getOrderNumber(order);

  return (
    (recordId != null && String(recordId) === String(selectedId)) ||
    (recordNumber &&
      String(recordNumber).trim().toLowerCase() ===
        String(selectedNumber).trim().toLowerCase())
  );
};

const getItemName = (item) =>
  item.item_name ||
  item.product_name ||
  item.name ||
  item.item_code ||
  "Product";

const getItemQuantity = (item) =>
  Number(item.quantity ?? item.ordered_quantity ?? item.ordered ?? 0);

const getItemRate = (item) =>
  Number(item.unit_price ?? item.price ?? item.rate ?? 0);

const getItemAmount = (item) =>
  Number(
    item.total_amount ??
      item.line_total ??
      item.amount ??
      getItemQuantity(item) * getItemRate(item),
  );

export default function OrderManagement() {
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [overview, setOverview] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("All");

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");

  // Selected order detail data
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const [orderDetails, setOrderDetails] = useState(null);
  const [grnRecords, setGrnRecords] = useState([]);
  const [invoiceRecords, setInvoiceRecords] = useState([]);
  const [paymentRecords, setPaymentRecords] = useState([]);

  // =====================================================
  // LOAD MAIN PAGE DATA
  // =====================================================

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [orderResult, supplierResult, overviewResult] = await Promise.all([
        apiGet("/api/purchase-orders"),
        apiGet("/api/suppliers"),
        apiGet("/api/purchase-overview?period=all"),
      ]);

      setOrders(getArray(orderResult, "orders"));

      setSuppliers(getArray(supplierResult, "suppliers"));

      setOverview(overviewResult);
    } catch (err) {
      setError(err.message || "Unable to load order information.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // =====================================================
  // LOAD SELECTED ORDER DETAILS
  // =====================================================

  const loadOrderDetails = useCallback(async (order) => {
    if (!order?.id) return;

    setDetailLoading(true);
    setDetailError("");

    setOrderDetails(null);
    setGrnRecords([]);
    setInvoiceRecords([]);
    setPaymentRecords([]);

    try {
      const [poResult, grnResult, invoiceResult, paymentResult] =
        await Promise.all([
          apiGet(`/api/purchase-orders/${order.id}`),
          apiGet("/api/grn"),
          apiGet("/api/supplier-invoices"),
          apiGet("/api/supplier-payments"),
        ]);

      // Purchase order details
      setOrderDetails({
        ...(poResult.order || order),
        items: Array.isArray(poResult.items)
          ? poResult.items
          : poResult.order?.items || [],
      });

      // Filter GRNs belonging to selected PO
      const allGRNs = getArray(grnResult, "records", "data");

      const matchingGRNs = allGRNs.filter((grn) => isSamePO(grn, order));

      setGrnRecords(matchingGRNs);

      // Filter supplier invoices belonging to selected PO
      const allInvoices = getArray(invoiceResult, "data", "invoices");

      const matchingInvoices = allInvoices.filter((invoice) =>
        isSamePO(invoice, order),
      );

      setInvoiceRecords(matchingInvoices);

      // Payment records are linked through invoice allocations.
      // Only payments allocated to this PO's invoices are displayed.
      const invoiceIds = new Set(
        matchingInvoices.map((invoice) => String(invoice.id)),
      );

      const allPayments = getArray(paymentResult, "data", "payments");

      const matchingPayments = allPayments
        .map((payment) => {
          const allocations = Array.isArray(payment.invoiceAllocations)
            ? payment.invoiceAllocations
            : [];

          const relatedAllocations = allocations.filter((allocation) =>
            invoiceIds.has(String(allocation.invoiceId)),
          );

          if (!relatedAllocations.length) return null;

          const relatedAmount = relatedAllocations.reduce(
            (sum, allocation) => sum + Number(allocation.amount || 0),
            0,
          );

          return {
            ...payment,
            relatedAllocations,
            relatedAmount,
          };
        })
        .filter(Boolean);

      setPaymentRecords(matchingPayments);
    } catch (err) {
      setDetailError(
        err.message || "Unable to load selected purchase order details.",
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openDetails = (order) => {
    setSelectedOrder(order);
    setActiveTab("overview");
    loadOrderDetails(order);
  };

  const closeDetails = () => {
    setSelectedOrder(null);
    setOrderDetails(null);
    setGrnRecords([]);
    setInvoiceRecords([]);
    setPaymentRecords([]);
    setDetailError("");
  };

  const refreshDetails = () => {
    if (selectedOrder) loadOrderDetails(selectedOrder);
  };

  // =====================================================
  // FILTER PURCHASE ORDERS
  // =====================================================

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();

    return orders.filter((order) => {
      const status = getStatus(order);
      const orderDate = order.order_date ? new Date(order.order_date) : null;

      const matchesSearch =
        !term ||
        [
          getOrderNumber(order),
          getSupplierName(order),
          order.supplier_code,
          order.department,
          order.department_name,
          order.requested_by,
          order.staff_name,
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(term));

      const matchesStatus = statusFilter === "All" || status === statusFilter;

      let matchesDate = true;

      if (
        dateFilter !== "All" &&
        orderDate &&
        !Number.isNaN(orderDate.getTime())
      ) {
        const now = new Date();
        const start = new Date(now);
        start.setHours(0, 0, 0, 0);

        if (dateFilter === "Today") {
          matchesDate = orderDate >= start;
        } else if (dateFilter === "This Month") {
          matchesDate =
            orderDate.getMonth() === now.getMonth() &&
            orderDate.getFullYear() === now.getFullYear();
        } else if (dateFilter === "This Year") {
          matchesDate = orderDate.getFullYear() === now.getFullYear();
        }
      }

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [orders, search, statusFilter, dateFilter]);

  // =====================================================
  // SUMMARY CARDS
  // =====================================================

  const stats = useMemo(() => {
    const totalValue = orders.reduce(
      (sum, order) => sum + getOrderAmount(order),
      0,
    );

    const completed = orders.filter(
      (order) => getStatus(order).toLowerCase() === "completed",
    ).length;

    const cancelled = orders.filter(
      (order) => getStatus(order).toLowerCase() === "cancelled",
    ).length;

    const open = orders.length - completed - cancelled;

    return {
      total: orders.length,
      value: totalValue,
      completed,
      open,
      suppliers: suppliers.length,
    };
  }, [orders, suppliers]);

  // =====================================================
  // SUPPLIER DETAILS
  // =====================================================

  const currentOrder = orderDetails || selectedOrder;

  const detailSupplier = useMemo(() => {
    if (!currentOrder) return null;

    const supplierId =
      currentOrder.supplier_id ||
      currentOrder.vendor_id ||
      currentOrder.supplierId;

    return (
      suppliers.find(
        (supplier) => String(supplier.id) === String(supplierId),
      ) || null
    );
  }, [currentOrder, suppliers]);

  const orderItems = Array.isArray(orderDetails?.items)
    ? orderDetails.items
    : [];

  // =====================================================
  // DELIVERY CALCULATIONS
  // =====================================================

  const deliverySummary = useMemo(() => {
    const received = grnRecords.reduce(
      (sum, grn) =>
        sum +
        (grn.items || []).reduce(
          (itemSum, item) => itemSum + Number(item.received || 0),
          0,
        ),
      0,
    );

    const accepted = grnRecords.reduce(
      (sum, grn) =>
        sum +
        (grn.items || []).reduce(
          (itemSum, item) => itemSum + Number(item.accepted || 0),
          0,
        ),
      0,
    );

    const damaged = grnRecords.reduce(
      (sum, grn) =>
        sum +
        (grn.items || []).reduce(
          (itemSum, item) => itemSum + Number(item.damaged || 0),
          0,
        ),
      0,
    );

    const rejected = grnRecords.reduce(
      (sum, grn) =>
        sum +
        (grn.items || []).reduce(
          (itemSum, item) => itemSum + Number(item.rejected || 0),
          0,
        ),
      0,
    );

    const ordered = orderItems.reduce(
      (sum, item) => sum + getItemQuantity(item),
      0,
    );

    return {
      ordered,
      received,
      accepted,
      damaged,
      rejected,
      pending: Math.max(0, ordered - received),
    };
  }, [grnRecords, orderItems]);

  // =====================================================
  // INVOICE CALCULATIONS
  // =====================================================

  const invoiceSummary = useMemo(() => {
    return invoiceRecords.reduce(
      (summary, invoice) => {
        summary.total += Number(invoice.grandTotal || 0);
        summary.paid += Number(invoice.amountPaid || 0);
        summary.balance += Number(invoice.balanceDue || 0);
        return summary;
      },
      { total: 0, paid: 0, balance: 0 },
    );
  }, [invoiceRecords]);

  // =====================================================
  // PAYMENT CALCULATIONS
  // =====================================================

  const paymentSummary = useMemo(() => {
    return paymentRecords.reduce(
      (summary, payment) => {
        summary.total += Number(payment.relatedAmount || 0);
        summary.count += 1;
        return summary;
      },
      { total: 0, count: 0 },
    );
  }, [paymentRecords]);

  // =====================================================
  // CSV EXPORT
  // =====================================================

  const exportCSV = () => {
    const headers = [
      "PO Number",
      "Supplier",
      "Department",
      "Order Date",
      "Order Status",
      "Grand Total",
    ];

    const rows = filteredOrders.map((order) => [
      getOrderNumber(order),
      getSupplierName(order),
      order.department_name || order.department || "",
      order.order_date || "",
      getStatus(order),
      getOrderAmount(order),
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(","),
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "procureflow-order-management.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  // =====================================================
  // TABS
  // =====================================================

  const tabs = [
    { id: "overview", label: "Overview", icon: FileText },
    { id: "purchase", label: "Purchase Items", icon: ShoppingBag },
    { id: "supplier", label: "Supplier", icon: Building2 },
    { id: "delivery", label: "Delivery / GRN", icon: Truck },
    { id: "invoice", label: "Invoice", icon: FileText },
    { id: "payment", label: "Payments", icon: CreditCard },
  ];

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <div className="order-management-page">
      {/* PAGE HEADER */}
      <div className="om-page-header">
        <div>
          <div className="om-eyebrow">PROCUREMENT CONTROL CENTER</div>

          <h1>Order Management</h1>

          <p>
            Monitor purchases, suppliers, deliveries, invoices and payment
            information in one place.
          </p>
        </div>

        <div className="om-header-actions">
          <button className="om-btn om-btn-secondary" onClick={loadData}>
            <RefreshCw size={16} />
            Refresh
          </button>

          <button className="om-btn om-btn-primary" onClick={exportCSV}>
            <Download size={16} />
            Export CSV
          </button>
        </div>
      </div>

      {/* MAIN ERROR */}
      {error && (
        <div className="om-error">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button onClick={loadData}>Retry</button>
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="om-summary-grid">
        <div className="om-summary-card">
          <div className="om-summary-icon blue">
            <ShoppingBag size={21} />
          </div>

          <div>
            <span>Total Purchase Orders</span>
            <strong>{loading ? "—" : stats.total}</strong>
            <small>Orders recorded in the system</small>
          </div>
        </div>

        <div className="om-summary-card">
          <div className="om-summary-icon purple">
            <Wallet size={21} />
          </div>

          <div>
            <span>Total Purchase Value</span>
            <strong>{loading ? "—" : money(stats.value)}</strong>
            <small>Based on purchase order totals</small>
          </div>
        </div>

        <div className="om-summary-card">
          <div className="om-summary-icon orange">
            <Clock size={21} />
          </div>

          <div>
            <span>Open Orders</span>
            <strong>{loading ? "—" : stats.open}</strong>
            <small>Not completed or cancelled</small>
          </div>
        </div>

        <div className="om-summary-card">
          <div className="om-summary-icon green">
            <CheckCircle2 size={21} />
          </div>

          <div>
            <span>Completed Orders</span>
            <strong>{loading ? "—" : stats.completed}</strong>
            <small>Successfully completed</small>
          </div>
        </div>
      </div>

      {/* ADDITIONAL INFORMATION */}
      <div className="om-overview-strip">
        <div>
          <Building2 size={19} />
          <span>Registered Suppliers</span>
          <strong>{loading ? "—" : stats.suppliers}</strong>
        </div>

        <div>
          <FileText size={19} />
          <span>Requisitions</span>
          <strong>{overview?.summary?.total_requisitions ?? "—"}</strong>
        </div>

        <div>
          <Clock size={19} />
          <span>Pending Requisitions</span>
          <strong>{overview?.summary?.pending ?? "—"}</strong>
        </div>

        <div>
          <CheckCircle2 size={19} />
          <span>Approved Requisitions</span>
          <strong>{overview?.summary?.approved ?? "—"}</strong>
        </div>
      </div>

      {/* PURCHASE ORDER TABLE */}
      <section className="om-table-section">
        <div className="om-table-heading">
          <div>
            <h2>All Purchase Orders</h2>
            <p>Search and review complete order records.</p>
          </div>

          <span className="om-record-count">
            {filteredOrders.length} Records
          </span>
        </div>

        <div className="om-toolbar">
          <div className="om-search">
            <Search size={17} />

            <input
              type="text"
              placeholder="Search PO, supplier, department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            {search && (
              <button onClick={() => setSearch("")} aria-label="Clear search">
                <X size={15} />
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Issued">Issued</option>
            <option value="Partially Received">Partially Received</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}>
            <option value="All">All Dates</option>
            <option value="Today">Today</option>
            <option value="This Month">This Month</option>
            <option value="This Year">This Year</option>
          </select>
        </div>

        <div className="om-table-wrapper">
          <table className="om-table">
            <thead>
              <tr>
                <th>Order Details</th>
                <th>Supplier</th>
                <th>Department</th>
                <th>Order Date</th>
                <th>Purchase Value</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="om-table-message">
                    Loading order information...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan="7">
                    <EmptyState message="Try changing your search or filters." />
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <div className="om-order-cell">
                        <div className="om-order-avatar">
                          <ShoppingBag size={17} />
                        </div>

                        <div>
                          <strong>{getOrderNumber(order)}</strong>
                          <small>Order ID: {order.id}</small>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="om-supplier-cell">
                        <strong>{getSupplierName(order)}</strong>
                        <small>{order.supplier_code || "Supplier"}</small>
                      </div>
                    </td>

                    <td>{order.department_name || order.department || "—"}</td>

                    <td>{dateFormat(order.order_date)}</td>

                    <td className="om-amount">
                      {money(getOrderAmount(order))}
                    </td>

                    <td>
                      <StatusBadge status={getStatus(order)} />
                    </td>

                    <td>
                      <button
                        className="om-view-btn"
                        onClick={() => openDetails(order)}>
                        <Eye size={15} />
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ORDER DETAIL MODAL */}
      {selectedOrder && (
        <div className="om-modal-backdrop" onClick={closeDetails}>
          <div className="om-detail-modal" onClick={(e) => e.stopPropagation()}>
            {/* MODAL HEADER */}
            <div className="om-modal-header">
              <div>
                <span className="om-eyebrow">ORDER TRANSACTION RECORD</span>

                <h2>{getOrderNumber(selectedOrder)}</h2>

                <p>Order created on {dateFormat(selectedOrder.order_date)}</p>
              </div>

              <div className="om-modal-header-right">
                <StatusBadge status={getStatus(selectedOrder)} />

                <button className="om-close-btn" onClick={closeDetails}>
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* DETAIL TABS */}
            <div className="om-detail-tabs">
              {tabs.map((tab) => {
                const Icon = tab.icon;

                return (
                  <button
                    key={tab.id}
                    className={activeTab === tab.id ? "active" : ""}
                    onClick={() => setActiveTab(tab.id)}>
                    <Icon size={16} />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* MODAL BODY */}
            <div className="om-modal-body">
              {detailLoading && (
                <div className="om-table-message">Loading order details...</div>
              )}

              {detailError && !detailLoading && (
                <div className="om-error">
                  <AlertCircle size={18} />
                  <span>{detailError}</span>
                  <button onClick={refreshDetails}>Retry</button>
                </div>
              )}

              {!detailLoading && (
                <>
                  {/* =====================================
                      OVERVIEW TAB
                  ===================================== */}
                  {activeTab === "overview" && (
                    <>
                      <div className="om-detail-summary">
                        <div>
                          <span>Purchase Order Value</span>
                          <strong>{money(getOrderAmount(currentOrder))}</strong>
                        </div>

                        <div>
                          <span>Order Status</span>
                          <strong>{getStatus(currentOrder)}</strong>
                        </div>

                        <div>
                          <span>Supplier</span>
                          <strong>{getSupplierName(currentOrder)}</strong>
                        </div>
                      </div>

                      <div className="om-detail-grid">
                        <DetailField
                          icon={Hash}
                          label="Purchase Order Number"
                          value={getOrderNumber(currentOrder)}
                        />

                        <DetailField
                          icon={CalendarDays}
                          label="Order Date"
                          value={dateFormat(currentOrder.order_date)}
                        />

                        <DetailField
                          icon={CalendarDays}
                          label="Expected Delivery Date"
                          value={dateFormat(
                            currentOrder.expected_delivery_date,
                          )}
                        />

                        <DetailField
                          icon={UserRound}
                          label="Requested By"
                          value={
                            currentOrder.requested_by ||
                            currentOrder.staff_name ||
                            currentOrder.created_by
                          }
                        />

                        <DetailField
                          icon={Building2}
                          label="Department"
                          value={
                            currentOrder.department_name ||
                            currentOrder.department
                          }
                        />

                        <DetailField
                          icon={Hash}
                          label="Purchase Request Reference"
                          value={
                            currentOrder.pr_number ||
                            currentOrder.requisition_number ||
                            currentOrder.requisition_id
                          }
                        />

                        <DetailField
                          icon={Wallet}
                          label="Subtotal"
                          value={money(currentOrder.subtotal)}
                        />

                        <DetailField
                          icon={Wallet}
                          label="Tax Amount"
                          value={money(currentOrder.tax_amount)}
                        />

                        <DetailField
                          icon={Wallet}
                          label="Grand Total"
                          value={money(getOrderAmount(currentOrder))}
                        />

                        <DetailField
                          icon={Package}
                          label="Purchase Items"
                          value={orderItems.length}
                        />

                        <DetailField
                          icon={Truck}
                          label="GRN Records"
                          value={grnRecords.length}
                        />

                        <DetailField
                          icon={FileText}
                          label="Supplier Invoices"
                          value={invoiceRecords.length}
                        />
                      </div>

                      <div className="om-detail-note">
                        <AlertCircle size={17} />
                        Delivery, invoice and payment figures below are
                        calculated from records linked to this purchase order.
                      </div>
                    </>
                  )}

                  {/* =====================================
                      PURCHASE ITEMS TAB
                  ===================================== */}
                  {activeTab === "purchase" && (
                    <>
                      <SectionTitle icon={ShoppingBag}>
                        Purchase Items
                      </SectionTitle>

                      {orderItems.length > 0 ? (
                        <DetailTable
                          headers={[
                            "Product",
                            "Quantity",
                            "Unit",
                            "Unit Price",
                            "Amount",
                          ]}>
                          {orderItems.map((item, index) => (
                            <tr key={item.id || index}>
                              <td>{getItemName(item)}</td>

                              <td>{getItemQuantity(item)}</td>

                              <td>{item.unit || "—"}</td>

                              <td>{money(getItemRate(item))}</td>

                              <td className="om-amount">
                                {money(getItemAmount(item))}
                              </td>
                            </tr>
                          ))}
                        </DetailTable>
                      ) : (
                        <EmptyState message="No purchase items are available for this order." />
                      )}

                      <div className="om-total-card">
                        <span>Purchase Order Grand Total</span>
                        <strong>{money(getOrderAmount(currentOrder))}</strong>
                      </div>
                    </>
                  )}

                  {/* =====================================
                      SUPPLIER TAB
                  ===================================== */}
                  {activeTab === "supplier" && (
                    <>
                      <SectionTitle icon={Building2}>
                        Supplier Information
                      </SectionTitle>

                      <div className="om-supplier-profile">
                        <div className="om-supplier-profile-icon">
                          <Building2 size={25} />
                        </div>

                        <div>
                          <h3>
                            {currentOrder.supplier_name ||
                              detailSupplier?.supplier_name ||
                              detailSupplier?.company_name ||
                              getSupplierName(currentOrder)}
                          </h3>

                          <span>
                            {currentOrder.supplier_code ||
                              detailSupplier?.supplier_code ||
                              "Supplier"}
                          </span>
                        </div>
                      </div>

                      <div className="om-detail-grid">
                        <DetailField
                          icon={UserRound}
                          label="Contact Person"
                          value={
                            currentOrder.contact_person ||
                            detailSupplier?.contact_person
                          }
                        />

                        <DetailField
                          icon={Hash}
                          label="Supplier Code"
                          value={
                            currentOrder.supplier_code ||
                            detailSupplier?.supplier_code
                          }
                        />

                        <DetailField
                          icon={FileText}
                          label="GST Number"
                          value={
                            currentOrder.gst_number ||
                            detailSupplier?.gst_number
                          }
                        />

                        <DetailField
                          icon={Building2}
                          label="Company"
                          value={
                            currentOrder.company_name ||
                            detailSupplier?.company_name
                          }
                        />

                        <DetailField
                          icon={CreditCard}
                          label="Email"
                          value={
                            currentOrder.supplier_email || detailSupplier?.email
                          }
                        />

                        <DetailField
                          icon={CreditCard}
                          label="Phone"
                          value={
                            currentOrder.supplier_phone || detailSupplier?.phone
                          }
                        />

                        <DetailField
                          icon={MapPin}
                          label="Address"
                          value={
                            currentOrder.supplier_address ||
                            detailSupplier?.address
                          }
                        />

                        <DetailField
                          icon={MapPin}
                          label="City / State"
                          value={[
                            currentOrder.supplier_city || detailSupplier?.city,
                            currentOrder.supplier_state ||
                              detailSupplier?.state,
                          ]
                            .filter(Boolean)
                            .join(", ")}
                        />

                        <DetailField
                          icon={CheckCircle2}
                          label="Supplier Status"
                          value={
                            currentOrder.supplier_status ||
                            detailSupplier?.status
                          }
                        />
                      </div>
                    </>
                  )}

                  {/* =====================================
                      DELIVERY / GRN TAB
                  ===================================== */}
                  {activeTab === "delivery" && (
                    <>
                      <SectionTitle icon={Truck}>
                        Delivery & GRN Information
                      </SectionTitle>

                      <div className="om-detail-summary">
                        <div>
                          <span>Total Ordered</span>
                          <strong>{deliverySummary.ordered}</strong>
                        </div>

                        <div>
                          <span>Total Received</span>
                          <strong>{deliverySummary.received}</strong>
                        </div>

                        <div>
                          <span>Pending Quantity</span>
                          <strong>{deliverySummary.pending}</strong>
                        </div>
                      </div>

                      <div className="om-detail-grid">
                        <DetailField
                          icon={CheckCircle2}
                          label="Accepted Quantity"
                          value={deliverySummary.accepted}
                        />

                        <DetailField
                          icon={AlertCircle}
                          label="Damaged Quantity"
                          value={deliverySummary.damaged}
                        />

                        <DetailField
                          icon={Package}
                          label="Rejected Quantity"
                          value={deliverySummary.rejected}
                        />

                        <DetailField
                          icon={Truck}
                          label="Total GRN Records"
                          value={grnRecords.length}
                        />
                      </div>

                      <div className="om-section-title">
                        <FileText size={18} />
                        <h3>Goods Received Notes</h3>
                      </div>

                      {grnRecords.length > 0 ? (
                        <DetailTable
                          headers={[
                            "GRN Number",
                            "Received Date",
                            "Invoice Number",
                            "Location",
                            "Items",
                            "Status",
                          ]}>
                          {grnRecords.map((grn) => (
                            <tr key={grn.id}>
                              <td>
                                <strong>
                                  {grn.grnNo || grn.grn_number || "—"}
                                </strong>
                              </td>

                              <td>{dateFormat(grn.date || grn.grn_date)}</td>

                              <td>
                                {grn.invoiceNo || grn.invoice_number || "—"}
                              </td>

                              <td>
                                {grn.location || grn.receipt_location || "—"}
                              </td>

                              <td>
                                {Array.isArray(grn.items)
                                  ? grn.items.length
                                  : 0}
                              </td>

                              <td>
                                <StatusBadge
                                  status={grn.status || grn.grn_status}
                                />
                              </td>
                            </tr>
                          ))}
                        </DetailTable>
                      ) : (
                        <EmptyState message="No GRN records are linked to this purchase order yet." />
                      )}
                    </>
                  )}

                  {/* =====================================
                      INVOICE TAB
                  ===================================== */}
                  {activeTab === "invoice" && (
                    <>
                      <SectionTitle icon={FileText}>
                        Supplier Invoice Information
                      </SectionTitle>

                      <div className="om-detail-summary">
                        <div>
                          <span>Invoice Total</span>
                          <strong>{money(invoiceSummary.total)}</strong>
                        </div>

                        <div>
                          <span>Amount Paid</span>
                          <strong>{money(invoiceSummary.paid)}</strong>
                        </div>

                        <div>
                          <span>Outstanding Balance</span>
                          <strong>{money(invoiceSummary.balance)}</strong>
                        </div>
                      </div>

                      {invoiceRecords.length > 0 ? (
                        <DetailTable
                          headers={[
                            "Invoice Number",
                            "Invoice Date",
                            "Due Date",
                            "Taxable Amount",
                            "Grand Total",
                            "Paid",
                            "Balance",
                            "Status",
                          ]}>
                          {invoiceRecords.map((invoice) => (
                            <tr key={invoice.id}>
                              <td>
                                <strong>{invoice.invoiceNo || "—"}</strong>
                              </td>

                              <td>{dateFormat(invoice.date)}</td>

                              <td>{dateFormat(invoice.dueDate)}</td>

                              <td>{money(invoice.taxableAmount)}</td>

                              <td className="om-amount">
                                {money(invoice.grandTotal)}
                              </td>

                              <td>{money(invoice.amountPaid)}</td>

                              <td>{money(invoice.balanceDue)}</td>

                              <td>
                                <StatusBadge
                                  status={
                                    invoice.paymentStatus ||
                                    invoice.invoiceStatus ||
                                    invoice.status
                                  }
                                />
                              </td>
                            </tr>
                          ))}
                        </DetailTable>
                      ) : (
                        <EmptyState message="No supplier invoices are linked to this purchase order yet." />
                      )}

                      {invoiceRecords.length > 0 && (
                        <div className="om-detail-grid om-financial-grid">
                          <DetailField
                            icon={FileText}
                            label="Invoice Count"
                            value={invoiceRecords.length}
                          />

                          <DetailField
                            icon={Wallet}
                            label="Total Invoice Value"
                            value={money(invoiceSummary.total)}
                          />

                          <DetailField
                            icon={CheckCircle2}
                            label="Total Paid"
                            value={money(invoiceSummary.paid)}
                          />

                          <DetailField
                            icon={Clock}
                            label="Balance Due"
                            value={money(invoiceSummary.balance)}
                          />
                        </div>
                      )}
                    </>
                  )}

                  {/* =====================================
                      PAYMENT TAB
                  ===================================== */}
                  {activeTab === "payment" && (
                    <>
                      <SectionTitle icon={CreditCard}>
                        Payment Information
                      </SectionTitle>

                      <div className="om-detail-summary">
                        <div>
                          <span>Payments Linked</span>
                          <strong>{paymentSummary.count}</strong>
                        </div>

                        <div>
                          <span>Allocated to This PO</span>
                          <strong>{money(paymentSummary.total)}</strong>
                        </div>

                        <div>
                          <span>Invoice Outstanding</span>
                          <strong>{money(invoiceSummary.balance)}</strong>
                        </div>
                      </div>

                      {paymentRecords.length > 0 ? (
                        <>
                          <DetailTable
                            headers={[
                              "Payment Number",
                              "Payment Date",
                              "Supplier",
                              "Method",
                              "Reference",
                              "Allocated Amount",
                            ]}>
                            {paymentRecords.map((payment) => (
                              <tr key={payment.id}>
                                <td>
                                  <strong>{payment.paymentNo || "—"}</strong>
                                </td>

                                <td>{dateFormat(payment.date)}</td>

                                <td>{payment.supplier || "—"}</td>

                                <td>{payment.method || "—"}</td>

                                <td>{payment.reference || "—"}</td>

                                <td className="om-amount">
                                  {money(payment.relatedAmount)}
                                </td>
                              </tr>
                            ))}
                          </DetailTable>

                          <div className="om-section-title">
                            <FileText size={18} />
                            <h3>Invoice Allocations</h3>
                          </div>

                          {paymentRecords.map((payment) =>
                            payment.relatedAllocations.map(
                              (allocation, index) => (
                                <div
                                  className="om-payment-allocation"
                                  key={`${payment.id}-${allocation.invoiceId}-${index}`}>
                                  <div>
                                    <strong>
                                      {allocation.invoiceNo ||
                                        `Invoice #${allocation.invoiceId}`}
                                    </strong>

                                    <small>Payment: {payment.paymentNo}</small>
                                  </div>

                                  <strong>{money(allocation.amount)}</strong>
                                </div>
                              ),
                            ),
                          )}
                        </>
                      ) : (
                        <EmptyState message="No payments have been allocated to invoices belonging to this purchase order." />
                      )}

                      <div className="om-detail-note">
                        <AlertCircle size={17} />
                        Payments are linked to purchase orders through supplier
                        invoice allocations. Unallocated supplier credits are
                        not counted as payments against this PO.
                      </div>
                    </>
                  )}
                </>
              )}
            </div>

            {/* MODAL FOOTER */}
            <div className="om-modal-footer">
              <span>ProcureFlow · Admin Transaction View</span>

              <div className="om-footer-actions">
                <button
                  className="om-btn om-btn-secondary"
                  onClick={refreshDetails}
                  disabled={detailLoading}>
                  <RefreshCw size={15} />
                  Refresh Details
                </button>

                <button
                  className="om-btn om-btn-secondary"
                  onClick={closeDetails}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// =====================================================
// DETAIL FIELD
// =====================================================

function DetailField({ icon: Icon, label, value }) {
  return (
    <div className="om-detail-field">
      <div className="om-detail-field-icon">
        <Icon size={16} />
      </div>

      <div>
        <span>{label}</span>
        <strong>{value || "—"}</strong>
      </div>
    </div>
  );
}


