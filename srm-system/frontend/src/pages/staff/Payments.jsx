import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Wallet,
  CreditCard,
  Clock3,
  AlertTriangle,
  Search,
  Plus,
  Eye,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  Building2,
  Receipt,
  RotateCcw,
  ChevronRight,
} from "lucide-react";
import "./Payments.css";

const API_BASE = import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com";
const API = `${API_BASE}/api/supplier-payments`;

const today = new Date().toLocaleDateString("en-CA");

const emptyForm = {
  supplierId: "",
  date: today,
  method: "Bank Transfer",
  reference: "",
  allocationMode: "Oldest First",
  amount: "",
  notes: "",
  allocations: {},
};

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const getBalance = (invoice) =>
  Math.max(
    0,
    Number(
      invoice.balance ?? Number(invoice.total || 0) - Number(invoice.paid || 0),
    ),
  );

const getAge = (dueDate) => {
  if (!dueDate) return 0;
  const due = new Date(`${dueDate}T00:00:00`);
  const now = new Date(`${today}T00:00:00`);
  return Math.max(0, Math.floor((now - due) / 86400000));
};

const getAgeGroup = (dueDate) => {
  const days = getAge(dueDate);
  if (days === 0) return "Current";
  if (days <= 30) return "1–30 Days";
  if (days <= 60) return "31–60 Days";
  if (days <= 90) return "61–90 Days";
  return "Over 90 Days";
};

const normalizeId = (value) => String(value ?? "");

export default function Payments() {
  const [invoices, setInvoices] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [supplierCredit, setSupplierCredit] = useState({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [ageFilter, setAgeFilter] = useState("All");
  const [activeTab, setActiveTab] = useState("outstanding");

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [viewPayment, setViewPayment] = useState(null);
  const [deletePayment, setDeletePayment] = useState(null);
  const [toast, setToast] = useState("");

  const notify = (message) => {
    setToast(message);
    window.clearTimeout(window.__paymentToastTimer);
    window.__paymentToastTimer = window.setTimeout(() => {
      setToast("");
    }, 2800);
  };

  // =====================================================
  // LOAD DATABASE DATA
  // =====================================================

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [invoiceResponse, paymentResponse] = await Promise.all([
        fetch(`${API}/invoices`),
        fetch(API),
      ]);

      const invoiceResult = await invoiceResponse.json();
      const paymentResult = await paymentResponse.json();

      if (!invoiceResponse.ok || !invoiceResult.success) {
        throw new Error(
          invoiceResult.message || "Unable to fetch supplier invoices.",
        );
      }

      if (!paymentResponse.ok || !paymentResult.success) {
        throw new Error(
          paymentResult.message || "Unable to fetch payment history.",
        );
      }

      const invoiceData = invoiceResult.data || {};

      setInvoices(
        Array.isArray(invoiceData.invoices) ? invoiceData.invoices : [],
      );

      setSuppliers(
        Array.isArray(invoiceData.suppliers) ? invoiceData.suppliers : [],
      );

      setSupplierCredit(invoiceData.credits || {});

      setPayments(Array.isArray(paymentResult.data) ? paymentResult.data : []);

      setSelectedSupplier((previous) => {
        const exists = (invoiceData.suppliers || []).some(
          (supplier) => normalizeId(supplier.id) === normalizeId(previous),
        );

        return exists
          ? previous
          : normalizeId(invoiceData.suppliers?.[0]?.id || "");
      });
    } catch (err) {
      console.error("Payments loading error:", err);
      setError(err.message || "Unable to load payment data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // =====================================================
  // DERIVED DATA
  // =====================================================

  const selectedSupplierData = suppliers.find(
    (supplier) => normalizeId(supplier.id) === selectedSupplier,
  );

  const supplierInvoices = useMemo(
    () =>
      invoices
        .filter(
          (invoice) =>
            normalizeId(invoice.supplierId) === selectedSupplier &&
            getBalance(invoice) > 0,
        )
        .sort((a, b) =>
          String(a.dueDate || "").localeCompare(String(b.dueDate || "")),
        ),
    [invoices, selectedSupplier],
  );

  const allOutstanding = invoices.filter((invoice) => getBalance(invoice) > 0);

  const totalOutstanding = allOutstanding.reduce(
    (sum, invoice) => sum + getBalance(invoice),
    0,
  );

  const totalPaid = invoices.reduce(
    (sum, invoice) => sum + Number(invoice.paid || 0),
    0,
  );

  const overdueAmount = allOutstanding.reduce((sum, invoice) => {
    if (!invoice.dueDate) return sum;

    return new Date(`${invoice.dueDate}T00:00:00`) <
      new Date(`${today}T00:00:00`)
      ? sum + getBalance(invoice)
      : sum;
  }, 0);

  const totalCredits = Object.values(supplierCredit).reduce(
    (sum, value) => sum + Number(value || 0),
    0,
  );

  const ageing = [
    { label: "Current", amount: 0 },
    { label: "1–30 Days", amount: 0 },
    { label: "31–60 Days", amount: 0 },
    { label: "61–90 Days", amount: 0 },
    { label: "Over 90 Days", amount: 0 },
  ];

  allOutstanding.forEach((invoice) => {
    const group = getAgeGroup(invoice.dueDate);
    const row = ageing.find((item) => item.label === group);
    if (row) row.amount += getBalance(invoice);
  });

  const visibleInvoices = supplierInvoices.filter((invoice) => {
    const matchesSearch = String(invoice.invoiceNo || "")
      .toLowerCase()
      .includes(search.toLowerCase());

    const overdue =
      invoice.dueDate &&
      new Date(`${invoice.dueDate}T00:00:00`) < new Date(`${today}T00:00:00`);

    const matchesStatus =
      statusFilter === "All" ||
      (statusFilter === "Overdue" && overdue) ||
      (statusFilter === "Not Due" && !overdue);

    const matchesAge =
      ageFilter === "All" || getAgeGroup(invoice.dueDate) === ageFilter;

    return matchesSearch && matchesStatus && matchesAge;
  });

  const paymentHistory = payments.filter(
    (payment) => normalizeId(payment.supplierId) === selectedSupplier,
  );

  const formSupplierInvoices = invoices.filter(
    (invoice) =>
      normalizeId(invoice.supplierId) === normalizeId(form.supplierId) &&
      getBalance(invoice) > 0,
  );

  const selectedAllocationTotal = Object.values(form.allocations).reduce(
    (sum, value) => sum + Number(value || 0),
    0,
  );

  const paymentAmount = Number(form.amount || 0);
  const remainingAmount = Math.max(0, paymentAmount - selectedAllocationTotal);

  const allocationShortfall = Math.max(
    0,
    selectedAllocationTotal - paymentAmount,
  );

  // =====================================================
  // FORM HELPERS
  // =====================================================

  const setField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const resetForm = () => {
    setForm({
      ...emptyForm,
      date: today,
    });
    setEditingId(null);
  };

  const closeForm = () => {
    setShowForm(false);
    resetForm();
  };

  const openPaymentForm = () => {
    resetForm();

    setForm((previous) => ({
      ...previous,
      supplierId: selectedSupplier,
    }));

    setShowForm(true);
  };

  const selectFormSupplier = (supplierId) => {
    setForm((previous) => ({
      ...previous,
      supplierId,
      allocations: {},
    }));
  };

  // =====================================================
  // PAYMENT ALLOCATION
  // =====================================================

  const allocateAmount = (mode, amount, supplierId) => {
    const openInvoices = invoices
      .filter(
        (invoice) =>
          normalizeId(invoice.supplierId) === normalizeId(supplierId) &&
          getBalance(invoice) > 0,
      )
      .sort((a, b) => {
        const comparison = String(a.dueDate || "").localeCompare(
          String(b.dueDate || ""),
        );

        return mode === "Newest First" ? -comparison : comparison;
      });

    const allocations = {};
    let remaining = Number(amount || 0);

    openInvoices.forEach((invoice) => {
      if (remaining <= 0) return;

      const value = Math.min(getBalance(invoice), remaining);

      if (value > 0) {
        allocations[invoice.id] = value;
        remaining -= value;
      }
    });

    return { allocations, remaining };
  };

  const applyAllocationMode = (mode) => {
    if (mode === "Selected Invoices") {
      setForm((previous) => ({
        ...previous,
        allocationMode: mode,
        allocations: {},
      }));
      return;
    }

    const allocation = allocateAmount(mode, paymentAmount, form.supplierId);

    setForm((previous) => ({
      ...previous,
      allocationMode: mode,
      allocations: allocation.allocations,
    }));
  };

  const changePaymentAmount = (value) => {
    const amount = Math.max(0, Number(value || 0));

    if (form.allocationMode === "Selected Invoices") {
      setForm((previous) => ({
        ...previous,
        amount: value,
      }));
      return;
    }

    const allocation = allocateAmount(
      form.allocationMode,
      amount,
      form.supplierId,
    );

    setForm((previous) => ({
      ...previous,
      amount: value,
      allocations: allocation.allocations,
    }));
  };

  const setInvoiceAllocation = (invoice, checked) => {
    setForm((previous) => {
      const next = { ...previous.allocations };

      if (checked) {
        const alreadyAllocated = Object.values(next).reduce(
          (sum, value) => sum + Number(value || 0),
          0,
        );

        next[invoice.id] = Math.min(
          getBalance(invoice),
          Math.max(0, Number(previous.amount || 0) - alreadyAllocated),
        );
      } else {
        delete next[invoice.id];
      }

      return {
        ...previous,
        allocations: next,
      };
    });
  };

  const updateAllocationAmount = (invoice, value) => {
    const amount = Math.max(0, Number(value || 0));

    setForm((previous) => ({
      ...previous,
      allocations: {
        ...previous.allocations,
        [invoice.id]: Math.min(amount, getBalance(invoice)),
      },
    }));
  };

  // =====================================================
  // SAVE PAYMENT - API
  // =====================================================

  const savePayment = async () => {
    if (!form.supplierId) return notify("Please select a supplier.");
    if (!form.date) return notify("Please select a payment date.");
    if (!form.method) return notify("Please select a payment method.");

    if (!form.reference.trim()) {
      return notify("Enter a transaction or payment reference.");
    }

    if (paymentAmount <= 0) {
      return notify("Enter a valid payment amount.");
    }

    if (allocationShortfall > 0) {
      return notify("Invoice allocations exceed the payment amount.");
    }

    if (selectedAllocationTotal <= 0) {
      return notify("Allocate the payment to at least one invoice.");
    }

    const allocations = Object.entries(form.allocations)
      .filter(([, amount]) => Number(amount) > 0)
      .map(([invoiceId, amount]) => ({
        invoiceId: Number(invoiceId),
        amount: Number(amount),
      }));

    if (!allocations.length) {
      return notify("Select at least one invoice.");
    }

    const payload = {
      supplierId: Number(form.supplierId),
      date: form.date,
      method: form.method,
      reference: form.reference.trim(),
      amount: paymentAmount,
      notes: form.notes,
      allocations,
    };

    setSaving(true);

    try {
      const url = editingId ? `${API}/${editingId}` : API;
      const method = editingId ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save payment.");
      }

      notify(
        editingId
          ? "Payment updated successfully."
          : "Payment recorded successfully.",
      );

      closeForm();
      await loadData();
    } catch (err) {
      console.error("Save Payment Error:", err);
      notify(err.message || "Unable to save payment.");
    } finally {
      setSaving(false);
    }
  };

  // =====================================================
  // EDIT PAYMENT
  // =====================================================

  const editPayment = (payment) => {
    const allocations = {};

    payment.invoiceAllocations.forEach((allocation) => {
      allocations[allocation.invoiceId] = Number(allocation.amount);
    });

    setForm({
      supplierId: normalizeId(payment.supplierId),
      date: payment.date,
      method: payment.method,
      reference: payment.reference,
      allocationMode: "Selected Invoices",
      amount: String(payment.amount),
      notes: payment.notes || "",
      allocations,
    });

    setEditingId(payment.id);
    setShowForm(true);
  };

  // =====================================================
  // DELETE PAYMENT - API
  // =====================================================

  const removePayment = async () => {
    if (!deletePayment) return;

    setSaving(true);

    try {
      const response = await fetch(`${API}/${deletePayment.id}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to delete payment.");
      }

      setDeletePayment(null);
      notify("Payment deleted successfully.");
      await loadData();
    } catch (err) {
      console.error("Delete Payment Error:", err);
      notify(err.message || "Unable to delete payment.");
    } finally {
      setSaving(false);
    }
  };

  // =====================================================
  // LOADING / ERROR
  // =====================================================

  if (loading) {
    return (
      <div className="pay-page">
        <div className="pay-panel" style={{ padding: 35, textAlign: "center" }}>
          <RotateCcw className="pay-loading-icon" size={25} />
          <p>Loading supplier payment records...</p>
        </div>
      </div>
    );
  }

  if (error && !invoices.length && !payments.length) {
    return (
      <div className="pay-page">
        <div className="pay-panel" style={{ padding: 25 }}>
          <AlertTriangle size={28} />
          <h2>Unable to load Payments</h2>
          <p>{error}</p>
          <button className="pay-primary-btn" onClick={loadData}>
            <RotateCcw size={16} /> Retry
          </button>
        </div>
      </div>
    );
  }

  // =====================================================
  // UI
  // =====================================================

  return (
    <div className="pay-page">
      <div className="pay-heading">
        <div className="pay-heading-left">
          <div className="pay-heading-icon">
            <Wallet size={27} />
          </div>
          <div>
            <h1>Supplier Payments</h1>
            <p>
              Manage supplier outstanding bills, payment allocation and accounts
              payable.
            </p>
          </div>
        </div>

        <button className="pay-primary-btn" onClick={openPaymentForm}>
          <Plus size={18} /> Make Payment
        </button>
      </div>

      {error && (
        <div className="pay-age-note">
          <AlertTriangle size={16} />
          <span>{error}</span>
          <button onClick={loadData}>Retry</button>
        </div>
      )}

      <div className="pay-kpis">
        {[
          {
            label: "Total Outstanding",
            value: totalOutstanding,
            icon: Wallet,
            color: "blue",
          },
          {
            label: "Paid to Suppliers",
            value: totalPaid,
            icon: CheckCircle2,
            color: "green",
          },
          {
            label: "Overdue Amount",
            value: overdueAmount,
            icon: AlertTriangle,
            color: "orange",
          },
          {
            label: "Supplier Credits",
            value: totalCredits,
            icon: CreditCard,
            color: "purple",
          },
        ].map((item, index) => {
          const Icon = item.icon;

          return (
            <motion.div
              key={item.label}
              className={`pay-kpi ${item.color}`}
              animate={{ y: [0, -4, 0] }}
              transition={{
                duration: 3 + index * 0.3,
                repeat: Infinity,
              }}>
              <div className="pay-kpi-icon">
                <Icon size={23} />
              </div>
              <div>
                <span>{item.label}</span>
                <strong>{money(item.value)}</strong>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="pay-main-grid">
        <section className="pay-panel pay-supplier-panel">
          <div className="pay-panel-heading">
            <div>
              <h2>
                <Building2 size={19} /> Suppliers
              </h2>
              <p>Outstanding supplier accounts</p>
            </div>
            <span className="pay-count">{suppliers.length}</span>
          </div>

          <div className="pay-supplier-list">
            {suppliers.map((supplier) => (
              <button
                key={supplier.id}
                className={`pay-supplier-card ${
                  selectedSupplier === normalizeId(supplier.id)
                    ? "selected"
                    : ""
                }`}
                onClick={() => {
                  setSelectedSupplier(normalizeId(supplier.id));
                  setSearch("");
                  setAgeFilter("All");
                  setStatusFilter("All");
                }}>
                <div className="pay-supplier-avatar">
                  {supplier.name?.charAt(0) || "S"}
                </div>

                <div className="pay-supplier-info">
                  <strong>{supplier.name}</strong>
                  <span>
                    {supplier.id} · {supplier.invoiceCount} open bills
                  </span>
                  <b>{money(supplier.balance)}</b>
                </div>

                <ChevronRight size={17} />
              </button>
            ))}

            {!suppliers.length && (
              <div className="pay-empty">No outstanding suppliers found.</div>
            )}
          </div>

          {selectedSupplierData && (
            <div className="pay-supplier-total">
              <span>Selected Supplier Outstanding</span>
              <strong>{money(selectedSupplierData.balance)}</strong>
            </div>
          )}
        </section>

        <section className="pay-panel pay-age-panel">
          <div className="pay-panel-heading">
            <div>
              <h2>
                <Clock3 size={19} /> Accounts Payable Ageing
              </h2>
              <p>Outstanding balances grouped by due date</p>
            </div>
          </div>

          <div className="pay-age-list">
            {ageing.map((item, index) => {
              const percentage = totalOutstanding
                ? (item.amount / totalOutstanding) * 100
                : 0;

              return (
                <div className="pay-age-row" key={item.label}>
                  <div className="pay-age-label">
                    <span>{item.label}</span>
                    <strong>{money(item.amount)}</strong>
                  </div>

                  <div className="pay-age-track">
                    <motion.div
                      className={`pay-age-fill age-${index}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${percentage}%` }}
                      transition={{ duration: 0.6 }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pay-age-note">
            <AlertTriangle size={16} />
            <span>Overdue amounts require payment follow-up.</span>
          </div>
        </section>
      </div>

      <section className="pay-panel pay-invoice-panel">
        <div className="pay-panel-heading pay-invoice-heading">
          <div>
            <h2>
              <Receipt size={19} /> {selectedSupplierData?.name || "Supplier"} –
              Open Bills
            </h2>
            <p>Review outstanding invoices and allocate supplier payments.</p>
          </div>

          <button
            className="pay-primary-btn pay-small-btn"
            onClick={openPaymentForm}
            disabled={!selectedSupplier}>
            <Plus size={16} /> Pay Supplier
          </button>
        </div>

        <div className="pay-tabs">
          <button
            className={activeTab === "outstanding" ? "active" : ""}
            onClick={() => setActiveTab("outstanding")}>
            Outstanding Bills
          </button>

          <button
            className={activeTab === "history" ? "active" : ""}
            onClick={() => setActiveTab("history")}>
            Payment History
          </button>
        </div>

        {activeTab === "outstanding" ? (
          <>
            <div className="pay-filters">
              <div className="pay-search">
                <Search size={17} />
                <input
                  placeholder="Search invoice number..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="All">All Due Status</option>
                <option value="Overdue">Overdue</option>
                <option value="Not Due">Not Due</option>
              </select>

              <select
                value={ageFilter}
                onChange={(event) => setAgeFilter(event.target.value)}>
                <option value="All">All Ageing</option>
                {ageing.map((item) => (
                  <option key={item.label}>{item.label}</option>
                ))}
              </select>

              <button
                className="pay-outline-btn"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("All");
                  setAgeFilter("All");
                }}>
                <RotateCcw size={15} /> Reset
              </button>
            </div>

            <div className="pay-table-wrap">
              <table className="pay-table">
                <thead>
                  <tr>
                    <th>Invoice No</th>
                    <th>Invoice Date</th>
                    <th>Due Date</th>
                    <th>Invoice Amount</th>
                    <th>Amount Paid</th>
                    <th>Balance Due</th>
                    <th>Ageing</th>
                    <th>Due Status</th>
                  </tr>
                </thead>

                <tbody>
                  {visibleInvoices.map((invoice) => {
                    const overdue =
                      invoice.dueDate &&
                      new Date(`${invoice.dueDate}T00:00:00`) <
                        new Date(`${today}T00:00:00`);

                    return (
                      <tr key={invoice.id}>
                        <td>
                          <strong className="pay-invoice-number">
                            {invoice.invoiceNo}
                          </strong>
                        </td>
                        <td>{invoice.date || "—"}</td>
                        <td>{invoice.dueDate || "—"}</td>
                        <td>{money(invoice.total)}</td>
                        <td className="pay-paid-amount">
                          {money(invoice.paid)}
                        </td>
                        <td>
                          <strong>{money(getBalance(invoice))}</strong>
                        </td>
                        <td>{getAgeGroup(invoice.dueDate)}</td>
                        <td>
                          <span
                            className={`pay-due-status ${
                              overdue ? "overdue" : "not-due"
                            }`}>
                            {overdue ? "Overdue" : "Not Due"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}

                  {!visibleInvoices.length && (
                    <tr>
                      <td colSpan="8" className="pay-empty">
                        No outstanding invoices found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="pay-table-footer">
              <span>{visibleInvoices.length} outstanding invoice(s)</span>
              <strong>
                Total:{" "}
                {money(
                  supplierInvoices.reduce(
                    (sum, invoice) => sum + getBalance(invoice),
                    0,
                  ),
                )}
              </strong>
            </div>
          </>
        ) : (
          <>
            <div className="pay-table-wrap">
              <table className="pay-table">
                <thead>
                  <tr>
                    <th>Payment No</th>
                    <th>Payment Date</th>
                    <th>Method</th>
                    <th>Reference</th>
                    <th>Amount</th>
                    <th>Supplier Credit</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {paymentHistory.map((payment) => (
                    <tr key={payment.id}>
                      <td>
                        <strong className="pay-invoice-number">
                          {payment.paymentNo}
                        </strong>
                      </td>
                      <td>{payment.date}</td>
                      <td>{payment.method}</td>
                      <td>{payment.reference}</td>
                      <td>{money(payment.amount)}</td>
                      <td>{money(payment.credit)}</td>
                      <td>
                        <div className="pay-row-actions">
                          <button
                            onClick={() => setViewPayment(payment)}
                            title="View">
                            <Eye size={16} />
                          </button>

                          <button
                            onClick={() => editPayment(payment)}
                            title="Edit">
                            <Pencil size={16} />
                          </button>

                          <button
                            onClick={() => setDeletePayment(payment)}
                            title="Delete">
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {!paymentHistory.length && (
                    <tr>
                      <td colSpan="7" className="pay-empty">
                        No payment history found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="pay-table-footer">
              <span>{paymentHistory.length} payment(s)</span>
              <strong>
                Total:{" "}
                {money(
                  paymentHistory.reduce(
                    (sum, payment) => sum + Number(payment.amount || 0),
                    0,
                  ),
                )}
              </strong>
            </div>
          </>
        )}
      </section>

      {/* PAYMENT FORM */}

      <AnimatePresence>
        {showForm && (
          <div className="pay-modal-backdrop" onClick={closeForm}>
            <motion.div
              className="pay-modal pay-payment-modal"
              onClick={(event) => event.stopPropagation()}
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}>
              <div className="pay-modal-heading">
                <div>
                  <h2>
                    {editingId ? "Edit Payment" : "Record Supplier Payment"}
                  </h2>
                  <p>Allocate payment against outstanding supplier invoices.</p>
                </div>

                <button onClick={closeForm}>
                  <X />
                </button>
              </div>

              <div className="pay-form-grid">
                <div className="pay-field">
                  <label>
                    Supplier <b>*</b>
                  </label>

                  <select
                    value={form.supplierId}
                    onChange={(event) =>
                      selectFormSupplier(event.target.value)
                    }>
                    <option value="">Select Supplier</option>

                    {suppliers.map((supplier) => (
                      <option
                        key={supplier.id}
                        value={normalizeId(supplier.id)}>
                        {supplier.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pay-field">
                  <label>
                    Payment Date <b>*</b>
                  </label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(event) => setField("date", event.target.value)}
                  />
                </div>

                <div className="pay-field">
                  <label>
                    Payment Method <b>*</b>
                  </label>
                  <select
                    value={form.method}
                    onChange={(event) =>
                      setField("method", event.target.value)
                    }>
                    <option>Bank Transfer</option>
                    <option>UPI</option>
                    <option>Cheque</option>
                    <option>Cash</option>
                    <option>NEFT</option>
                    <option>RTGS</option>
                  </select>
                </div>

                <div className="pay-field">
                  <label>
                    Transaction / Cheque Reference <b>*</b>
                  </label>
                  <input
                    value={form.reference}
                    onChange={(event) =>
                      setField("reference", event.target.value)
                    }
                    placeholder="Enter transaction reference"
                  />
                </div>

                <div className="pay-field">
                  <label>
                    Total Payment Amount (₹) <b>*</b>
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.amount}
                    onChange={(event) =>
                      changePaymentAmount(event.target.value)
                    }
                    placeholder="Enter payment amount"
                  />
                </div>

                <div className="pay-field">
                  <label>Allocation Method</label>
                  <select
                    value={form.allocationMode}
                    onChange={(event) =>
                      applyAllocationMode(event.target.value)
                    }>
                    <option>Oldest First</option>
                    <option>Newest First</option>
                    <option>Selected Invoices</option>
                  </select>
                </div>
              </div>

              <div className="pay-allocation-heading">
                <div>
                  <h3>Invoice Payment Allocation</h3>
                  <p>Select outstanding invoices and assign payment amounts.</p>
                </div>
                <span>{formSupplierInvoices.length} Open Bills</span>
              </div>

              <div className="pay-table-wrap pay-allocation-wrap">
                <table className="pay-table pay-allocation-table">
                  <thead>
                    <tr>
                      <th>Select</th>
                      <th>Invoice No</th>
                      <th>Due Date</th>
                      <th>Outstanding</th>
                      <th>Payment Allocation (₹)</th>
                    </tr>
                  </thead>

                  <tbody>
                    {formSupplierInvoices.map((invoice) => {
                      const checked = Object.prototype.hasOwnProperty.call(
                        form.allocations,
                        invoice.id,
                      );

                      return (
                        <tr key={invoice.id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(event) =>
                                setInvoiceAllocation(
                                  invoice,
                                  event.target.checked,
                                )
                              }
                            />
                          </td>

                          <td>{invoice.invoiceNo}</td>
                          <td>{invoice.dueDate || "—"}</td>
                          <td>{money(getBalance(invoice))}</td>
                          <td>
                            <input
                              className="pay-allocation-input"
                              type="number"
                              min="0"
                              max={getBalance(invoice)}
                              value={form.allocations[invoice.id] ?? ""}
                              disabled={!checked}
                              onChange={(event) =>
                                updateAllocationAmount(
                                  invoice,
                                  event.target.value,
                                )
                              }
                            />
                          </td>
                        </tr>
                      );
                    })}

                    {!formSupplierInvoices.length && (
                      <tr>
                        <td colSpan="5" className="pay-empty">
                          This supplier has no outstanding invoices.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="pay-allocation-summary">
                <div>
                  <span>Payment Amount</span>
                  <strong>{money(paymentAmount)}</strong>
                </div>

                <div>
                  <span>Allocated Amount</span>
                  <strong>{money(selectedAllocationTotal)}</strong>
                </div>

                <div>
                  <span>Unallocated / Supplier Credit</span>
                  <strong className="pay-credit-value">
                    {money(remainingAmount)}
                  </strong>
                </div>

                <div>
                  <span>Over Allocation</span>
                  <strong className="pay-error-value">
                    {money(allocationShortfall)}
                  </strong>
                </div>
              </div>

              <div className="pay-field pay-notes-field">
                <label>Payment Notes</label>
                <textarea
                  value={form.notes}
                  onChange={(event) => setField("notes", event.target.value)}
                  placeholder="Enter payment notes or remarks..."
                />
              </div>

              <div className="pay-modal-actions">
                <button
                  className="pay-outline-btn"
                  onClick={closeForm}
                  disabled={saving}>
                  Cancel
                </button>

                <button
                  className="pay-primary-btn"
                  onClick={savePayment}
                  disabled={saving}>
                  <CheckCircle2 size={17} />
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Payment"
                      : "Save Payment"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* VIEW PAYMENT */}

      <AnimatePresence>
        {viewPayment && (
          <div
            className="pay-modal-backdrop"
            onClick={() => setViewPayment(null)}>
            <motion.div
              className="pay-modal pay-view-modal"
              onClick={(event) => event.stopPropagation()}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}>
              <div className="pay-modal-heading">
                <div>
                  <h2>Payment Details</h2>
                  <p>{viewPayment.paymentNo}</p>
                </div>

                <button onClick={() => setViewPayment(null)}>
                  <X />
                </button>
              </div>

              <div className="pay-detail-grid">
                <div>
                  <span>Supplier</span>
                  <strong>{viewPayment.supplier}</strong>
                </div>

                <div>
                  <span>Payment Date</span>
                  <strong>{viewPayment.date}</strong>
                </div>

                <div>
                  <span>Payment Method</span>
                  <strong>{viewPayment.method}</strong>
                </div>

                <div>
                  <span>Reference</span>
                  <strong>{viewPayment.reference}</strong>
                </div>

                <div>
                  <span>Total Payment</span>
                  <strong>{money(viewPayment.amount)}</strong>
                </div>

                <div>
                  <span>Supplier Credit</span>
                  <strong>{money(viewPayment.credit)}</strong>
                </div>
              </div>

              <h3 className="pay-detail-title">Allocated Invoices</h3>

              <div className="pay-table-wrap">
                <table className="pay-table">
                  <thead>
                    <tr>
                      <th>Invoice No</th>
                      <th>Allocated Amount</th>
                    </tr>
                  </thead>

                  <tbody>
                    {viewPayment.invoiceAllocations.map((allocation) => (
                      <tr key={allocation.id || allocation.invoiceId}>
                        <td>
                          {allocation.invoiceNo ||
                            invoices.find(
                              (invoice) =>
                                Number(invoice.id) ===
                                Number(allocation.invoiceId),
                            )?.invoiceNo ||
                            "Invoice record unavailable"}
                        </td>
                        <td>{money(allocation.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pay-modal-actions">
                <button
                  className="pay-primary-btn"
                  onClick={() => setViewPayment(null)}>
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DELETE CONFIRMATION */}

      <AnimatePresence>
        {deletePayment && (
          <div
            className="pay-modal-backdrop"
            onClick={() => !saving && setDeletePayment(null)}>
            <motion.div
              className="pay-confirm-modal"
              onClick={(event) => event.stopPropagation()}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}>
              <div className="pay-delete-icon">
                <Trash2 size={24} />
              </div>

              <h3>Delete Payment?</h3>

              <p>
                Deleting <strong>{deletePayment.paymentNo}</strong> will reverse
                its invoice allocations and recalculate outstanding balances.
              </p>

              <div className="pay-modal-actions">
                <button
                  className="pay-outline-btn"
                  onClick={() => setDeletePayment(null)}
                  disabled={saving}>
                  Cancel
                </button>

                <button
                  className="pay-delete-btn"
                  onClick={removePayment}
                  disabled={saving}>
                  {saving ? "Deleting..." : "Delete Payment"}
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
            className="pay-toast"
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


