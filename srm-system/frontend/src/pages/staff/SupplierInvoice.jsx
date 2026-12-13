import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  FileText,
  Plus,
  Search,
  CalendarDays,
  Eye,
  Pencil,
  Trash2,
  Save,
  RotateCcw,
  X,
  CheckCircle2,
  Clock3,
  AlertCircle,
  Receipt,
} from "lucide-react";
import "./SupplierInvoice.css";

const API_BASE = import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com";
const API = `${API_BASE}/api/supplier-invoices`;

const emptyForm = {
  invoiceNo: "",
  date: new Date().toISOString().slice(0, 10),
  dueDate: "",
  poId: "",
  poNo: "",
  grnId: "",
  grnNo: "",
  supplierId: "",
  supplier: "",
  gstType: "Intra-State",
  gstRate: 18,
  discount: 0,
  remarks: "",
  items: [],
};

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const statusLabel = (status) => {
  if (status === "Unpaid") return "Pending";
  return status || "Pending";
};

export default function SupplierInvoice() {
  const [invoices, setInvoices] = useState([]);
  const [options, setOptions] = useState([]);
  const [form, setForm] = useState(emptyForm);

  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [viewInvoice, setViewInvoice] = useState(null);
  const [deleteInvoice, setDeleteInvoice] = useState(null);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  // --------------------------------------------------
  // API HELPER
  // --------------------------------------------------

  const apiRequest = async (url, options = {}) => {
    const response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok || result.success === false) {
      throw new Error(result.message || "Request failed.");
    }

    return result;
  };

  // --------------------------------------------------
  // LOAD INVOICES AND PO/GRN OPTIONS
  // --------------------------------------------------

  const loadInvoices = async () => {
    const result = await apiRequest(API);
    setInvoices(result.data || []);
  };

  const loadOptions = async () => {
    const result = await apiRequest(`${API}/options`);
    setOptions(result.data || []);
  };

  const loadPageData = async () => {
    setLoading(true);
    setError("");

    try {
      await Promise.all([loadInvoices(), loadOptions()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPageData();
  }, []);

  // --------------------------------------------------
  // NOTIFICATION
  // --------------------------------------------------

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3000);
  };

  const setField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  // --------------------------------------------------
  // PURCHASE ORDER OPTIONS
  // --------------------------------------------------

  const purchaseOrders = useMemo(() => {
    const map = new Map();

    options.forEach((option) => {
      if (!map.has(String(option.poId))) {
        map.set(String(option.poId), {
          poId: option.poId,
          poNo: option.poNo,
          supplierId: option.supplierId,
          supplier: option.supplier,
        });
      }
    });

    return Array.from(map.values());
  }, [options]);

  const availableGRNs = options.filter(
    (option) => String(option.poId) === String(form.poId),
  );

  // --------------------------------------------------
  // SELECT PURCHASE ORDER
  // --------------------------------------------------

  const selectPO = (poId) => {
    const po = purchaseOrders.find(
      (item) => String(item.poId) === String(poId),
    );

    setForm((previous) => ({
      ...previous,
      poId: po ? String(po.poId) : "",
      poNo: po?.poNo || "",
      supplierId: po ? String(po.supplierId) : "",
      supplier: po?.supplier || "",
      grnId: "",
      grnNo: "",
      items: [],
    }));
  };

  // --------------------------------------------------
  // SELECT GRN AND LOAD ACCEPTED ITEMS
  // --------------------------------------------------

  const selectGRN = async (grnId) => {
    const grn = options.find((item) => String(item.grnId) === String(grnId));

    if (!grn) {
      setForm((previous) => ({
        ...previous,
        grnId: "",
        grnNo: "",
        items: [],
      }));
      return;
    }

    setForm((previous) => ({
      ...previous,
      grnId: String(grn.grnId),
      grnNo: grn.grnNo,
      items: [],
    }));

    try {
      const result = await apiRequest(`${API}/grn/${grn.grnId}/items`);

      const items = (result.data || [])
        .filter((item) => Number(item.remaining) > 0)
        .map((item) => ({
          grnItemId: item.grnItemId,
          poItemId: item.poItemId,
          code: item.code,
          name: item.name,
          accepted: Number(item.accepted),
          invoiced: Number(item.invoiced),
          remaining: Number(item.remaining),
          quantity: Number(item.remaining),
          rate: Number(item.rate),
          unit: item.unit,
        }));

      setForm((previous) => ({
        ...previous,
        items,
      }));

      if (!items.length) {
        notify("No uninvoiced accepted quantities are available in this GRN.");
      }
    } catch (err) {
      notify(err.message);
    }
  };

  // --------------------------------------------------
  // UPDATE ITEM
  // --------------------------------------------------

  const updateItem = (index, field, value) => {
    setForm((previous) => {
      const updatedItems = [...previous.items];
      const item = { ...updatedItems[index] };

      if (field === "quantity") {
        const quantity = Math.max(0, Number(value || 0));
        item.quantity = Math.min(quantity, item.remaining);
      }

      if (field === "rate") {
        item.rate = Math.max(0, Number(value || 0));
      }

      updatedItems[index] = item;

      return {
        ...previous,
        items: updatedItems,
      };
    });
  };

  // --------------------------------------------------
  // TOTAL CALCULATION
  // --------------------------------------------------

  const totals = useMemo(() => {
    const subtotal = form.items.reduce(
      (sum, item) => sum + Number(item.quantity || 0) * Number(item.rate || 0),
      0,
    );

    const discount = Math.min(Number(form.discount || 0), subtotal);

    const taxable = Math.max(0, subtotal - discount);
    const gst = (taxable * Number(form.gstRate || 0)) / 100;

    const cgst = form.gstType === "Intra-State" ? gst / 2 : 0;
    const sgst = form.gstType === "Intra-State" ? gst / 2 : 0;
    const igst = form.gstType === "Inter-State" ? gst : 0;

    const grandTotal = taxable + cgst + sgst + igst;

    return {
      subtotal,
      discount,
      taxable,
      cgst,
      sgst,
      igst,
      grandTotal,
    };
  }, [form]);

  // --------------------------------------------------
  // FILTER INVOICES
  // --------------------------------------------------

  const filteredInvoices = invoices.filter((invoice) => {
    const term = search.toLowerCase();

    const matchesSearch = [
      invoice.invoiceNo,
      invoice.supplier,
      invoice.poNo,
      invoice.grnNo,
    ].some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(term),
    );

    const status = statusLabel(invoice.status);

    return (
      matchesSearch &&
      (statusFilter === "All Status" || status === statusFilter) &&
      (!fromDate || invoice.date >= fromDate) &&
      (!toDate || invoice.date <= toDate)
    );
  });

  // --------------------------------------------------
  // DASHBOARD COUNTS
  // --------------------------------------------------

  const stats = [
    {
      label: "Total Invoices",
      value: invoices.length,
      icon: FileText,
      color: "blue",
    },
    {
      label: "Pending",
      value: invoices.filter((item) => statusLabel(item.status) === "Pending")
        .length,
      icon: Clock3,
      color: "orange",
    },
    {
      label: "Paid",
      value: invoices.filter((item) => statusLabel(item.status) === "Paid")
        .length,
      icon: CheckCircle2,
      color: "green",
    },
    {
      label: "Partially Paid",
      value: invoices.filter(
        (item) => statusLabel(item.status) === "Partially Paid",
      ).length,
      icon: AlertCircle,
      color: "purple",
    },
  ];

  // --------------------------------------------------
  // RESET FORM
  // --------------------------------------------------

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  // --------------------------------------------------
  // CREATE / UPDATE INVOICE
  // --------------------------------------------------

  const saveInvoice = async () => {
    if (!form.invoiceNo.trim()) {
      return notify("Enter supplier invoice number.");
    }

    if (!form.date || !form.poId || !form.grnId) {
      return notify("Select invoice date, Purchase Order and GRN.");
    }

    if (!form.items.length) {
      return notify("No uninvoiced accepted GRN items found.");
    }

    if (
      form.items.some(
        (item) =>
          Number(item.quantity) <= 0 ||
          Number(item.quantity) > Number(item.remaining),
      )
    ) {
      return notify("Enter valid invoice quantities.");
    }

    const payload = {
      invoiceNo: form.invoiceNo.trim(),
      date: form.date,
      dueDate: form.dueDate || null,
      poId: Number(form.poId),
      grnId: Number(form.grnId),
      supplierId: Number(form.supplierId),
      gstType: form.gstType,
      gstRate: Number(form.gstRate),
      discount: Number(form.discount || 0),
      remarks: form.remarks,
      items: form.items.map((item) => ({
        grnItemId: Number(item.grnItemId),
        quantity: Number(item.quantity),
        unitPrice: Number(item.rate),
      })),
    };

    setSaving(true);

    try {
      if (editingId) {
        await apiRequest(`${API}/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });

        notify("Supplier invoice updated successfully.");
      } else {
        await apiRequest(API, {
          method: "POST",
          body: JSON.stringify(payload),
        });

        notify("Supplier invoice created successfully.");
      }

      await loadInvoices();
      await loadOptions();

      resetForm();
      setShowForm(false);
    } catch (err) {
      notify(err.message);
    } finally {
      setSaving(false);
    }
  };

  // --------------------------------------------------
  // EDIT INVOICE
  // --------------------------------------------------

  const editInvoice = async (invoice) => {
    try {
      const result = await apiRequest(`${API}/grn/${invoice.grnId}/items`);

      const availableItems = result.data || [];

      const items = invoice.items.map((oldItem) => {
        const current = availableItems.find(
          (item) => Number(item.grnItemId) === Number(oldItem.grnItemId),
        );

        const otherInvoiced = current
          ? Number(current.invoiced) - Number(oldItem.quantity)
          : 0;

        const remaining = current
          ? Number(current.accepted) - otherInvoiced
          : Number(oldItem.accepted);

        return {
          grnItemId: oldItem.grnItemId,
          poItemId: oldItem.poItemId,
          code: oldItem.code,
          name: oldItem.name,
          accepted: Number(oldItem.accepted),
          remaining: Math.max(0, remaining),
          quantity: Number(oldItem.quantity),
          rate: Number(oldItem.rate),
          unit: oldItem.unit,
        };
      });

      setForm({
        invoiceNo: invoice.invoiceNo,
        date: invoice.date,
        dueDate: invoice.dueDate || "",
        poId: String(invoice.poId),
        poNo: invoice.poNo,
        grnId: String(invoice.grnId),
        grnNo: invoice.grnNo,
        supplierId: String(invoice.supplierId),
        supplier: invoice.supplier,
        gstType: invoice.gstType,
        gstRate: invoice.gstRate,
        discount: invoice.discount,
        remarks: invoice.remarks || "",
        items,
      });

      setEditingId(invoice.id);
      setShowForm(true);

      document
        .getElementById("supplier-invoice-form")
        ?.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      notify(err.message);
    }
  };

  // --------------------------------------------------
  // DELETE INVOICE
  // --------------------------------------------------

  const removeInvoice = async () => {
    if (!deleteInvoice) return;

    try {
      await apiRequest(`${API}/${deleteInvoice.id}`, {
        method: "DELETE",
      });

      setInvoices((previous) =>
        previous.filter((item) => item.id !== deleteInvoice.id),
      );

      setDeleteInvoice(null);
      notify("Supplier invoice deleted successfully.");
    } catch (err) {
      notify(err.message);
    }
  };

  // --------------------------------------------------
  // VIEW DETAILS
  // --------------------------------------------------

  const calculateInvoice = (invoice) => ({
    subtotal: Number(invoice.subtotal || 0),
    total: Number(invoice.grandTotal || 0),
    paid: Number(invoice.amountPaid || 0),
    balance: Number(invoice.balanceDue || 0),
  });

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <div className="si-page">
      <div className="si-heading">
        <div className="si-heading-left">
          <div className="si-heading-icon">
            <Receipt size={27} />
          </div>
          <div>
            <h1>Supplier Invoice</h1>
            <p>
              Record, verify and manage supplier invoices against Purchase
              Orders and GRNs.
            </p>
          </div>
        </div>

        <button
          className="si-primary-btn"
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}>
          <Plus size={18} /> Create Invoice
        </button>
      </div>

      {error && (
        <div className="si-error">
          {error}
          <button onClick={loadPageData}>Retry</button>
        </div>
      )}

      <div className="si-stats">
        {stats.map((stat, index) => {
          const Icon = stat.icon;

          return (
            <motion.div
              className={`si-stat-card ${stat.color}`}
              key={stat.label}
              animate={{ y: [0, -5, 0] }}
              transition={{
                duration: 3 + index * 0.3,
                repeat: Infinity,
                ease: "easeInOut",
              }}>
              <div className="si-stat-icon">
                <Icon size={24} />
              </div>
              <div>
                <span>{stat.label}</span>
                <strong>{String(stat.value).padStart(2, "0")}</strong>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* INVOICE LIST */}

      <section className="si-panel">
        <div className="si-list-heading">
          <h2>
            <FileText size={20} /> Supplier Invoice List
          </h2>

          <div className="si-filters">
            <label>
              <CalendarDays size={15} />
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </label>

            <label>
              <CalendarDays size={15} />
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </label>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}>
              <option>All Status</option>
              <option>Paid</option>
              <option>Pending</option>
              <option>Partially Paid</option>
            </select>
          </div>
        </div>

        <div className="si-search-row">
          <div className="si-search">
            <Search size={18} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice, supplier, PO or GRN..."
            />
          </div>

          <button
            className="si-outline-btn"
            onClick={() => {
              setSearch("");
              setStatusFilter("All Status");
              setFromDate("");
              setToDate("");
            }}>
            <RotateCcw size={15} /> Reset Filters
          </button>
        </div>

        <div className="si-table-wrap">
          <table className="si-table">
            <thead>
              <tr>
                <th>S.No</th>
                <th>Invoice No</th>
                <th>Invoice Date</th>
                <th>PO No</th>
                <th>GRN No</th>
                <th>Supplier</th>
                <th>Invoice Amount (₹)</th>
                <th>Balance (₹)</th>
                <th>Payment Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="10" className="si-empty">
                    Loading supplier invoices...
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((invoice, index) => {
                  const amount = calculateInvoice(invoice);
                  const status = statusLabel(invoice.status);

                  return (
                    <tr key={invoice.id}>
                      <td>{index + 1}</td>
                      <td>
                        <button
                          className="si-link"
                          onClick={() => setViewInvoice(invoice)}>
                          {invoice.invoiceNo}
                        </button>
                      </td>
                      <td>{invoice.date}</td>
                      <td>{invoice.poNo}</td>
                      <td>{invoice.grnNo}</td>
                      <td>{invoice.supplier}</td>
                      <td>{money(amount.total)}</td>
                      <td>{money(amount.balance)}</td>
                      <td>
                        <span
                          className={`si-status ${status.toLowerCase().replaceAll(" ", "-")}`}>
                          {status}
                        </span>
                      </td>
                      <td>
                        <div className="si-actions">
                          <button
                            title="View"
                            onClick={() => setViewInvoice(invoice)}>
                            <Eye size={17} />
                          </button>
                          <button
                            title="Edit"
                            onClick={() => editInvoice(invoice)}>
                            <Pencil size={17} />
                          </button>
                          <button
                            title="Delete"
                            onClick={() => setDeleteInvoice(invoice)}>
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}

              {!loading && filteredInvoices.length === 0 && (
                <tr>
                  <td colSpan="10" className="si-empty">
                    No supplier invoices found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="si-footer">
          Showing {filteredInvoices.length} of {invoices.length} invoices
        </div>
      </section>

      {/* CREATE / EDIT FORM */}

      {showForm && (
        <section className="si-panel si-form-panel" id="supplier-invoice-form">
          <div className="si-form-heading">
            <h2>
              <FileText size={21} />
              {editingId ? "Edit Supplier Invoice" : "Create Supplier Invoice"}
            </h2>

            <button
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}>
              <X size={19} />
            </button>
          </div>

          <div className="si-form-grid">
            <div className="si-field">
              <label>Supplier Invoice No *</label>
              <input
                value={form.invoiceNo}
                onChange={(e) => setField("invoiceNo", e.target.value)}
                placeholder="Enter supplier invoice number"
              />
            </div>

            <div className="si-field">
              <label>Invoice Date *</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setField("date", e.target.value)}
              />
            </div>

            <div className="si-field">
              <label>Due Date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setField("dueDate", e.target.value)}
              />
            </div>

            <div className="si-field">
              <label>Purchase Order No *</label>
              <select
                value={form.poId}
                disabled={Boolean(editingId)}
                onChange={(e) => selectPO(e.target.value)}>
                <option value="">Select Purchase Order</option>
                {purchaseOrders.map((po) => (
                  <option key={po.poId} value={po.poId}>
                    {po.poNo}
                  </option>
                ))}
              </select>
            </div>

            <div className="si-field">
              <label>GRN No *</label>
              <select
                value={form.grnId}
                disabled={!form.poId || Boolean(editingId)}
                onChange={(e) => selectGRN(e.target.value)}>
                <option value="">Select GRN</option>
                {availableGRNs.map((grn) => (
                  <option key={grn.grnId} value={grn.grnId}>
                    {grn.grnNo}
                  </option>
                ))}
              </select>
            </div>

            <div className="si-field">
              <label>Supplier</label>
              <input value={form.supplier} readOnly />
            </div>

            <div className="si-field">
              <label>GST Type</label>
              <select
                value={form.gstType}
                onChange={(e) => setField("gstType", e.target.value)}>
                <option>Intra-State</option>
                <option>Inter-State</option>
              </select>
            </div>

            <div className="si-field">
              <label>GST Rate</label>
              <select
                value={form.gstRate}
                onChange={(e) => setField("gstRate", Number(e.target.value))}>
                <option value="0">0%</option>
                <option value="5">5%</option>
                <option value="12">12%</option>
                <option value="18">18%</option>
                <option value="28">28%</option>
              </select>
            </div>

            <div className="si-field">
              <label>Discount (₹)</label>
              <input
                type="number"
                min="0"
                value={form.discount}
                onChange={(e) =>
                  setField("discount", Math.max(0, Number(e.target.value)))
                }
              />
            </div>
          </div>

          <div className="si-section-title">
            <div>
              <h3>Invoice Item Details</h3>
              <p>
                Items and accepted quantities are loaded from the selected GRN.
              </p>
            </div>
            <span>{form.items.length} Item(s)</span>
          </div>

          <div className="si-table-wrap">
            <table className="si-table si-item-table">
              <thead>
                <tr>
                  <th>S.No</th>
                  <th>Item Code</th>
                  <th>Item Name</th>
                  <th>GRN Accepted Qty</th>
                  <th>Available Qty</th>
                  <th>Invoice Qty *</th>
                  <th>Rate (₹)</th>
                  <th>Amount (₹)</th>
                </tr>
              </thead>

              <tbody>
                {form.items.map((item, index) => (
                  <tr key={item.grnItemId}>
                    <td>{index + 1}</td>
                    <td>{item.code}</td>
                    <td>{item.name}</td>
                    <td>{item.accepted}</td>
                    <td>{item.remaining}</td>
                    <td>
                      <input
                        className="si-qty-input"
                        type="number"
                        min="0"
                        max={item.remaining}
                        value={item.quantity}
                        onChange={(e) =>
                          updateItem(index, "quantity", e.target.value)
                        }
                      />
                    </td>
                    <td>
                      <input
                        className="si-qty-input"
                        type="number"
                        min="0"
                        value={item.rate}
                        onChange={(e) =>
                          updateItem(index, "rate", e.target.value)
                        }
                      />
                    </td>
                    <td>{money(Number(item.quantity) * Number(item.rate))}</td>
                  </tr>
                ))}

                {!form.items.length && (
                  <tr>
                    <td colSpan="8" className="si-empty">
                      Select a Purchase Order and GRN to load accepted items.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="si-bottom-grid">
            <div className="si-field si-remarks">
              <label>Remarks</label>
              <textarea
                value={form.remarks}
                onChange={(e) => setField("remarks", e.target.value)}
                placeholder="Enter invoice remarks..."
              />
            </div>

            <div className="si-calculation">
              <div>
                <span>Subtotal</span>
                <strong>₹ {money(totals.subtotal)}</strong>
              </div>
              <div>
                <span>Discount</span>
                <strong>− ₹ {money(totals.discount)}</strong>
              </div>
              <div>
                <span>Taxable Amount</span>
                <strong>₹ {money(totals.taxable)}</strong>
              </div>

              {form.gstType === "Intra-State" ? (
                <>
                  <div>
                    <span>CGST ({form.gstRate / 2}%)</span>
                    <strong>₹ {money(totals.cgst)}</strong>
                  </div>
                  <div>
                    <span>SGST ({form.gstRate / 2}%)</span>
                    <strong>₹ {money(totals.sgst)}</strong>
                  </div>
                </>
              ) : (
                <div>
                  <span>IGST ({form.gstRate}%)</span>
                  <strong>₹ {money(totals.igst)}</strong>
                </div>
              )}

              <div className="si-grand-total">
                <span>Grand Total</span>
                <strong>₹ {money(totals.grandTotal)}</strong>
              </div>

              <div className="si-balance">
                <span>Balance Due</span>
                <strong>₹ {money(totals.grandTotal)}</strong>
              </div>

              <small>Payments will be recorded separately in Accounts.</small>
            </div>
          </div>

          <div className="si-form-actions">
            <button
              className="si-outline-btn"
              onClick={resetForm}
              disabled={saving}>
              Clear
            </button>

            <button
              className="si-primary-btn"
              onClick={saveInvoice}
              disabled={saving}>
              <Save size={17} />
              {saving ? "Saving..." : "Save Invoice"}
            </button>
          </div>
        </section>
      )}

      {/* VIEW MODAL */}

      <AnimatePresence>
        {viewInvoice && (
          <div className="si-backdrop" onClick={() => setViewInvoice(null)}>
            <motion.div
              className="si-modal"
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}>
              <div className="si-modal-heading">
                <div>
                  <h3>Supplier Invoice Details</h3>
                  <p>{viewInvoice.invoiceNo}</p>
                </div>
                <button onClick={() => setViewInvoice(null)}>
                  <X />
                </button>
              </div>

              <div className="si-detail-grid">
                <div>
                  <span>Supplier</span>
                  <strong>{viewInvoice.supplier}</strong>
                </div>
                <div>
                  <span>Invoice Date</span>
                  <strong>{viewInvoice.date}</strong>
                </div>
                <div>
                  <span>Purchase Order</span>
                  <strong>{viewInvoice.poNo}</strong>
                </div>
                <div>
                  <span>GRN Reference</span>
                  <strong>{viewInvoice.grnNo}</strong>
                </div>
                <div>
                  <span>Payment Status</span>
                  <strong>{statusLabel(viewInvoice.status)}</strong>
                </div>
                <div>
                  <span>Due Date</span>
                  <strong>{viewInvoice.dueDate || "—"}</strong>
                </div>
              </div>

              <div className="si-table-wrap">
                <table className="si-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Quantity</th>
                      <th>Rate</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewInvoice.items.map((item) => (
                      <tr key={item.id}>
                        <td>{item.name}</td>
                        <td>{item.quantity}</td>
                        <td>₹ {money(item.rate)}</td>
                        <td>₹ {money(item.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="si-view-total">
                <div>
                  <span>Invoice Total</span>
                  <strong>
                    ₹ {money(calculateInvoice(viewInvoice).total)}
                  </strong>
                </div>
                <div>
                  <span>Amount Paid</span>
                  <strong>₹ {money(calculateInvoice(viewInvoice).paid)}</strong>
                </div>
                <div>
                  <span>Balance Due</span>
                  <strong>
                    ₹ {money(calculateInvoice(viewInvoice).balance)}
                  </strong>
                </div>
              </div>

              <div className="si-modal-actions">
                <button
                  className="si-primary-btn"
                  onClick={() => setViewInvoice(null)}>
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DELETE CONFIRMATION */}

      <AnimatePresence>
        {deleteInvoice && (
          <div className="si-backdrop" onClick={() => setDeleteInvoice(null)}>
            <motion.div
              className="si-confirm"
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}>
              <div className="si-delete-icon">
                <Trash2 size={24} />
              </div>

              <h3>Delete Supplier Invoice?</h3>
              <p>
                Are you sure you want to delete{" "}
                <strong>{deleteInvoice.invoiceNo}</strong>?
              </p>

              <div className="si-confirm-actions">
                <button
                  className="si-outline-btn"
                  onClick={() => setDeleteInvoice(null)}>
                  Cancel
                </button>
                <button className="si-delete-btn" onClick={removeInvoice}>
                  Delete Invoice
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* TOAST */}

      <AnimatePresence>
        {toast && (
          <motion.div
            className="si-toast"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}>
            <CheckCircle2 size={18} /> {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}


