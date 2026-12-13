import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  RefreshCw,
  Eye,
  X,
  FileText,
  Package,
  Truck,
  Building2,
  Mail,
  Phone,
  MapPin,
  Hash,
  CalendarDays,
  IndianRupee,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  ClipboardList,
  CreditCard,
  ChevronRight,
  Loader2,
} from "lucide-react";
import "./PurchaseOrders.css";

const API = (import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com").replace(
  /\/$/,
  "",
);

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const dateText = (value) => {
  if (!value) return "—";
  const date = new Date(String(value).slice(0, 10) + "T00:00:00");
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const today = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};

const statusClass = (status = "") => {
  const value = status.toLowerCase();

  if (value === "completed") return "po-status-completed";
  if (value === "issued") return "po-status-issued";
  if (value === "partially received") return "po-status-partial";
  if (value === "cancelled") return "po-status-cancelled";

  return "po-status-draft";
};

const getToken = () =>
  localStorage.getItem("procureflow_token") ||
  sessionStorage.getItem("procureflow_token");

async function apiRequest(path, options = {}) {
  const token = getToken();

  const response = await fetch(`${API}/api/purchase-orders${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.success === false) {
    throw new Error(
      data.message || data.error || `Request failed (${response.status})`,
    );
  }

  return data;
}

function PurchaseOrders() {
  const [orders, setOrders] = useState([]);
  const [approvals, setApprovals] = useState([]);

  const [loading, setLoading] = useState(true);
  const [approvalLoading, setApprovalLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [modal, setModal] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedApproval, setSelectedApproval] = useState(null);

  const [orderDetails, setOrderDetails] = useState(null);
  const [supplierProfile, setSupplierProfile] = useState(null);

  const [supplierLoading, setSupplierLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  const [deliveryDate, setDeliveryDate] = useState("");
  const [statusValue, setStatusValue] = useState("");

  const [pageError, setPageError] = useState("");

  const showNotice = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3500);
  };

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await apiRequest("");

      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadApprovals = useCallback(async () => {
    try {
      setApprovalLoading(true);

      const data = await apiRequest("/approved-rfqs");

      setApprovals(Array.isArray(data.approvals) ? data.approvals : []);
    } catch (err) {
      setPageError(err.message);
    } finally {
      setApprovalLoading(false);
    }
  }, []);

  const refreshAll = async () => {
    await Promise.all([loadOrders(), loadApprovals()]);
  };

  useEffect(() => {
    refreshAll();
  }, [loadOrders, loadApprovals]);

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesStatus =
        statusFilter === "All" || order.order_status === statusFilter;

      const matchesSearch = [
        order.po_number,
        order.rfq_number,
        order.pr_number,
        order.supplier_name,
        order.supplier_code,
        order.company_name,
        order.supplier_email,
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(term),
      );

      return matchesStatus && matchesSearch;
    });
  }, [orders, search, statusFilter]);

  const counts = useMemo(
    () => ({
      total: orders.length,
      draft: orders.filter((o) => o.order_status === "Draft").length,
      issued: orders.filter((o) => o.order_status === "Issued").length,
      partial: orders.filter((o) => o.order_status === "Partially Received")
        .length,
      completed: orders.filter((o) => o.order_status === "Completed").length,
    }),
    [orders],
  );

  const closeModal = () => {
    setModal("");
    setSelectedOrder(null);
    setSelectedApproval(null);
    setOrderDetails(null);
    setSupplierProfile(null);
    setDeliveryDate("");
    setStatusValue("");
    setPageError("");
  };

  // ------------------------------------------
  // OPEN APPROVED RFQ PREVIEW
  // ------------------------------------------

  const openApproval = (approval) => {
    setSelectedApproval(approval);
    setDeliveryDate("");
    setPageError("");
    setModal("generate");
  };

  // ------------------------------------------
  // GENERATE PURCHASE ORDER
  // ------------------------------------------

  const generatePO = async () => {
    if (!selectedApproval?.approval_id) return;

    try {
      setActionLoading(true);
      setPageError("");

      const payload = deliveryDate
        ? { expected_delivery_date: deliveryDate }
        : {};

      const data = await apiRequest(
        `/from-approved-rfq/${selectedApproval.approval_id}`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      );

      showNotice(
        `${data.purchaseOrder?.po_number || "Purchase Order"} generated successfully.`,
      );

      closeModal();

      await Promise.all([loadOrders(), loadApprovals()]);
    } catch (err) {
      setPageError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // ------------------------------------------
  // OPEN PURCHASE ORDER DETAILS
  // ------------------------------------------

  const openOrder = async (order) => {
    try {
      setSelectedOrder(order);
      setDetailLoading(true);
      setPageError("");
      setModal("details");

      const data = await apiRequest(`/${order.id}`);

      setOrderDetails({
        order: data.order,
        items: Array.isArray(data.items) ? data.items : [],
      });

      setStatusValue(data.order.order_status || "Draft");
    } catch (err) {
      setPageError(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  // ------------------------------------------
  // OPEN REAL SUPPLIER PROFILE
  // ------------------------------------------

  const openSupplier = async (supplierId) => {
    if (!supplierId) {
      setPageError("Supplier ID is not available.");
      return;
    }

    try {
      setSupplierLoading(true);
      setSupplierProfile(null);
      setPageError("");
      setModal("supplier");

      const data = await apiRequest(`/suppliers/${supplierId}`);

      setSupplierProfile({
        supplier: data.supplier,
        summary: data.summary,
        history: Array.isArray(data.purchaseHistory)
          ? data.purchaseHistory
          : [],
      });
    } catch (err) {
      setPageError(err.message);
    } finally {
      setSupplierLoading(false);
    }
  };

  // ------------------------------------------
  // UPDATE PURCHASE ORDER STATUS
  // ------------------------------------------

  const updateStatus = async () => {
    if (!orderDetails?.order?.id || !statusValue) return;

    try {
      setActionLoading(true);
      setPageError("");

      await apiRequest(`/${orderDetails.order.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          order_status: statusValue,
        }),
      });

      showNotice("Purchase order status updated.");

      await loadOrders();

      const refreshed = await apiRequest(`/${orderDetails.order.id}`);

      setOrderDetails({
        order: refreshed.order,
        items: refreshed.items || [],
      });
    } catch (err) {
      setPageError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="po-page">
      {/* HEADER */}

      <motion.div
        className="po-heading"
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}>
        <div>
          <span className="po-eyebrow">PROCUREMENT / ORDER MANAGEMENT</span>
          <h1>Purchase Orders</h1>
          <p>
            Generate purchase orders from approved RFQ recommendations and
            manage supplier orders.
          </p>
        </div>

        <button
          className="po-refresh-btn"
          onClick={refreshAll}
          disabled={loading || approvalLoading}>
          <RefreshCw size={16} />
          Refresh Records
        </button>
      </motion.div>

      {/* STATUS CARDS */}

      <div className="po-status-cards">
        {[
          { label: "Total Orders", value: counts.total, icon: ClipboardList },
          { label: "Draft", value: counts.draft, icon: FileText },
          { label: "Issued", value: counts.issued, icon: Truck },
          { label: "Partially Received", value: counts.partial, icon: Clock },
          { label: "Completed", value: counts.completed, icon: CheckCircle2 },
        ].map((card, index) => {
          const Icon = card.icon;

          return (
            <motion.div
              className="po-status-card"
              key={card.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.07 }}>
              <span className="po-status-icon">
                <Icon size={18} />
              </span>
              <strong className="po-count">{card.value}</strong>
              <span className="po-status-label">{card.label}</span>
            </motion.div>
          );
        })}
      </div>

      {approvals.length > 0 && (
        <section className="po-approved-panel">
          <div className="po-section-heading">
            <div>
              <span className="po-eyebrow">READY FOR ORDER</span>
              <h2>Approved RFQ Recommendations</h2>
              <p>
                Only approved recommendations without an existing PO are
                available here.
              </p>
            </div>

            <span className="po-record-count">
              {approvals.length} Available
            </span>
          </div>

          {approvalLoading ? (
            <div className="po-loading">
              <Loader2 className="po-spin" size={22} />
              Loading approved RFQs...
            </div>
          ) : approvals.length === 0 ? (
            <div className="po-empty">
              <CheckCircle2 size={30} />
              <h3>No approved RFQs available</h3>
              <p>
                Approved RFQ recommendations will appear here when they are
                ready for purchase order generation.
              </p>
            </div>
          ) : (
            <div className="po-approval-grid">
              {approvals.map((approval) => (
                <div className="po-approval-card" key={approval.approval_id}>
                  <div className="po-approval-top">
                    <span className="po-approved-label">
                      <CheckCircle2 size={14} />
                      Approved
                    </span>

                    <strong>{approval.rfq_number}</strong>
                  </div>

                  <div className="po-approval-supplier">
                    <Building2 size={19} />
                    <div>
                      <strong>
                        {approval.company_name || approval.supplier_name || "—"}
                      </strong>
                      <small>{approval.supplier_name}</small>
                    </div>
                  </div>

                  <div className="po-approval-info">
                    <div>
                      <small>Supplier ID</small>
                      <strong>{approval.supplier_id}</strong>
                    </div>
                    <div>
                      <small>Supplier Code</small>
                      <strong>{approval.supplier_code || "—"}</strong>
                    </div>
                    <div>
                      <small>Quotation</small>
                      <strong>{approval.quotation_number || "—"}</strong>
                    </div>
                    <div>
                      <small>Negotiated quotation total</small>
                      <strong className="po-highlight-money">
                        {money(approval.quotation_total)}
                      </strong>
                    </div>
                    <div>
                      <small>Delivery terms</small>
                      <strong>
                        {approval.delivery_days != null
                          ? `${approval.delivery_days} days`
                          : "Not specified"}
                      </strong>
                    </div>
                    <div>
                      <small>Payment terms</small>
                      <strong>{approval.payment_terms || "—"}</strong>
                    </div>
                  </div>

                  <button
                    className="po-generate-btn"
                    onClick={() => openApproval(approval)}>
                    <FileText size={16} />
                    Review & Generate PO
                    <ChevronRight size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
      {/* PO HISTORY */}

      <section className="po-table-panel">
        <div className="po-section-heading">
          <div>
            <h2>Purchase Order Directory</h2>
            <p>Purchase orders retrieved from your database.</p>
          </div>

          <span className="po-record-count">
            {filteredOrders.length} Records
          </span>
        </div>

        <div className="po-filter-bar">
          <div className="po-search">
            <Search size={17} />
            <input
              placeholder="Search PO, RFQ, supplier or PR..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button onClick={() => setSearch("")}>
                <X size={14} />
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
        </div>

        {error && (
          <div className="po-error">
            <AlertCircle size={17} />
            {error}
            <button onClick={loadOrders}>Retry</button>
          </div>
        )}

        <div className="po-table-scroll">
          <table className="po-table">
            <thead>
              <tr>
                <th>PO Number</th>
                <th>RFQ / PR</th>
                <th>Supplier</th>
                <th>Supplier ID</th>
                <th>Department</th>
                <th>Grand Total</th>
                <th>Order Date</th>
                <th>Delivery Date</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="10" className="po-table-message">
                    <Loader2 className="po-spin" size={20} />
                    Loading purchase orders...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan="10" className="po-table-message">
                    No purchase orders found.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong className="po-id">{order.po_number}</strong>
                    </td>

                    <td>
                      <strong>{order.rfq_number || "—"}</strong>
                      <small>{order.pr_number || "—"}</small>
                    </td>

                    <td>
                      <strong>
                        {order.company_name || order.supplier_name || "—"}
                      </strong>
                      <small>{order.supplier_name}</small>
                    </td>

                    <td>
                      <button
                        className="po-supplier-link"
                        onClick={() => openSupplier(order.supplier_id)}>
                        #{order.supplier_id}
                        <ExternalLink size={12} />
                      </button>
                    </td>

                    <td>{order.department || "—"}</td>

                    <td className="po-money">{money(order.grand_total)}</td>

                    <td>{dateText(order.order_date)}</td>

                    <td>{dateText(order.expected_delivery_date)}</td>

                    <td>
                      <span
                        className={`po-pill ${statusClass(order.order_status)}`}>
                        {order.order_status}
                      </span>
                    </td>

                    <td>
                      <button
                        className="po-view-btn"
                        onClick={() => openOrder(order)}
                        title="View purchase order">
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

        <div className="po-table-footer">
          Showing {filteredOrders.length} of {orders.length} purchase orders
        </div>
      </section>

      {/* MODALS */}

      <AnimatePresence>
        {modal && (
          <motion.div
            className="po-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
            <motion.div
              className="po-modal"
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.97 }}>
              <div className="po-modal-head">
                <div>
                  <span>PROCUREMENT / PURCHASE ORDERS</span>
                  <h2>
                    {modal === "generate"
                      ? "Review Approved RFQ"
                      : modal === "supplier"
                        ? "Supplier Profile"
                        : "Purchase Order Details"}
                  </h2>
                </div>

                <button onClick={closeModal}>
                  <X size={19} />
                </button>
              </div>

              {pageError && (
                <div className="po-error">
                  <AlertCircle size={16} />
                  {pageError}
                </div>
              )}

              {/* APPROVED RFQ PREVIEW */}

              {modal === "generate" && selectedApproval && (
                <div className="po-modal-content">
                  <div className="po-preview-banner">
                    <CheckCircle2 size={23} />
                    <div>
                      <strong>{selectedApproval.rfq_number}</strong>
                      <small>Approved RFQ recommendation</small>
                    </div>
                  </div>

                  <h3>Approved Supplier Details</h3>

                  <div className="po-detail-grid">
                    <div>
                      <small>Supplier ID</small>
                      <button
                        className="po-supplier-link"
                        onClick={() =>
                          openSupplier(selectedApproval.supplier_id)
                        }>
                        #{selectedApproval.supplier_id}
                        <ExternalLink size={12} />
                      </button>
                    </div>

                    <div>
                      <small>Supplier Code</small>
                      <strong>{selectedApproval.supplier_code || "—"}</strong>
                    </div>

                    <div>
                      <small>Supplier Name</small>
                      <strong>{selectedApproval.supplier_name || "—"}</strong>
                    </div>

                    <div>
                      <small>Company</small>
                      <strong>{selectedApproval.company_name || "—"}</strong>
                    </div>

                    <div>
                      <small>Contact Person</small>
                      <strong>{selectedApproval.contact_person || "—"}</strong>
                    </div>

                    <div>
                      <small>Email</small>
                      <strong>{selectedApproval.email || "—"}</strong>
                    </div>

                    <div>
                      <small>Phone</small>
                      <strong>{selectedApproval.phone || "—"}</strong>
                    </div>

                    <div>
                      <small>Location</small>
                      <strong>
                        {[selectedApproval.city, selectedApproval.state]
                          .filter(Boolean)
                          .join(", ") || "—"}
                      </strong>
                    </div>
                  </div>

                  <h3>Quotation & Delivery Terms</h3>

                  <div className="po-detail-grid">
                    <div>
                      <small>Quotation Number</small>
                      <strong>
                        {selectedApproval.quotation_number || "—"}
                      </strong>
                    </div>

                    <div>
                      <small>Quotation Total</small>
                      <strong>{money(selectedApproval.quotation_total)}</strong>
                    </div>

                    <div>
                      <small>Delivery Period</small>
                      <strong>
                        {selectedApproval.delivery_days != null
                          ? `${selectedApproval.delivery_days} days`
                          : "Not specified"}
                      </strong>
                    </div>

                    <div>
                      <small>Payment Terms</small>
                      <strong>{selectedApproval.payment_terms || "—"}</strong>
                    </div>
                  </div>

                  <h3>Approved Products</h3>

                  <div className="po-table-scroll">
                    <table className="po-table po-item-table">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>Specification</th>
                          <th>Quantity</th>
                          <th>Unit Price</th>
                          <th>Discount</th>
                        </tr>
                      </thead>

                      <tbody>
                        {(selectedApproval.items || []).map((item) => (
                          <tr key={item.rfq_item_id}>
                            <td>
                              <strong>{item.item_name || "—"}</strong>
                            </td>
                            <td>{item.specification || "—"}</td>
                            <td>
                              {item.quantity} {item.unit || ""}
                            </td>
                            <td>{money(item.unit_price)}</td>
                            <td>{money(item.discount_amount)}</td>
                          </tr>
                        ))}

                        {(!selectedApproval.items ||
                          selectedApproval.items.length === 0) && (
                          <tr>
                            <td colSpan="5">
                              No product details returned by the server.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <label className="po-delivery-input">
                    Expected Delivery Date
                    <span>
                      Leave blank to calculate automatically using the
                      supplier's delivery days.
                    </span>
                    <input
                      type="date"
                      min={today()}
                      value={deliveryDate}
                      onChange={(e) => setDeliveryDate(e.target.value)}
                    />
                  </label>

                  <div className="po-modal-actions">
                    <button onClick={closeModal}>Cancel</button>

                    <button
                      className="po-generate-btn"
                      onClick={generatePO}
                      disabled={
                        actionLoading || !selectedApproval.items?.length
                      }>
                      {actionLoading ? (
                        <Loader2 className="po-spin" size={16} />
                      ) : (
                        <FileText size={16} />
                      )}
                      Generate Purchase Order
                    </button>
                  </div>
                </div>
              )}

              {/* PO DETAILS */}

              {modal === "details" && (
                <div className="po-modal-content">
                  {detailLoading ? (
                    <div className="po-loading">
                      <Loader2 className="po-spin" />
                      Loading purchase order details...
                    </div>
                  ) : (
                    orderDetails && (
                      <>
                        <div className="po-preview-banner">
                          <FileText size={23} />
                          <div>
                            <strong>{orderDetails.order.po_number}</strong>
                            <small>
                              {orderDetails.order.rfq_number ||
                                "RFQ not linked"}
                            </small>
                          </div>
                          <span
                            className={`po-pill ${statusClass(orderDetails.order.order_status)}`}>
                            {orderDetails.order.order_status}
                          </span>
                        </div>

                        <h3>Supplier Information</h3>

                        <div className="po-detail-grid">
                          <div>
                            <small>Supplier ID</small>
                            <button
                              className="po-supplier-link"
                              onClick={() =>
                                openSupplier(orderDetails.order.supplier_id)
                              }>
                              #{orderDetails.order.supplier_id}
                              <ExternalLink size={12} />
                            </button>
                          </div>

                          <div>
                            <small>Supplier Code</small>
                            <strong>
                              {orderDetails.order.supplier_code || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>Supplier Name</small>
                            <strong>
                              {orderDetails.order.supplier_name || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>Company</small>
                            <strong>
                              {orderDetails.order.company_name || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>Contact</small>
                            <strong>
                              {orderDetails.order.contact_person || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>Supplier Email</small>
                            <strong>
                              {orderDetails.order.supplier_email || "—"}
                            </strong>
                          </div>
                        </div>

                        <h3>Order Information</h3>

                        <div className="po-detail-grid">
                          <div>
                            <small>PR Number</small>
                            <strong>
                              {orderDetails.order.pr_number || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>Department</small>
                            <strong>
                              {orderDetails.order.department || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>Order Date</small>
                            <strong>
                              {dateText(orderDetails.order.order_date)}
                            </strong>
                          </div>

                          <div>
                            <small>Expected Delivery</small>
                            <strong>
                              {dateText(
                                orderDetails.order.expected_delivery_date,
                              )}
                            </strong>
                          </div>

                          <div>
                            <small>Payment Terms</small>
                            <strong>
                              {orderDetails.order.payment_terms || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>Quotation</small>
                            <strong>
                              {orderDetails.order.quotation_number || "—"}
                            </strong>
                          </div>
                        </div>

                        <h3>Ordered Products</h3>

                        <div className="po-table-scroll">
                          <table className="po-table po-item-table">
                            <thead>
                              <tr>
                                <th>Product</th>
                                <th>Quantity</th>
                                <th>Unit</th>
                                <th>Unit Price</th>
                                <th>Total</th>
                              </tr>
                            </thead>

                            <tbody>
                              {orderDetails.items.map((item) => (
                                <tr key={item.id}>
                                  <td>{item.item_name}</td>
                                  <td>{item.quantity}</td>
                                  <td>{item.unit || "—"}</td>
                                  <td>{money(item.unit_price)}</td>
                                  <td>{money(item.total_price)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="po-total-panel">
                          <div>
                            <span>Subtotal</span>
                            <strong>
                              {money(orderDetails.order.subtotal)}
                            </strong>
                          </div>
                          <div>
                            <span>Tax Amount</span>
                            <strong>
                              {money(orderDetails.order.tax_amount)}
                            </strong>
                          </div>
                          <div className="po-grand-total">
                            <span>Grand Total</span>
                            <strong>
                              {money(orderDetails.order.grand_total)}
                            </strong>
                          </div>
                        </div>

                        <div className="po-status-update">
                          <label>Update Purchase Order Status</label>
                          <div className="po-status-control">
                            <select
                              value={statusValue}
                              onChange={(e) => setStatusValue(e.target.value)}>
                              <option value="Draft">Draft</option>
                              <option value="Issued">Issued</option>
                              <option value="Partially Received">
                                Partially Received
                              </option>
                              <option value="Completed">Completed</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>

                            <button
                              className="po-generate-btn"
                              onClick={updateStatus}
                              disabled={actionLoading}>
                              Save Status
                            </button>
                          </div>
                        </div>

                        <div className="po-modal-actions">
                          <button onClick={closeModal}>Close</button>
                        </div>
                      </>
                    )
                  )}
                </div>
              )}

              {/* SUPPLIER PROFILE */}

              {modal === "supplier" && (
                <div className="po-modal-content">
                  {supplierLoading ? (
                    <div className="po-loading">
                      <Loader2 className="po-spin" />
                      Loading supplier profile...
                    </div>
                  ) : (
                    supplierProfile && (
                      <>
                        <div className="po-supplier-banner">
                          <div className="po-supplier-avatar">
                            <Building2 size={27} />
                          </div>
                          <div>
                            <h3>
                              {supplierProfile.supplier.company_name ||
                                supplierProfile.supplier.supplier_name}
                            </h3>
                            <p>{supplierProfile.supplier.supplier_name}</p>
                            <span
                              className={
                                String(
                                  supplierProfile.supplier.status,
                                ).toLowerCase() === "active"
                                  ? "po-active"
                                  : "po-inactive"
                              }>
                              {supplierProfile.supplier.status}
                            </span>
                          </div>
                        </div>

                        <h3>Supplier Information</h3>

                        <div className="po-detail-grid">
                          <div>
                            <small>Supplier ID</small>
                            <strong>#{supplierProfile.supplier.id}</strong>
                          </div>

                          <div>
                            <small>Supplier Code</small>
                            <strong>
                              {supplierProfile.supplier.supplier_code || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>Supplier Name</small>
                            <strong>
                              {supplierProfile.supplier.supplier_name || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>Company Name</small>
                            <strong>
                              {supplierProfile.supplier.company_name || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>Department</small>
                            <strong>
                              {supplierProfile.supplier.department_name || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>Contact Person</small>
                            <strong>
                              {supplierProfile.supplier.contact_person || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>Email</small>
                            <strong>
                              {supplierProfile.supplier.email || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>Phone</small>
                            <strong>
                              {supplierProfile.supplier.phone || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>GST Number</small>
                            <strong>
                              {supplierProfile.supplier.gst_number || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>Gender</small>
                            <strong>
                              {supplierProfile.supplier.gender || "—"}
                            </strong>
                          </div>

                          <div className="po-full">
                            <small>Address</small>
                            <strong>
                              {supplierProfile.supplier.address || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>City</small>
                            <strong>
                              {supplierProfile.supplier.city || "—"}
                            </strong>
                          </div>

                          <div>
                            <small>State</small>
                            <strong>
                              {supplierProfile.supplier.state || "—"}
                            </strong>
                          </div>
                        </div>

                        <h3>Supplier Purchase Summary</h3>

                        <div className="po-status-cards po-supplier-stats">
                          <div className="po-status-card">
                            <strong className="po-count">
                              {supplierProfile.summary.total_orders}
                            </strong>
                            <span className="po-status-label">
                              Total Orders
                            </span>
                          </div>

                          <div className="po-status-card">
                            <strong className="po-count">
                              {supplierProfile.summary.completed_orders}
                            </strong>
                            <span className="po-status-label">Completed</span>
                          </div>

                          <div className="po-status-card">
                            <strong className="po-count">
                              {supplierProfile.summary.pending_orders}
                            </strong>
                            <span className="po-status-label">
                              Pending Orders
                            </span>
                          </div>

                          <div className="po-status-card">
                            <strong className="po-count">
                              {money(
                                supplierProfile.summary.total_purchase_value,
                              )}
                            </strong>
                            <span className="po-status-label">
                              Purchase Value
                            </span>
                          </div>
                        </div>

                        <h3>Previous Purchase Orders</h3>

                        <div className="po-table-scroll">
                          <table className="po-table po-item-table">
                            <thead>
                              <tr>
                                <th>PO Number</th>
                                <th>Order Date</th>
                                <th>Delivery Date</th>
                                <th>Amount</th>
                                <th>Status</th>
                              </tr>
                            </thead>

                            <tbody>
                              {supplierProfile.history.length === 0 ? (
                                <tr>
                                  <td colSpan="5">
                                    No previous purchase orders.
                                  </td>
                                </tr>
                              ) : (
                                supplierProfile.history.map((order) => (
                                  <tr key={order.id}>
                                    <td>{order.po_number}</td>
                                    <td>{dateText(order.order_date)}</td>
                                    <td>
                                      {dateText(order.expected_delivery_date)}
                                    </td>
                                    <td>{money(order.grand_total)}</td>
                                    <td>
                                      <span
                                        className={`po-pill ${statusClass(order.order_status)}`}>
                                        {order.order_status}
                                      </span>
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>

                        <div className="po-modal-actions">
                          <button onClick={closeModal}>Close Profile</button>
                        </div>
                      </>
                    )
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* NOTIFICATION */}

      <AnimatePresence>
        {notice && (
          <motion.div
            className="po-toast"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}>
            <CheckCircle2 size={18} />
            {notice}
            <button onClick={() => setNotice("")}>
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default PurchaseOrders;


