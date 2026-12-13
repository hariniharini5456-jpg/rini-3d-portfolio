import React, { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Eye,
  FileText,
  Filter,
  History,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Truck,
  X,
  XCircle,
  Building2,
  Pencil,
  Trash2,
  Ban,
  IndianRupee,
} from "lucide-react";

import "./PurchaseOverview.css";
import "./PurchaseOverview.rfq-approval.css";

const API_URL = import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com";

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

const dateText = (value) => {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const inputDate = (value) => {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return date.toISOString().slice(0, 10);
};

const getErrorMessage = (data, fallback) =>
  data?.message || data?.error || fallback;

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.success === false) {
    throw new Error(
      getErrorMessage(data, `Request failed (${response.status})`),
    );
  }

  return data;
}

const initialEditForm = {
  requiredByDate: "",
  requestedBy: "",
  employeeId: "",
  department: "",
  priority: "Normal",
  requestType: "New Purchase",
  purpose: "",
  deliveryLocation: "",
  deliveryDepartment: "",
  deliveryAddress: "",
  requiredDeliveryDate: "",
  deliveryInstructions: "",
  items: [],
};

function PurchaseOverview() {
  const [dashboard, setDashboard] = useState(null);
  const [requisitions, setRequisitions] = useState([]);
  const [history, setHistory] = useState([]);

  const [rfqApprovals, setRfqApprovals] = useState([]);
  const [rfqApprovalLoading, setRfqApprovalLoading] = useState(false);
  const [rfqApprovalTarget, setRfqApprovalTarget] = useState(null);
  const [rfqApprovalRemarks, setRfqApprovalRemarks] = useState("");

  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");

  const [period, setPeriod] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [status, setStatus] = useState("All");
  const [search, setSearch] = useState("");

  const [activeTab, setActiveTab] = useState("requisitions");

  const [selectedRequisition, setSelectedRequisition] = useState(null);
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const [approvalTarget, setApprovalTarget] = useState(null);
  const [approvalDecision, setApprovalDecision] = useState("");
  const [approvalRemarks, setApprovalRemarks] = useState("");

  const [editingRequisition, setEditingRequisition] = useState(null);
  const [editForm, setEditForm] = useState(initialEditForm);

  const [notice, setNotice] = useState("");

  const filterQuery = useMemo(() => {
    const params = new URLSearchParams();
    params.set("period", period);

    if (period === "custom") {
      params.set("startDate", startDate);
      params.set("endDate", endDate);
    }

    return params.toString();
  }, [period, startDate, endDate]);

  const showNotice = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3500);
  };

  const loadDashboard = useCallback(async () => {
    const data = await apiRequest(`/api/purchase-overview?${filterQuery}`);
    setDashboard(data);
  }, [filterQuery]);

  const loadRequisitions = useCallback(async () => {
    const params = new URLSearchParams();
    params.set("status", status);
    params.set("period", period);

    if (period === "custom") {
      params.set("startDate", startDate);
      params.set("endDate", endDate);
    }

    if (search.trim()) {
      params.set("search", search.trim());
    }

    const data = await apiRequest(
      `/api/purchase-overview/requisitions?${params.toString()}`,
    );

    setRequisitions(data.requisitions || []);
  }, [status, period, startDate, endDate, search]);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);

    try {
      const params = new URLSearchParams();
      params.set("period", period);

      if (period === "custom") {
        params.set("startDate", startDate);
        params.set("endDate", endDate);
      }

      if (search.trim()) {
        params.set("search", search.trim());
      }

      const data = await apiRequest(
        `/api/purchase-overview/history?${params.toString()}`,
      );

      setHistory(data.orders || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setHistoryLoading(false);
    }
  }, [period, startDate, endDate, search]);

  const loadRFQApprovals = useCallback(async () => {
    setRfqApprovalLoading(true);

    try {
      const data = await apiRequest("/api/rfqs/approvals/pending");
      setRfqApprovals(data.approvals || []);
    } catch (err) {
      setError(err.message || "Unable to load RFQ approvals.");
    } finally {
      setRfqApprovalLoading(false);
    }
  }, []);

  const refreshDashboard = useCallback(async () => {
    if (period === "custom" && (!startDate || !endDate)) {
      setError("Please select both custom date values.");
      return;
    }

    if (period === "custom" && startDate > endDate) {
      setError("Start date cannot be later than end date.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      await Promise.all([loadDashboard(), loadRequisitions(), loadHistory()]);
    } catch (err) {
      setError(err.message || "Unable to load purchase overview.");
    } finally {
      setLoading(false);
    }
  }, [
    period,
    startDate,
    endDate,
    loadDashboard,
    loadRequisitions,
    loadHistory,
  ]);

  useEffect(() => {
    refreshDashboard();
  }, [refreshDashboard]);

  // Load RFQ approvals only when the admin opens the Negotiation Approval tab.
  useEffect(() => {
    if (activeTab === "rfqApprovals") {
      loadRFQApprovals();
    }
  }, [activeTab, loadRFQApprovals]);

  const summary = dashboard?.summary || {};
  const purchaseOrders = dashboard?.purchaseOrders || {};

  const totalRequisitions = Number(summary.total_requisitions || 0);
  const pendingCount = Number(summary.pending || 0);
  const approvedCount = Number(summary.approved || 0);
  const rejectedCount = Number(summary.rejected || 0);
  const estimatedValue = Number(summary.estimated_purchase_value || 0);

  const totalOrders = Number(purchaseOrders.total_purchase_orders || 0);
  const orderValue = Number(purchaseOrders.total_order_value || 0);
  const completedOrders = Number(purchaseOrders.completed_orders || 0);
  const issuedOrders = Number(purchaseOrders.issued_orders || 0);

  const handlePeriodChange = (value) => {
    setPeriod(value);

    if (value !== "custom") {
      setStartDate("");
      setEndDate("");
    }
  };

  const openRequisition = async (id) => {
    try {
      const data = await apiRequest(`/api/purchase-requisitions/${id}`);
      setSelectedRequisition(data.requisition);
    } catch (err) {
      showNotice(err.message);
    }
  };

  const openSupplier = async (supplierId) => {
    if (!supplierId) return;

    try {
      const data = await apiRequest(
        `/api/purchase-overview/suppliers/${supplierId}`,
      );
      setSelectedSupplier(data);
    } catch (err) {
      showNotice(err.message);
    }
  };

  const openOrder = (order) => {
    setSelectedOrder(order);
  };

  const openApproval = (requisition, decision) => {
    setApprovalTarget(requisition);
    setApprovalDecision(decision);
    setApprovalRemarks("");
  };

  const submitApproval = async () => {
    if (!approvalTarget || !approvalDecision) return;

    setActionLoading(true);

    try {
      await apiRequest(
        `/api/purchase-requisitions/${approvalTarget.id}/approval`,
        {
          method: "PATCH",
          body: JSON.stringify({
            approvalStatus: approvalDecision,
            departmentHead: "Administrator",
            approvedBy: "Administrator",
            approvalRemarks: approvalRemarks.trim(),
          }),
        },
      );

      setApprovalTarget(null);
      showNotice(`Requisition ${approvalDecision.toLowerCase()} successfully.`);
      await refreshDashboard();
    } catch (err) {
      showNotice(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const decideRFQApproval = async (decision) => {
    if (!rfqApprovalTarget) return;

    if (decision === "Rejected" && !rfqApprovalRemarks.trim()) {
      showNotice("Please enter a reason before rejecting this recommendation.");
      return;
    }

    setActionLoading(true);

    try {
      await apiRequest(`/api/rfqs/${rfqApprovalTarget.rfq_id}/approval`, {
        method: "PATCH",
        body: JSON.stringify({
          approvalId: rfqApprovalTarget.approval_id,
          approvalStatus: decision,
          approvedBy: "Administrator",
          remarks: rfqApprovalRemarks.trim(),
        }),
      });

      setRfqApprovalTarget(null);
      setRfqApprovalRemarks("");
      showNotice(`RFQ recommendation ${decision.toLowerCase()} successfully.`);

      await loadRFQApprovals();
      await refreshDashboard();
    } catch (err) {
      showNotice(err.message || "Unable to update RFQ approval.");
    } finally {
      setActionLoading(false);
    }
  };

  const openEdit = async (row) => {
    try {
      const data = await apiRequest(`/api/purchase-requisitions/${row.id}`);
      const item = data.requisition;

      setEditingRequisition(item);
      setEditForm({
        requiredByDate: inputDate(item.required_by_date),
        requestedBy: item.requested_by || "",
        employeeId: item.employee_id || "",
        department: item.department || "",
        priority: item.priority || "Normal",
        requestType: item.request_type || "New Purchase",
        purpose: item.purpose || "",
        deliveryLocation: item.delivery_location || "",
        deliveryDepartment: item.delivery_department || "",
        deliveryAddress: item.delivery_address || "",
        requiredDeliveryDate: inputDate(item.required_delivery_date),
        deliveryInstructions: item.delivery_instructions || "",
        items: (item.items || []).map((product) => ({
          itemName: product.item_name || "",
          itemCategory: product.item_category || "",
          description: product.description || "",
          brandPreference: product.brand_preference || "",
          specification: product.specification || "",
          quantity: Number(product.quantity || 1),
          unit: product.unit || "Pieces",
          estimatedUnitPrice: Number(product.estimated_unit_price || 0),
          remarks: product.remarks || "",
        })),
      });
    } catch (err) {
      showNotice(err.message);
    }
  };

  const updateEditField = (field, value) => {
    setEditForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const updateEditItem = (index, field, value) => {
    setEditForm((previous) => ({
      ...previous,
      items: previous.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));
  };

  const addEditItem = () => {
    setEditForm((previous) => ({
      ...previous,
      items: [
        ...previous.items,
        {
          itemName: "",
          itemCategory: "",
          description: "",
          brandPreference: "",
          specification: "",
          quantity: 1,
          unit: "Pieces",
          estimatedUnitPrice: 0,
          remarks: "",
        },
      ],
    }));
  };

  const removeEditItem = (index) => {
    setEditForm((previous) => ({
      ...previous,
      items: previous.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const saveEdit = async (event) => {
    event.preventDefault();

    if (!editingRequisition) return;

    if (editForm.items.length === 0) {
      showNotice("At least one product is required.");
      return;
    }

    setActionLoading(true);

    try {
      await apiRequest(`/api/purchase-requisitions/${editingRequisition.id}`, {
        method: "PUT",
        body: JSON.stringify(editForm),
      });

      setEditingRequisition(null);
      showNotice("Requisition updated successfully.");
      await refreshDashboard();
    } catch (err) {
      showNotice(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const cancelRequisition = async (row) => {
    const confirmed = window.confirm(
      `Cancel requisition ${row.pr_number || ""}?`,
    );

    if (!confirmed) return;

    setActionLoading(true);

    try {
      await apiRequest(`/api/purchase-requisitions/${row.id}/cancel`, {
        method: "PATCH",
      });

      showNotice("Requisition cancelled successfully.");
      await refreshDashboard();
    } catch (err) {
      showNotice(err.message);
    } finally {
      setActionLoading(false);
    }
  };
  const deleteRequisition = async (row) => {
    if (row.status !== "Draft") {
      showNotice("Only draft requisitions can be permanently deleted.");
      return;
    }

    const confirmed = window.confirm(
      `Permanently delete ${row.pr_number || "this draft"}?`,
    );

    if (!confirmed) return;

    setActionLoading(true);

    try {
      await apiRequest(`/api/purchase-requisitions/${row.id}`, {
        method: "DELETE",
      });

      showNotice("Draft requisition deleted.");
      await refreshDashboard();
    } catch (err) {
      showNotice(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const statusClass = (value) => {
    const normalized = String(value || "").toLowerCase();

    if (normalized.includes("approved")) return "po-status-approved";
    if (normalized.includes("rejected")) return "po-status-rejected";
    if (normalized.includes("cancel")) return "po-status-cancelled";
    if (normalized.includes("completed")) return "po-status-completed";
    if (normalized.includes("issued")) return "po-status-issued";

    return "po-status-pending";
  };

  const filteredRows = requisitions;

  const filteredRFQApprovals = rfqApprovals.filter((item) => {
    const query = search.trim().toLowerCase();

    if (!query) return true;

    return [
      item.rfq_number,
      item.rfq_title,
      item.pr_number,
      item.department,
      item.supplier_name,
      item.supplier_code,
      item.submitted_by,
    ].some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(query),
    );
  });

  return (
    <div className="purchase-overview-page">
      {/* DATE FILTERS */}
      <section className="po-filter-panel">
        <div className="po-filter-title">
          <Filter size={17} />
          <div>
            <strong>Purchase Date Filter</strong>
            <span>Filter dashboard data by requisition date</span>
          </div>
        </div>

        <div className="po-filter-controls">
          <select
            value={period}
            onChange={(event) => handlePeriodChange(event.target.value)}>
            <option value="all">All Time</option>
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="week">Last 7 Days</option>
            <option value="month">This Month</option>
            <option value="year">This Year</option>
            <option value="custom">Custom Range</option>
          </select>

          {period === "custom" && (
            <>
              <input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />

              <span className="po-date-to">to</span>

              <input
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </>
          )}

          <button
            className="po-primary-btn"
            onClick={refreshDashboard}
            disabled={loading}>
            <RefreshCw size={15} />
            {loading ? "Loading..." : "Apply Filter"}
          </button>
        </div>
      </section>

      {error && (
        <div className="po-error-message">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {/* SUMMARY CARDS */}
      <section className="po-summary-grid">
        <SummaryCard
          icon={<FileText size={21} />}
          label="Total Requisitions"
          value={totalRequisitions}
          detail="All submitted requests"
          theme="purple"
        />

        <SummaryCard
          icon={<Clock3 size={21} />}
          label="Pending Requisition Approvals"
          value={pendingCount}
          detail="Staff purchase requests awaiting approval"
          theme="orange"
        />

        <SummaryCard
          icon={<ShieldCheck size={21} />}
          label="Pending Negotiation Approvals"
          value={rfqApprovals.length}
          detail="Supplier recommendations awaiting review"
          theme="orange"
        />

        <SummaryCard
          icon={<CheckCircle2 size={21} />}
          label="Approved Requests"
          value={approvedCount}
          detail="Approved requisitions"
          theme="green"
        />

        <SummaryCard
          icon={<XCircle size={21} />}
          label="Rejected Requests"
          value={rejectedCount}
          detail="Rejected requisitions"
          theme="red"
        />

        <SummaryCard
          icon={<IndianRupee size={21} />}
          label="Estimated Purchase Value"
          value={money(estimatedValue)}
          detail="Based on requisition items"
          theme="blue"
        />

        <SummaryCard
          icon={<ShoppingCart size={21} />}
          label="Total Purchase Orders"
          value={totalOrders}
          detail={`${money(orderValue)} total order value`}
          theme="teal"
        />
      </section>

      {/* ORDER STATUS */}
      <section className="po-order-summary">
        <div className="po-order-summary-heading">
          <div>
            <span className="po-section-eyebrow">ORDER MONITORING</span>
            <h2>Purchase Order Status</h2>
            <p>Purchase orders created from approved requisitions</p>
          </div>

          <div className="po-order-icon">
            <Package size={22} />
          </div>
        </div>

        <div className="po-order-status-grid">
          <div className="po-order-status-item">
            <span className="po-order-dot issued" />
            <div>
              <strong>{issuedOrders}</strong>
              <span>Issued Orders</span>
            </div>
          </div>

          <div className="po-order-status-item">
            <span className="po-order-dot completed" />
            <div>
              <strong>{completedOrders}</strong>
              <span>Completed Orders</span>
            </div>
          </div>

          <div className="po-order-status-item">
            <span className="po-order-dot total" />
            <div>
              <strong>{totalOrders}</strong>
              <span>Total Orders</span>
            </div>
          </div>
        </div>
      </section>

      {/* DEPARTMENT SUMMARY */}
      <section className="po-department-panel">
        <div className="po-section-heading">
          <div>
            <span className="po-section-eyebrow">DEPARTMENT ANALYSIS</span>
            <h2>Purchase Requests by Department</h2>
            <p>Requisition count and estimated value for each department</p>
          </div>

          <Building2 size={22} />
        </div>

        {(dashboard?.departments || []).length === 0 ? (
          <EmptyState message="No department records for this date range." />
        ) : (
          <div className="po-department-list">
            {(dashboard?.departments || []).map((department, index) => (
              <div
                className="po-department-row"
                key={`${department.department}-${index}`}>
                <div className="po-department-name">
                  <span>{department.department?.trim() || "Unassigned"}</span>
                  <small>{department.requisition_count} requisitions</small>
                </div>

                <div className="po-department-bar">
                  <span
                    style={{
                      width: `${
                        totalRequisitions
                          ? Math.min(
                              100,
                              (Number(department.requisition_count || 0) /
                                totalRequisitions) *
                                100,
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>

                <strong>{money(department.estimated_value)}</strong>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* MAIN DATA TABS */}
      <section className="po-data-panel">
        <div className="po-data-heading">
          <div>
            <span className="po-section-eyebrow">DATABASE RECORDS</span>
            <h2>Purchase Management</h2>
            <p>
              Choose Requisition Approval for staff purchase requests or
              Negotiation Approval for supplier recommendations.
            </p>
          </div>

          <div className="po-data-tabs">
            <button
              className={activeTab === "requisitions" ? "active" : ""}
              onClick={() => setActiveTab("requisitions")}>
              <FileText size={15} />
              Requisition Approval
            </button>

            <button
              className={activeTab === "rfqApprovals" ? "active" : ""}
              onClick={() => setActiveTab("rfqApprovals")}>
              <ShieldCheck size={15} />
              Negotiation Approval
              <span className="po-tab-count">{rfqApprovals.length}</span>
            </button>

            <button
              className={activeTab === "history" ? "active" : ""}
              onClick={() => setActiveTab("history")}>
              <History size={15} />
              Purchase History
            </button>
          </div>
        </div>

        <div className="po-table-toolbar">
          <div className="po-search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder={
                activeTab === "rfqApprovals"
                  ? "Search RFQ, PR, supplier or department..."
                  : activeTab === "history"
                    ? "Search PO, PR or supplier..."
                    : "Search PR number, employee, department..."
              }
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          {activeTab === "requisitions" && (
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="po-status-filter">
              <option value="All">All Requests</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
          )}

          <button
            className="po-refresh-btn"
            onClick={async () => {
              await refreshDashboard();

              if (activeTab === "rfqApprovals") {
                await loadRFQApprovals();
              }
            }}
            title="Refresh records">
            <RefreshCw size={16} />
          </button>
        </div>

        {activeTab === "requisitions" ? (
          <div className="po-table-scroll">
            <table className="po-record-table">
              <thead>
                <tr>
                  <th>PR Number</th>
                  <th>Requested By</th>
                  <th>Department</th>
                  <th>Request Date</th>
                  <th>Required By</th>
                  <th>Estimated Value</th>
                  <th>Approval</th>
                  <th>Order / Supplier</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="9" className="po-table-message">
                      Loading requisitions...
                    </td>
                  </tr>
                ) : filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan="9">
                      <EmptyState message="No purchase requisitions found." />
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => {
                    const approval = row.approval_status || "Pending";

                    const canApprove =
                      ["Draft", "Pending Approval"].includes(row.status) &&
                      approval === "Pending";

                    return (
                      <tr key={row.id}>
                        <td>
                          <button
                            className="po-link-button"
                            onClick={() => openRequisition(row.id)}>
                            {row.pr_number || `PR-${row.id}`}
                          </button>

                          <small className="po-cell-subtext">
                            {row.request_type || "Purchase"}
                          </small>
                        </td>

                        <td>
                          <strong>{row.requested_by || "—"}</strong>
                          <small className="po-cell-subtext">
                            {row.employee_id || "—"}
                          </small>
                        </td>

                        <td>{row.department?.trim() || "—"}</td>
                        <td>{dateText(row.request_date || row.created_at)}</td>
                        <td>{dateText(row.required_by_date)}</td>

                        <td className="po-money-cell">
                          {money(row.estimated_total)}
                        </td>

                        <td>
                          <span
                            className={`po-status-pill ${statusClass(approval)}`}>
                            {approval}
                          </span>
                        </td>

                        <td>
                          {row.po_number ? (
                            <>
                              <strong>{row.po_number}</strong>

                              {row.supplier_id ? (
                                <button
                                  className="po-link-button po-supplier-link"
                                  onClick={() => openSupplier(row.supplier_id)}>
                                  {row.supplier_name ||
                                    `Supplier #${row.supplier_id}`}
                                </button>
                              ) : (
                                <small className="po-cell-subtext">
                                  Supplier not linked
                                </small>
                              )}
                            </>
                          ) : (
                            <span className="po-muted-text">No PO created</span>
                          )}
                        </td>

                        <td>
                          <div className="po-row-actions">
                            <button
                              title="View details"
                              className="po-action-view"
                              onClick={() => openRequisition(row.id)}>
                              <Eye size={15} />
                            </button>

                            {["Draft", "Pending Approval"].includes(
                              row.status,
                            ) && (
                              <button
                                title="Edit requisition"
                                className="po-action-edit"
                                onClick={() => openEdit(row)}>
                                <Pencil size={15} />
                              </button>
                            )}

                            {canApprove && (
                              <>
                                <button
                                  title="Approve"
                                  className="po-action-approve"
                                  onClick={() => openApproval(row, "Approved")}>
                                  <CheckCircle2 size={15} />
                                </button>

                                <button
                                  title="Reject"
                                  className="po-action-reject"
                                  onClick={() => openApproval(row, "Rejected")}>
                                  <XCircle size={15} />
                                </button>
                              </>
                            )}

                            {row.status === "Draft" && (
                              <button
                                title="Delete draft"
                                className="po-action-delete"
                                onClick={() => deleteRequisition(row)}>
                                <Trash2 size={15} />
                              </button>
                            )}

                            {row.status === "Pending Approval" && (
                              <button
                                title="Cancel request"
                                className="po-action-cancel"
                                onClick={() => cancelRequisition(row)}>
                                <Ban size={15} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : activeTab === "rfqApprovals" ? (
          <div className="po-table-scroll">
            <table className="po-record-table">
              <thead>
                <tr>
                  <th>RFQ Number</th>
                  <th>PR Number</th>
                  <th>Department</th>
                  <th>Recommended Supplier</th>
                  <th>Quotation</th>
                  <th>Submitted By</th>
                  <th>Approval Status</th>
                  <th>Review</th>
                </tr>
              </thead>

              <tbody>
                {rfqApprovalLoading ? (
                  <tr>
                    <td colSpan="8" className="po-table-message">
                      Loading pending RFQ approvals...
                    </td>
                  </tr>
                ) : filteredRFQApprovals.length === 0 ? (
                  <tr>
                    <td colSpan="8">
                      <EmptyState message="No pending RFQ approvals. Staff recommendations will appear here." />
                    </td>
                  </tr>
                ) : (
                  filteredRFQApprovals.map((item) => (
                    <tr key={item.approval_id}>
                      <td>
                        <strong>
                          {item.rfq_number || `RFQ-${item.rfq_id}`}
                        </strong>
                        <small className="po-cell-subtext">
                          {item.rfq_title || "Supplier recommendation"}
                        </small>
                      </td>

                      <td>{item.pr_number || "—"}</td>
                      <td>{item.department || "—"}</td>

                      <td>
                        <strong>
                          {item.supplier_name || item.company_name || "—"}
                        </strong>
                        <small className="po-cell-subtext">
                          {item.supplier_code || "Supplier"}
                        </small>
                      </td>

                      <td className="po-money-cell">
                        {money(item.grand_total)}
                      </td>

                      <td>{item.submitted_by || "—"}</td>

                      <td>
                        <span className="po-status-pill po-status-pending">
                          Pending Approval
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          className="po-action-view"
                          title="Review supplier recommendation"
                          onClick={() => {
                            setRfqApprovalTarget(item);
                            setRfqApprovalRemarks("");
                          }}>
                          <Eye size={15} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="po-table-scroll">
            <table className="po-record-table">
              <thead>
                <tr>
                  <th>PO Number</th>
                  <th>PR Number</th>
                  <th>Supplier</th>
                  <th>Order Date</th>
                  <th>Expected Delivery</th>
                  <th>Completion Date</th>
                  <th>Order Value</th>
                  <th>Order Status</th>
                  <th>Details</th>
                </tr>
              </thead>

              <tbody>
                {historyLoading ? (
                  <tr>
                    <td colSpan="9" className="po-table-message">
                      Loading purchase history...
                    </td>
                  </tr>
                ) : history.length === 0 ? (
                  <tr>
                    <td colSpan="9">
                      <EmptyState message="No purchase orders found for this date range." />
                    </td>
                  </tr>
                ) : (
                  history.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <strong>{order.po_number || "—"}</strong>
                      </td>

                      <td>{order.pr_number || "—"}</td>

                      <td>
                        {order.supplier_id ? (
                          <button
                            className="po-link-button"
                            onClick={() => openSupplier(order.supplier_id)}>
                            {order.supplier_name ||
                              `Supplier #${order.supplier_id}`}
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>

                      <td>{dateText(order.order_date)}</td>
                      <td>{dateText(order.expected_delivery_date)}</td>
                      <td>{dateText(order.completed_date)}</td>

                      <td className="po-money-cell">
                        {money(order.grand_total)}
                      </td>

                      <td>
                        <span
                          className={`po-status-pill ${statusClass(
                            order.order_status,
                          )}`}>
                          {order.order_status || "—"}
                        </span>
                      </td>

                      <td>
                        <button
                          className="po-action-view"
                          title="View purchase order"
                          onClick={() => openOrder(order)}>
                          <Eye size={15} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {/* REQUISITION APPROVAL MODAL */}
      {approvalTarget && (
        <Modal
          title={`${approvalDecision} Requisition`}
          onClose={() => setApprovalTarget(null)}>
          <div className="po-modal-content">
            <p>
              Are you sure you want to {approvalDecision.toLowerCase()}{" "}
              <strong>{approvalTarget.pr_number}</strong>?
            </p>

            <label className="po-form-label">
              Administrator Remarks
              <textarea
                rows="4"
                value={approvalRemarks}
                onChange={(event) => setApprovalRemarks(event.target.value)}
                placeholder="Enter approval or rejection remarks..."
              />
            </label>

            <div className="po-modal-actions">
              <button
                className="po-secondary-btn"
                onClick={() => setApprovalTarget(null)}>
                Cancel
              </button>

              <button
                className={
                  approvalDecision === "Approved"
                    ? "po-primary-btn"
                    : "po-danger-btn"
                }
                disabled={actionLoading}
                onClick={submitApproval}>
                {actionLoading
                  ? "Processing..."
                  : `Confirm ${approvalDecision}`}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* RFQ NEGOTIATION APPROVAL MODAL */}
      {rfqApprovalTarget && (
        <Modal
          title="Review Supplier Recommendation"
          onClose={() => {
            if (!actionLoading) {
              setRfqApprovalTarget(null);
              setRfqApprovalRemarks("");
            }
          }}
          wide>
          <div className="po-modal-content">
            <div className="po-rfq-review-banner">
              <div>
                <span className="po-section-eyebrow">PENDING RFQ APPROVAL</span>

                <h3>
                  {rfqApprovalTarget.rfq_number ||
                    `RFQ-${rfqApprovalTarget.rfq_id}`}
                </h3>

                <p>
                  {rfqApprovalTarget.rfq_title ||
                    "Supplier quotation recommendation"}
                </p>
              </div>

              <span className="po-status-pill po-status-pending">
                Pending Approval
              </span>
            </div>

            <div className="po-details-grid">
              <Detail
                label="Purchase Requisition"
                value={rfqApprovalTarget.pr_number}
              />

              <Detail label="Department" value={rfqApprovalTarget.department} />

              <Detail
                label="Recommended Supplier"
                value={
                  rfqApprovalTarget.supplier_name ||
                  rfqApprovalTarget.company_name
                }
              />

              <Detail
                label="Supplier Code"
                value={rfqApprovalTarget.supplier_code}
              />

              <Detail
                label="Supplier Quotation No."
                value={rfqApprovalTarget.quotation_number}
              />

              <Detail
                label="Quotation Total"
                value={money(rfqApprovalTarget.grand_total)}
              />

              <Detail
                label="Submitted By"
                value={rfqApprovalTarget.submitted_by}
              />

              <Detail
                label="Submitted Date"
                value={dateText(rfqApprovalTarget.submitted_at)}
              />
            </div>

            <div className="po-rfq-reason">
              <strong>Staff Recommendation Reason</strong>
              <p>
                {rfqApprovalTarget.recommendation_reason ||
                  "No recommendation reason provided."}
              </p>
            </div>

            <label className="po-form-label">
              Administrator Remarks
              <textarea
                rows="3"
                value={rfqApprovalRemarks}
                onChange={(event) => setRfqApprovalRemarks(event.target.value)}
                placeholder="Add approval remarks or explain why this recommendation is rejected..."
              />
            </label>

            <div className="po-modal-actions">
              <button
                type="button"
                className="po-secondary-btn"
                disabled={actionLoading}
                onClick={() => {
                  setRfqApprovalTarget(null);
                  setRfqApprovalRemarks("");
                }}>
                Cancel
              </button>

              <button
                type="button"
                className="po-danger-btn"
                disabled={actionLoading}
                onClick={() => decideRFQApproval("Rejected")}>
                <XCircle size={15} />
                Reject Recommendation
              </button>

              <button
                type="button"
                className="po-primary-btn"
                disabled={actionLoading}
                onClick={() => decideRFQApproval("Approved")}>
                <CheckCircle2 size={15} />
                {actionLoading ? "Processing..." : "Approve Recommendation"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* EDIT MODAL */}
      {editingRequisition && (
        <Modal
          title={`Edit ${editingRequisition.pr_number}`}
          onClose={() => setEditingRequisition(null)}
          wide>
          <form className="po-edit-form" onSubmit={saveEdit}>
            <div className="po-form-grid">
              <FormField label="Requested By">
                <input
                  required
                  value={editForm.requestedBy}
                  onChange={(event) =>
                    updateEditField("requestedBy", event.target.value)
                  }
                />
              </FormField>

              <FormField label="Employee ID">
                <input
                  required
                  value={editForm.employeeId}
                  onChange={(event) =>
                    updateEditField("employeeId", event.target.value)
                  }
                />
              </FormField>

              <FormField label="Department">
                <input
                  required
                  value={editForm.department}
                  onChange={(event) =>
                    updateEditField("department", event.target.value)
                  }
                />
              </FormField>

              <FormField label="Required By Date">
                <input
                  type="date"
                  required
                  value={editForm.requiredByDate}
                  onChange={(event) =>
                    updateEditField("requiredByDate", event.target.value)
                  }
                />
              </FormField>

              <FormField label="Priority">
                <select
                  value={editForm.priority}
                  onChange={(event) =>
                    updateEditField("priority", event.target.value)
                  }>
                  <option>Normal</option>
                  <option>Urgent</option>
                  <option>Critical</option>
                </select>
              </FormField>

              <FormField label="Request Type">
                <select
                  value={editForm.requestType}
                  onChange={(event) =>
                    updateEditField("requestType", event.target.value)
                  }>
                  <option>New Purchase</option>
                  <option>Replacement</option>
                </select>
              </FormField>

              <FormField label="Delivery Location">
                <input
                  value={editForm.deliveryLocation}
                  onChange={(event) =>
                    updateEditField("deliveryLocation", event.target.value)
                  }
                />
              </FormField>

              <FormField label="Delivery Department">
                <input
                  value={editForm.deliveryDepartment}
                  onChange={(event) =>
                    updateEditField("deliveryDepartment", event.target.value)
                  }
                />
              </FormField>

              <FormField label="Required Delivery Date">
                <input
                  type="date"
                  value={editForm.requiredDeliveryDate}
                  onChange={(event) =>
                    updateEditField("requiredDeliveryDate", event.target.value)
                  }
                />
              </FormField>
            </div>

            <FormField label="Purpose">
              <textarea
                required
                rows="3"
                value={editForm.purpose}
                onChange={(event) =>
                  updateEditField("purpose", event.target.value)
                }
              />
            </FormField>

            <FormField label="Delivery Address">
              <textarea
                rows="2"
                value={editForm.deliveryAddress}
                onChange={(event) =>
                  updateEditField("deliveryAddress", event.target.value)
                }
              />
            </FormField>

            <FormField label="Delivery Instructions">
              <textarea
                rows="2"
                value={editForm.deliveryInstructions}
                onChange={(event) =>
                  updateEditField("deliveryInstructions", event.target.value)
                }
              />
            </FormField>

            <div className="po-edit-items-heading">
              <div>
                <h3>Requested Products</h3>
                <p>Update product information and estimated costs</p>
              </div>

              <button
                type="button"
                className="po-secondary-btn"
                onClick={addEditItem}>
                + Add Product
              </button>
            </div>
            {editForm.items.map((item, index) => (
              <div className="po-edit-product" key={index}>
                <div className="po-edit-product-top">
                  <strong>Product {index + 1}</strong>

                  <button
                    type="button"
                    className="po-remove-product"
                    onClick={() => removeEditItem(index)}>
                    <Trash2 size={14} />
                    Remove
                  </button>
                </div>

                <div className="po-form-grid">
                  <FormField label="Product Name">
                    <input
                      required
                      value={item.itemName}
                      onChange={(event) =>
                        updateEditItem(index, "itemName", event.target.value)
                      }
                    />
                  </FormField>

                  <FormField label="Category">
                    <input
                      required
                      value={item.itemCategory}
                      onChange={(event) =>
                        updateEditItem(
                          index,
                          "itemCategory",
                          event.target.value,
                        )
                      }
                    />
                  </FormField>

                  <FormField label="Quantity">
                    <input
                      type="number"
                      min="1"
                      required
                      value={item.quantity}
                      onChange={(event) =>
                        updateEditItem(index, "quantity", event.target.value)
                      }
                    />
                  </FormField>

                  <FormField label="Unit">
                    <input
                      required
                      value={item.unit}
                      onChange={(event) =>
                        updateEditItem(index, "unit", event.target.value)
                      }
                    />
                  </FormField>

                  <FormField label="Estimated Unit Price">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={item.estimatedUnitPrice}
                      onChange={(event) =>
                        updateEditItem(
                          index,
                          "estimatedUnitPrice",
                          event.target.value,
                        )
                      }
                    />
                  </FormField>

                  <FormField label="Brand Preference">
                    <input
                      value={item.brandPreference}
                      onChange={(event) =>
                        updateEditItem(
                          index,
                          "brandPreference",
                          event.target.value,
                        )
                      }
                    />
                  </FormField>
                </div>

                <FormField label="Product Description">
                  <textarea
                    rows="2"
                    value={item.description}
                    onChange={(event) =>
                      updateEditItem(index, "description", event.target.value)
                    }
                  />
                </FormField>

                <FormField label="Specification">
                  <textarea
                    rows="2"
                    value={item.specification}
                    onChange={(event) =>
                      updateEditItem(index, "specification", event.target.value)
                    }
                  />
                </FormField>

                <FormField label="Remarks">
                  <input
                    value={item.remarks}
                    onChange={(event) =>
                      updateEditItem(index, "remarks", event.target.value)
                    }
                  />
                </FormField>
              </div>
            ))}

            <div className="po-modal-actions">
              <button
                type="button"
                className="po-secondary-btn"
                onClick={() => setEditingRequisition(null)}>
                Cancel
              </button>

              <button
                type="submit"
                className="po-primary-btn"
                disabled={actionLoading}>
                {actionLoading ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* REQUISITION DETAILS MODAL */}
      {selectedRequisition && (
        <Modal
          title={`Requisition Details - ${selectedRequisition.pr_number}`}
          onClose={() => setSelectedRequisition(null)}
          wide>
          <div className="po-details-content">
            <div className="po-details-grid">
              <Detail
                label="Requested By"
                value={selectedRequisition.requested_by}
              />
              <Detail
                label="Employee ID"
                value={selectedRequisition.employee_id}
              />
              <Detail
                label="Department"
                value={selectedRequisition.department}
              />
              <Detail
                label="Request Date"
                value={dateText(selectedRequisition.request_date)}
              />
              <Detail
                label="Required By"
                value={dateText(selectedRequisition.required_by_date)}
              />
              <Detail label="Priority" value={selectedRequisition.priority} />
              <Detail
                label="Request Type"
                value={selectedRequisition.request_type}
              />
              <Detail
                label="Approval Status"
                value={selectedRequisition.approval_status}
              />
              <Detail
                label="Overall Status"
                value={selectedRequisition.status}
              />
              <Detail
                label="Approved By"
                value={selectedRequisition.approved_by}
              />
              <Detail
                label="Department Head"
                value={selectedRequisition.department_head}
              />
              <Detail
                label="Required Delivery Date"
                value={dateText(selectedRequisition.required_delivery_date)}
              />
            </div>

            <Detail label="Purpose" value={selectedRequisition.purpose} />
            <Detail
              label="Delivery Address"
              value={selectedRequisition.delivery_address}
            />
            <Detail
              label="Delivery Instructions"
              value={selectedRequisition.delivery_instructions}
            />
            <Detail
              label="Approval Remarks"
              value={selectedRequisition.approval_remarks}
            />

            <h3 className="po-modal-section-title">Requested Products</h3>

            <div className="po-table-scroll">
              <table className="po-record-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Quantity</th>
                    <th>Unit</th>
                    <th>Unit Price</th>
                    <th>Estimated Total</th>
                  </tr>
                </thead>

                <tbody>
                  {(selectedRequisition.items || []).map((item) => (
                    <tr key={item.id}>
                      <td>{item.item_name}</td>
                      <td>{item.item_category}</td>
                      <td>{item.quantity}</td>
                      <td>{item.unit}</td>
                      <td>{money(item.estimated_unit_price)}</td>
                      <td>{money(item.estimated_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="po-details-total">
              Estimated Requisition Value:
              <strong>{money(selectedRequisition.estimated_total)}</strong>
            </div>

            {(selectedRequisition.documents || []).length > 0 && (
              <>
                <h3 className="po-modal-section-title">Attachments</h3>

                <div className="po-document-list">
                  {selectedRequisition.documents.map((document) => (
                    <div key={document.id}>
                      <FileText size={16} />
                      <span>{document.file_name}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </Modal>
      )}

      {/* SUPPLIER DETAILS MODAL */}
      {selectedSupplier && (
        <Modal
          title="Supplier Details"
          onClose={() => setSelectedSupplier(null)}>
          <div className="po-details-content">
            {(() => {
              const supplier = selectedSupplier.supplier || selectedSupplier;

              return (
                <>
                  <div className="po-supplier-profile">
                    <div className="po-supplier-profile-icon">
                      <Building2 size={25} />
                    </div>

                    <div>
                      <h3>{supplier.supplier_name || supplier.company_name}</h3>
                      <span>{supplier.supplier_code || "Supplier"}</span>
                    </div>
                  </div>

                  <div className="po-details-grid">
                    <Detail label="Company" value={supplier.company_name} />
                    <Detail
                      label="Contact Person"
                      value={supplier.contact_person}
                    />
                    <Detail
                      label="Department"
                      value={supplier.department_name}
                    />
                    <Detail label="Email" value={supplier.email} />
                    <Detail label="Phone" value={supplier.phone} />
                    <Detail label="GST Number" value={supplier.gst_number} />
                    <Detail label="City" value={supplier.city} />
                    <Detail label="State" value={supplier.state} />
                    <Detail label="Status" value={supplier.status} />
                  </div>

                  <Detail label="Address" value={supplier.address} />

                  <h3 className="po-modal-section-title">
                    Supplier Purchase Orders
                  </h3>

                  {(selectedSupplier.orders || []).length === 0 ? (
                    <EmptyState message="No purchase order history found." />
                  ) : (
                    <div className="po-table-scroll">
                      <table className="po-record-table">
                        <thead>
                          <tr>
                            <th>PO Number</th>
                            <th>Order Date</th>
                            <th>Completion Date</th>
                            <th>Amount</th>
                            <th>Status</th>
                          </tr>
                        </thead>

                        <tbody>
                          {selectedSupplier.orders.map((order) => (
                            <tr key={order.id}>
                              <td>{order.po_number}</td>
                              <td>{dateText(order.order_date)}</td>
                              <td>{dateText(order.completed_date)}</td>
                              <td>{money(order.grand_total)}</td>
                              <td>{order.order_status}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </Modal>
      )}

      {/* PURCHASE ORDER DETAILS MODAL */}
      {selectedOrder && (
        <Modal
          title={`Purchase Order - ${selectedOrder.po_number || ""}`}
          onClose={() => setSelectedOrder(null)}>
          <div className="po-details-content">
            <div className="po-details-grid">
              <Detail label="PO Number" value={selectedOrder.po_number} />
              <Detail label="PR Number" value={selectedOrder.pr_number} />
              <Detail label="Supplier" value={selectedOrder.supplier_name} />
              <Detail label="Supplier ID" value={selectedOrder.supplier_id} />
              <Detail
                label="Order Date"
                value={dateText(selectedOrder.order_date)}
              />
              <Detail
                label="Expected Delivery"
                value={dateText(selectedOrder.expected_delivery_date)}
              />
              <Detail
                label="Completion Date"
                value={dateText(selectedOrder.completed_date)}
              />
              <Detail label="Order Status" value={selectedOrder.order_status} />
              <Detail
                label="Grand Total"
                value={money(selectedOrder.grand_total)}
              />
            </div>

            {selectedOrder.supplier_id && (
              <button
                className="po-primary-btn"
                onClick={() => openSupplier(selectedOrder.supplier_id)}>
                <Building2 size={15} />
                View Supplier Details
              </button>
            )}
          </div>
        </Modal>
      )}

      {notice && (
        <div className="po-toast">
          <CheckCircle2 size={17} />
          {notice}

          <button onClick={() => setNotice("")}>
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ icon, label, value, detail, theme }) {
  return (
    <motion.div
      className={`po-summary-card po-summary-${theme}`}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}>
      <div className="po-summary-top">
        <div className="po-summary-icon">{icon}</div>
        <ArrowUpRight size={17} className="po-summary-arrow" />
      </div>

      <div className="po-summary-value">{value}</div>
      <strong>{label}</strong>
      <span>{detail}</span>
    </motion.div>
  );
}

function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="po-modal-backdrop" onMouseDown={onClose}>
      <motion.div
        className={`po-modal ${wide ? "po-modal-wide" : ""}`}
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        onMouseDown={(event) => event.stopPropagation()}>
        <div className="po-modal-header">
          <h2>{title}</h2>

          <button onClick={onClose} aria-label="Close">
            <X size={19} />
          </button>
        </div>

        {children}
      </motion.div>
    </div>
  );
}

function FormField({ label, children }) {
  return (
    <label className="po-form-label">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Detail({ label, value }) {
  return (
    <div className="po-detail-item">
      <span>{label}</span>
      <strong>{value || "—"}</strong>
    </div>
  );
}

function EmptyState({ message }) {
  return (
    <div className="po-empty-state">
      <Package size={24} />
      <span>{message}</span>
    </div>
  );
}

export default PurchaseOverview;


