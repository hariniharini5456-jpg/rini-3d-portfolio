import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ClipboardList,
  Clock3,
  CheckCircle2,
  XCircle,
  Search,
  CalendarDays,
  Eye,
  Pencil,
  Trash2,
  Save,
  RotateCcw,
  X,
  FileText,
  Plus,
  PackageCheck,
  RefreshCw,
} from "lucide-react";

import "./GoodsReceipt.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com"
).replace(/\/$/, "");

const emptyForm = {
  grnNo: "",
  date: new Date().toISOString().slice(0, 10),
  poNo: "",
  supplier: "",
  invoiceNo: "",
  invoiceDate: "",
  location: "Main Store",
  remarks: "",
  items: [],
};

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatDate = (value) => {
  if (!value) return "—";

  const date = String(value).slice(0, 10);

  if (!date || date === "null") return "—";

  return date;
};

const getStatus = (items) => {
  const received = items.reduce(
    (sum, item) => sum + Number(item.received || 0),
    0,
  );

  const accepted = items.reduce(
    (sum, item) => sum + Number(item.accepted || 0),
    0,
  );

  const rejected = items.reduce(
    (sum, item) => sum + Number(item.rejected || 0),
    0,
  );

  const damaged = items.reduce(
    (sum, item) => sum + Number(item.damaged || 0),
    0,
  );

  if (received === 0) return "Pending";

  if (accepted === 0 && rejected + damaged >= received) {
    return "Rejected";
  }

  if (damaged > 0 || rejected > 0) {
    return "Under Inspection";
  }

  if (
    items.some((item) => Number(item.received || 0) < Number(item.ordered || 0))
  ) {
    return "Partial";
  }

  return "Accepted";
};

const normalizeGRN = (record) => ({
  id: record.id,
  grnNo: record.grnNo || record.grn_number || "",
  date: formatDate(record.date || record.grn_date),
  poNo: record.poNo || record.po_number || "",
  supplier: record.supplier || record.supplier_name || "",
  supplierId: record.supplierId || record.supplier_id || null,
  invoiceNo: record.invoiceNo || record.invoice_number || "",
  invoiceDate: formatDate(record.invoiceDate || record.invoice_date),
  location: record.location || record.receipt_location || "Main Store",
  remarks: record.remarks || "",
  status: record.status || record.grn_status || "Pending",
  items: (record.items || []).map((item) => ({
    id: item.id,
    poItemId: item.poItemId || item.po_item_id,
    code:
      item.code || item.item_code || `ITEM-${item.poItemId || item.po_item_id}`,
    name: item.name || item.item_name || "",
    ordered: Number(item.ordered ?? item.ordered_quantity ?? 0),
    received: Number(item.received ?? item.received_quantity ?? 0),
    accepted: Number(item.accepted ?? item.accepted_quantity ?? 0),
    damaged: Number(item.damaged ?? item.damaged_quantity ?? 0),
    rejected: Number(item.rejected ?? item.rejected_quantity ?? 0),
    rate: Number(item.rate ?? item.unit_price ?? 0),
    unit: item.unit || "Pieces",
  })),
});

export default function GoodsReceipt() {
  const [records, setRecords] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);

  const [form, setForm] = useState(emptyForm);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [viewRecord, setViewRecord] = useState(null);
  const [deleteRecord, setDeleteRecord] = useState(null);

  const [toast, setToast] = useState("");
  const [toastType, setToastType] = useState("success");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingPO, setLoadingPO] = useState(false);

  const [showForm, setShowForm] = useState(false);

  // --------------------------------------------------
  // NOTIFICATION
  // --------------------------------------------------

  const notify = useCallback((message, type = "success") => {
    setToast(message);
    setToastType(type);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;

    const timer = window.setTimeout(() => {
      setToast("");
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [toast]);

  // --------------------------------------------------
  // API HELPER
  // --------------------------------------------------

  const request = useCallback(async (url, options = {}) => {
    const response = await fetch(`${API_URL}${url}`, {
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || data.success === false) {
      throw new Error(
        data.message || `Request failed with status ${response.status}`,
      );
    }

    return data;
  }, []);

  // --------------------------------------------------
  // LOAD GRN RECORDS
  // --------------------------------------------------

  const loadGRNs = useCallback(async () => {
    try {
      setLoading(true);

      const data = await request("/api/grn");

      setRecords((data.records || []).map((record) => normalizeGRN(record)));
    } catch (error) {
      console.error("GRN loading error:", error);
      notify(error.message || "Unable to load GRN records.", "error");
    } finally {
      setLoading(false);
    }
  }, [request, notify]);

  // --------------------------------------------------
  // LOAD ELIGIBLE PURCHASE ORDERS
  // --------------------------------------------------

  const loadPurchaseOrders = useCallback(async () => {
    try {
      setLoadingPO(true);

      const data = await request("/api/grn/eligible-pos");

      setPurchaseOrders(data.purchaseOrders || []);
    } catch (error) {
      console.error("Purchase Order loading error:", error);
      notify(error.message || "Unable to load Purchase Orders.", "error");
    } finally {
      setLoadingPO(false);
    }
  }, [request, notify]);

  // --------------------------------------------------
  // INITIAL LOAD
  // --------------------------------------------------

  const loadAllData = useCallback(async () => {
    await Promise.all([loadGRNs(), loadPurchaseOrders()]);
  }, [loadGRNs, loadPurchaseOrders]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // --------------------------------------------------
  // FILTER GRN RECORDS
  // --------------------------------------------------

  const filteredRecords = useMemo(() => {
    return records.filter((record) => {
      const term = search.toLowerCase().trim();

      const matchesSearch =
        record.grnNo.toLowerCase().includes(term) ||
        record.poNo.toLowerCase().includes(term) ||
        record.supplier.toLowerCase().includes(term) ||
        record.invoiceNo.toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === "All Status" || record.status === statusFilter;

      const matchesFrom = !fromDate || record.date >= fromDate;

      const matchesTo = !toDate || record.date <= toDate;

      return matchesSearch && matchesStatus && matchesFrom && matchesTo;
    });
  }, [records, search, statusFilter, fromDate, toDate]);

  // --------------------------------------------------
  // DASHBOARD STATISTICS
  // --------------------------------------------------

  const stats = useMemo(
    () => [
      {
        label: "Total GRNs",
        value: records.length,
        icon: ClipboardList,
        color: "blue",
      },
      {
        label: "Pending",
        value: records.filter(
          (record) =>
            record.status === "Pending" || record.status === "Under Inspection",
        ).length,
        icon: Clock3,
        color: "orange",
      },
      {
        label: "Accepted",
        value: records.filter((record) => record.status === "Accepted").length,
        icon: CheckCircle2,
        color: "green",
      },
      {
        label: "Rejected",
        value: records.filter((record) => record.status === "Rejected").length,
        icon: XCircle,
        color: "red",
      },
    ],
    [records],
  );

  // --------------------------------------------------
  // FORM CALCULATIONS
  // --------------------------------------------------

  const totalValue = useMemo(
    () =>
      form.items.reduce(
        (sum, item) =>
          sum + Number(item.accepted || 0) * Number(item.rate || 0),
        0,
      ),
    [form.items],
  );

  const totalOrdered = form.items.reduce(
    (sum, item) => sum + Number(item.ordered || 0),
    0,
  );

  const totalReceived = form.items.reduce(
    (sum, item) => sum + Number(item.received || 0),
    0,
  );

  const totalAccepted = form.items.reduce(
    (sum, item) => sum + Number(item.accepted || 0),
    0,
  );

  const totalRejectedDamaged = form.items.reduce(
    (sum, item) => sum + Number(item.damaged || 0) + Number(item.rejected || 0),
    0,
  );

  const totalPending = form.items.reduce(
    (sum, item) =>
      sum + Math.max(0, Number(item.ordered || 0) - Number(item.received || 0)),
    0,
  );

  // --------------------------------------------------
  // FORM FIELD UPDATE
  // --------------------------------------------------

  const setField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  // --------------------------------------------------
  // SELECT PURCHASE ORDER
  // --------------------------------------------------

  const selectPurchaseOrder = (poNo) => {
    const selectedPO = purchaseOrders.find((po) => po.poNo === poNo);

    if (!selectedPO) {
      setForm((previous) => ({
        ...previous,
        poNo: "",
        supplier: "",
        invoiceNo: "",
        invoiceDate: "",
        items: [],
      }));

      return;
    }

    setForm((previous) => ({
      ...previous,
      poNo: selectedPO.poNo,
      supplier: selectedPO.supplier,
      invoiceNo: "",
      invoiceDate: "",
      items: (selectedPO.items || []).map((item) => ({
        poItemId: item.poItemId,
        code: item.code || `ITEM-${item.poItemId}`,
        name: item.name,
        ordered: Number(item.remaining ?? item.ordered ?? 0),
        received: 0,
        accepted: 0,
        damaged: 0,
        rejected: 0,
        rate: Number(item.rate || 0),
        unit: item.unit || "Pieces",
      })),
    }));
  };

  // --------------------------------------------------
  // UPDATE ITEM QUANTITIES
  // --------------------------------------------------

  const updateItem = (index, field, value) => {
    const updatedItems = [...form.items];
    const item = { ...updatedItems[index] };

    const numberValue =
      value === "" ? "" : Math.max(0, Math.floor(Number(value) || 0));

    if (field === "received") {
      const maxQuantity = Number(item.ordered || 0);

      if (Number(numberValue) > maxQuantity) {
        notify(
          "Received quantity cannot exceed the remaining ordered quantity.",
          "error",
        );

        item.received = maxQuantity;
      } else {
        item.received = numberValue;
      }

      item.accepted = Math.min(
        Number(item.accepted || 0),
        Number(item.received || 0),
      );

      item.damaged = Math.min(
        Number(item.damaged || 0),
        Number(item.received || 0),
      );

      item.rejected = Math.min(
        Number(item.rejected || 0),
        Number(item.received || 0),
      );
    } else {
      item[field] = numberValue;
    }

    const received = Number(item.received || 0);
    const accepted = Number(item.accepted || 0);
    const damaged = Number(item.damaged || 0);
    const rejected = Number(item.rejected || 0);

    if (accepted + damaged + rejected > received) {
      notify(
        "Accepted + damaged + rejected cannot exceed received quantity.",
        "error",
      );

      item[field] = 0;
    }

    updatedItems[index] = item;

    setForm((previous) => ({
      ...previous,
      items: updatedItems,
    }));
  };

  // --------------------------------------------------
  // RESET FORM
  // --------------------------------------------------

  const resetForm = () => {
    setForm({
      ...emptyForm,
      date: new Date().toISOString().slice(0, 10),
    });

    setEditingId(null);
  };

  // --------------------------------------------------
  // CREATE NEW GRN
  // --------------------------------------------------

  const startNewGRN = async () => {
    resetForm();
    setShowForm(true);

    await loadPurchaseOrders();

    window.setTimeout(() => {
      document
        .getElementById("grn-form")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
  };

  // --------------------------------------------------
  // VALIDATE FORM
  // --------------------------------------------------

  const validateForm = (draft) => {
    if (!form.poNo) {
      notify("Please select a Purchase Order.", "error");
      return false;
    }

    if (!form.date) {
      notify("Please select the GRN date.", "error");
      return false;
    }

    if (!form.items.length) {
      notify("No Purchase Order items found.", "error");
      return false;
    }

    for (const item of form.items) {
      const received = Number(item.received || 0);
      const accepted = Number(item.accepted || 0);
      const damaged = Number(item.damaged || 0);
      const rejected = Number(item.rejected || 0);
      const ordered = Number(item.ordered || 0);

      if (
        received < 0 ||
        accepted < 0 ||
        damaged < 0 ||
        rejected < 0 ||
        !Number.isInteger(received) ||
        !Number.isInteger(accepted) ||
        !Number.isInteger(damaged) ||
        !Number.isInteger(rejected)
      ) {
        notify(
          `Enter valid whole-number quantities for ${item.name}.`,
          "error",
        );

        return false;
      }

      if (received > ordered) {
        notify(
          `Received quantity exceeds the available quantity for ${item.name}.`,
          "error",
        );

        return false;
      }

      if (accepted + damaged + rejected > received) {
        notify(`Quantity breakdown is invalid for ${item.name}.`, "error");

        return false;
      }
    }

    if (!draft && !form.items.some((item) => Number(item.received || 0) > 0)) {
      notify("Enter at least one received quantity before saving.", "error");

      return false;
    }

    return true;
  };

  // --------------------------------------------------
  // CREATE / UPDATE GRN
  // --------------------------------------------------

  const saveGRN = async (draft = false) => {
    if (!validateForm(draft)) return;

    const payload = {
      poNo: form.poNo,
      date: form.date,
      location: form.location,
      invoiceNo: form.invoiceNo,
      invoiceDate: form.invoiceDate || null,
      remarks: form.remarks,
      draft,
      items: form.items.map((item) => ({
        poItemId: item.poItemId,
        received: Number(item.received || 0),
        accepted: Number(item.accepted || 0),
        damaged: Number(item.damaged || 0),
        rejected: Number(item.rejected || 0),
      })),
    };

    try {
      setSaving(true);

      const isEditing = Boolean(editingId);

      const url = isEditing ? `/api/grn/${editingId}` : "/api/grn";

      const data = await request(url, {
        method: isEditing ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });

      notify(
        data.message ||
          (isEditing
            ? "GRN updated successfully."
            : "GRN created successfully."),
      );

      resetForm();
      setShowForm(false);

      await loadAllData();
    } catch (error) {
      console.error("Save GRN error:", error);

      notify(error.message || "Unable to save GRN.", "error");
    } finally {
      setSaving(false);
    }
  };

  // --------------------------------------------------
  // EDIT GRN
  // --------------------------------------------------

  const editGRN = async (record) => {
    try {
      setSaving(true);

      // Fetch the complete record from the backend.
      const data = await request(`/api/grn/${record.id}`);

      const selectedRecord = normalizeGRN(data.record || record);

      setForm({
        grnNo: selectedRecord.grnNo,
        date: selectedRecord.date,
        poNo: selectedRecord.poNo,
        supplier: selectedRecord.supplier,
        invoiceNo: selectedRecord.invoiceNo,
        invoiceDate:
          selectedRecord.invoiceDate === "—" ? "" : selectedRecord.invoiceDate,
        location: selectedRecord.location,
        remarks: selectedRecord.remarks,
        items: selectedRecord.items,
      });

      setEditingId(selectedRecord.id);
      setShowForm(true);
      setViewRecord(null);

      window.setTimeout(() => {
        document
          .getElementById("grn-form")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (error) {
      console.error("Edit GRN error:", error);

      notify(error.message || "Unable to load GRN details.", "error");
    } finally {
      setSaving(false);
    }
  };

  // --------------------------------------------------
  // DELETE GRN
  // --------------------------------------------------

  const confirmDelete = async () => {
    if (!deleteRecord?.id) return;

    try {
      setSaving(true);

      const data = await request(`/api/grn/${deleteRecord.id}`, {
        method: "DELETE",
      });

      setDeleteRecord(null);

      notify(data.message || "GRN deleted successfully.");

      await loadAllData();
    } catch (error) {
      console.error("Delete GRN error:", error);

      notify(error.message || "Unable to delete GRN.", "error");
    } finally {
      setSaving(false);
    }
  };

  // --------------------------------------------------
  // RESET FILTERS
  // --------------------------------------------------

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("All Status");
    setFromDate("");
    setToDate("");
  };

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <div className="grn-page">
      {/* PAGE HEADER */}
      <div className="grn-top-heading">
        <div className="grn-heading-left">
          <div className="grn-heading-icon">
            <PackageCheck size={27} />
          </div>

          <div>
            <h1>Goods Receipt Note (GRN)</h1>

            <p>
              Record and verify goods received from suppliers against Purchase
              Orders.
            </p>
          </div>
        </div>

        <button
          className="grn-primary-btn"
          onClick={startNewGRN}
          disabled={saving}>
          <Plus size={18} />
          Create GRN
        </button>
      </div>

      {/* DASHBOARD STATISTICS */}
      <div className="grn-stats-grid">
        {stats.map((stat, index) => {
          const Icon = stat.icon;

          return (
            <motion.div
              className={`grn-stat-card ${stat.color}`}
              key={stat.label}
              animate={{ y: [0, -5, 0] }}
              transition={{
                duration: 3 + index * 0.3,
                repeat: Infinity,
                ease: "easeInOut",
              }}>
              <div className="grn-stat-icon">
                <Icon size={25} />
              </div>

              <div>
                <span>{stat.label}</span>

                <strong>{String(stat.value).padStart(2, "0")}</strong>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* GRN LIST */}
      <section className="grn-panel">
        <div className="grn-panel-heading">
          <h2>
            <ClipboardList size={20} />
            GRN List
          </h2>

          <div className="grn-filter-row">
            <label className="grn-date-filter">
              <CalendarDays size={16} />

              <input
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
              />
            </label>

            <label className="grn-date-filter">
              <CalendarDays size={16} />

              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(event) => setToDate(event.target.value)}
              />
            </label>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}>
              <option>All Status</option>
              <option>Accepted</option>
              <option>Partial</option>
              <option>Pending</option>
              <option>Under Inspection</option>
              <option>Rejected</option>
            </select>
          </div>
        </div>

        <div className="grn-search-row">
          <div className="grn-search-box">
            <Search size={18} />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search GRN No, PO No, Supplier or Invoice..."
            />
          </div>

          <button className="grn-outline-btn" onClick={resetFilters}>
            <RotateCcw size={16} />
            Reset Filters
          </button>

          <button
            className="grn-outline-btn"
            onClick={loadAllData}
            disabled={loading}>
            <RefreshCw size={16} className={loading ? "grn-spin" : ""} />
            Refresh
          </button>
        </div>

        <div className="grn-table-wrap">
          <table className="grn-table">
            <thead>
              <tr>
                <th>S.No</th>
                <th>GRN No</th>
                <th>GRN Date</th>
                <th>PO No</th>
                <th>Supplier</th>
                <th>Invoice No</th>
                <th>Received Value (₹)</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {loading && records.length === 0 && (
                <tr>
                  <td colSpan="9" className="grn-empty">
                    Loading GRN records...
                  </td>
                </tr>
              )}

              {!loading &&
                filteredRecords.map((record, index) => {
                  const value = record.items.reduce(
                    (sum, item) =>
                      sum + Number(item.accepted || 0) * Number(item.rate || 0),
                    0,
                  );

                  return (
                    <tr key={record.id}>
                      <td>{index + 1}</td>

                      <td>
                        <button
                          className="grn-link-btn"
                          onClick={() => setViewRecord(record)}>
                          {record.grnNo}
                        </button>
                      </td>

                      <td>{record.date}</td>

                      <td>{record.poNo}</td>

                      <td>{record.supplier}</td>

                      <td>{record.invoiceNo || "—"}</td>

                      <td>{money(value)}</td>

                      <td>
                        <span
                          className={`grn-status ${record.status
                            .toLowerCase()
                            .replaceAll(" ", "-")}`}>
                          {record.status}
                        </span>
                      </td>

                      <td>
                        <div className="grn-action-buttons">
                          <button
                            title="View"
                            onClick={() => setViewRecord(record)}>
                            <Eye size={17} />
                          </button>

                          <button
                            title="Edit"
                            onClick={() => editGRN(record)}
                            disabled={saving}>
                            <Pencil size={17} />
                          </button>

                          <button
                            title="Delete"
                            onClick={() => setDeleteRecord(record)}
                            disabled={saving}>
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

              {!loading && filteredRecords.length === 0 && (
                <tr>
                  <td colSpan="9" className="grn-empty">
                    No GRN records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="grn-table-footer">
          Showing {filteredRecords.length} of {records.length} GRN records
        </div>
      </section>

      {/* CREATE / EDIT GRN FORM */}
      {showForm && (
        <section className="grn-panel grn-form-panel" id="grn-form">
          <div className="grn-form-title">
            <h2>
              <FileText size={21} />

              {editingId
                ? "Edit Goods Receipt Note"
                : "Create Goods Receipt Note (GRN)"}
            </h2>

            <button
              className="grn-close-form"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}>
              <X size={19} />
            </button>
          </div>

          <div className="grn-form-grid">
            <div className="grn-field">
              <label>GRN No</label>

              <input value={form.grnNo || "Auto-generated"} readOnly />
            </div>

            <div className="grn-field">
              <label>
                GRN Date <b>*</b>
              </label>

              <input
                type="date"
                value={form.date}
                onChange={(event) => setField("date", event.target.value)}
              />
            </div>

            <div className="grn-field">
              <label>
                Receipt Location <b>*</b>
              </label>

              <select
                value={form.location}
                onChange={(event) => setField("location", event.target.value)}>
                <option>Main Store</option>
                <option>Warehouse</option>
                <option>Branch Store</option>
              </select>
            </div>

            <div className="grn-field">
              <label>
                Purchase Order No <b>*</b>
              </label>

              <select
                value={form.poNo}
                onChange={(event) => selectPurchaseOrder(event.target.value)}
                disabled={Boolean(editingId) || loadingPO}>
                <option value="">
                  {loadingPO
                    ? "Loading Purchase Orders..."
                    : "Select Purchase Order"}
                </option>

                {purchaseOrders.map((po) => (
                  <option key={po.id} value={po.poNo}>
                    {po.poNo} — {po.supplier}
                  </option>
                ))}

                {editingId && form.poNo && (
                  <option value={form.poNo}>
                    {form.poNo} — {form.supplier}
                  </option>
                )}
              </select>
            </div>

            <div className="grn-field">
              <label>
                Supplier <b>*</b>
              </label>

              <input
                value={form.supplier}
                readOnly
                placeholder="Auto-filled from PO"
              />
            </div>

            <div className="grn-field">
              <label>Supplier Invoice No</label>

              <input
                value={form.invoiceNo}
                onChange={(event) => setField("invoiceNo", event.target.value)}
                placeholder="Enter invoice number"
              />
            </div>

            <div className="grn-field">
              <label>Invoice Date</label>

              <input
                type="date"
                value={form.invoiceDate}
                onChange={(event) =>
                  setField("invoiceDate", event.target.value)
                }
              />
            </div>

            <div className="grn-field grn-remarks-field">
              <label>Remarks</label>

              <textarea
                value={form.remarks}
                onChange={(event) => setField("remarks", event.target.value)}
                placeholder="Enter delivery or inspection remarks..."
              />
            </div>
          </div>

          {/* ITEM DETAILS */}
          <div className="grn-items-heading">
            <div>
              <h3>Received Item Details</h3>

              <p>Enter the actual quantities received and inspected.</p>
            </div>

            <span>{form.items.length} Item(s)</span>
          </div>

          <div className="grn-table-wrap">
            <table className="grn-table grn-items-table">
              <thead>
                <tr>
                  <th>S.No</th>
                  <th>Item Code</th>
                  <th>Item Name</th>
                  <th>Remaining Qty</th>
                  <th>Received Qty *</th>
                  <th>Accepted Qty *</th>
                  <th>Damaged Qty</th>
                  <th>Rejected Qty</th>
                  <th>Rate (₹)</th>
                  <th>Amount (₹)</th>
                </tr>
              </thead>

              <tbody>
                {form.items.map((item, index) => (
                  <tr key={item.poItemId || item.code}>
                    <td>{index + 1}</td>

                    <td>{item.code}</td>

                    <td>{item.name}</td>

                    <td>{item.ordered}</td>

                    {["received", "accepted", "damaged", "rejected"].map(
                      (field) => (
                        <td key={field}>
                          <input
                            className="grn-qty-input"
                            type="number"
                            min="0"
                            step="1"
                            max={
                              field === "received"
                                ? item.ordered
                                : item.received
                            }
                            value={item[field]}
                            onChange={(event) =>
                              updateItem(index, field, event.target.value)
                            }
                          />
                        </td>
                      ),
                    )}

                    <td>{money(item.rate)}</td>

                    <td>
                      {money(
                        Number(item.accepted || 0) * Number(item.rate || 0),
                      )}
                    </td>
                  </tr>
                ))}

                {form.items.length === 0 && (
                  <tr>
                    <td colSpan="10" className="grn-empty">
                      {loadingPO
                        ? "Loading Purchase Order items..."
                        : "Select an eligible Purchase Order to load its items."}
                    </td>
                  </tr>
                )}
              </tbody>

              {form.items.length > 0 && (
                <tfoot>
                  <tr>
                    <td colSpan="9">Accepted Goods Total</td>

                    <td>₹ {money(totalValue)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* QUANTITY SUMMARY */}
          {form.items.length > 0 && (
            <div className="grn-quantity-summary">
              <div>
                <span>Total Ordered / Remaining</span>
                <strong>{totalOrdered}</strong>
              </div>

              <div>
                <span>Total Received</span>
                <strong>{totalReceived}</strong>
              </div>

              <div>
                <span>Total Accepted</span>
                <strong className="green-text">{totalAccepted}</strong>
              </div>

              <div>
                <span>Damaged / Rejected</span>
                <strong className="red-text">{totalRejectedDamaged}</strong>
              </div>

              <div>
                <span>Pending Quantity</span>
                <strong>{totalPending}</strong>
              </div>
            </div>
          )}

          {/* FORM ACTIONS */}
          <div className="grn-form-actions">
            <button
              className="grn-outline-btn"
              onClick={resetForm}
              disabled={saving}>
              Clear
            </button>

            <button
              className="grn-draft-btn"
              onClick={() => saveGRN(true)}
              disabled={saving}>
              <Save size={16} />
              Save as Draft
            </button>

            <button
              className="grn-primary-btn"
              onClick={() => saveGRN(false)}
              disabled={saving}>
              <Save size={17} />
              {saving ? "Saving..." : editingId ? "Update GRN" : "Save GRN"}
            </button>
          </div>
        </section>
      )}

      {/* VIEW GRN MODAL */}
      <AnimatePresence>
        {viewRecord && (
          <div
            className="grn-modal-backdrop"
            onClick={() => setViewRecord(null)}>
            <motion.div
              className="grn-modal"
              onClick={(event) => event.stopPropagation()}
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}>
              <div className="grn-modal-header">
                <div>
                  <h3>GRN Details</h3>
                  <p>{viewRecord.grnNo}</p>
                </div>

                <button onClick={() => setViewRecord(null)}>
                  <X />
                </button>
              </div>

              <div className="grn-detail-grid">
                <div>
                  <span>Purchase Order</span>
                  <strong>{viewRecord.poNo}</strong>
                </div>

                <div>
                  <span>Supplier</span>
                  <strong>{viewRecord.supplier}</strong>
                </div>

                <div>
                  <span>GRN Date</span>
                  <strong>{viewRecord.date}</strong>
                </div>

                <div>
                  <span>Invoice No</span>
                  <strong>{viewRecord.invoiceNo || "—"}</strong>
                </div>

                <div>
                  <span>Receipt Location</span>
                  <strong>{viewRecord.location}</strong>
                </div>

                <div>
                  <span>Status</span>
                  <strong>{viewRecord.status}</strong>
                </div>

                <div>
                  <span>Invoice Date</span>
                  <strong>{viewRecord.invoiceDate || "—"}</strong>
                </div>

                <div>
                  <span>Remarks</span>
                  <strong>{viewRecord.remarks || "—"}</strong>
                </div>
              </div>

              <div className="grn-table-wrap">
                <table className="grn-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Ordered</th>
                      <th>Received</th>
                      <th>Accepted</th>
                      <th>Damaged</th>
                      <th>Rejected</th>
                    </tr>
                  </thead>

                  <tbody>
                    {viewRecord.items.map((item) => (
                      <tr key={item.poItemId || item.code}>
                        <td>{item.name}</td>
                        <td>{item.ordered}</td>
                        <td>{item.received}</td>
                        <td>{item.accepted}</td>
                        <td>{item.damaged}</td>
                        <td>{item.rejected}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grn-modal-footer">
                <button
                  className="grn-outline-btn"
                  onClick={() => editGRN(viewRecord)}>
                  <Pencil size={16} />
                  Edit
                </button>

                <button
                  className="grn-primary-btn"
                  onClick={() => setViewRecord(null)}>
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DELETE CONFIRMATION */}
      <AnimatePresence>
        {deleteRecord && (
          <div
            className="grn-modal-backdrop"
            onClick={() => setDeleteRecord(null)}>
            <motion.div
              className="grn-confirm-modal"
              onClick={(event) => event.stopPropagation()}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}>
              <div className="grn-delete-icon">
                <Trash2 size={25} />
              </div>

              <h3>Delete GRN?</h3>

              <p>
                Are you sure you want to delete{" "}
                <strong>{deleteRecord.grnNo}</strong>? This action cannot be
                undone.
              </p>

              <div className="grn-confirm-actions">
                <button
                  className="grn-outline-btn"
                  onClick={() => setDeleteRecord(null)}
                  disabled={saving}>
                  Cancel
                </button>

                <button
                  className="grn-delete-btn"
                  onClick={confirmDelete}
                  disabled={saving}>
                  {saving ? "Deleting..." : "Delete GRN"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* NOTIFICATION */}
      <AnimatePresence>
        {toast && (
          <motion.div
            className="grn-toast"
            style={
              toastType === "error" ? { background: "#b42336" } : undefined
            }
            initial={{ opacity: 0, y: -15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}>
            {toastType === "error" ? (
              <XCircle size={19} />
            ) : (
              <CheckCircle2 size={19} />
            )}

            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}


