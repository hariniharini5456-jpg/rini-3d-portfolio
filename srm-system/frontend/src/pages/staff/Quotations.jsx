import React, { useMemo, useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Plus,
  X,
  Eye,
  Pencil,
  Trash2,
  Trophy,
  FileText,
  CheckCircle2,
  Clock,
  Send,
  RotateCcw,
  AlertCircle,
  Users,
  CalendarDays,
  Download,
  ArrowUpDown,
  Star,
  BadgeCheck,
} from "lucide-react";
import "./Quotations.css";

const initialQuotes = [
  {
    id: "QT-001",
    rfqId: "RFQ-001",
    supplier: "PaperHub Pvt Ltd",
    item: "A4 Paper Bundles",
    quantity: 50,
    unit: "Bundles",
    unitPrice: 220,
    discount: 500,
    gstRate: 18,
    delivery: 300,
    deliveryDays: 5,
    paymentTerms: "Net 30 Days",
    validUntil: "2026-11-25",
    status: "Received",
    remarks: "Bulk order discount available.",
  },
  {
    id: "QT-002",
    rfqId: "RFQ-001",
    supplier: "Stationery Mart",
    item: "A4 Paper Bundles",
    quantity: 50,
    unit: "Bundles",
    unitPrice: 210,
    discount: 300,
    gstRate: 18,
    delivery: 250,
    deliveryDays: 4,
    paymentTerms: "Net 15 Days",
    validUntil: "2026-11-26",
    status: "Shortlisted",
    remarks: "Delivery available within four days.",
  },
  {
    id: "QT-003",
    rfqId: "RFQ-001",
    supplier: "WriteWell Traders",
    item: "A4 Paper Bundles",
    quantity: 50,
    unit: "Bundles",
    unitPrice: 235,
    discount: 0,
    gstRate: 18,
    delivery: 200,
    deliveryDays: 7,
    paymentTerms: "Advance Payment",
    validUntil: "2026-11-27",
    status: "Received",
    remarks: "Standard commercial offer.",
  },
  {
    id: "QT-004",
    rfqId: "RFQ-002",
    supplier: "OfficeNeeds Co.",
    item: "Printer Cartridges",
    quantity: 20,
    unit: "Units",
    unitPrice: 1850,
    discount: 1000,
    gstRate: 18,
    delivery: 500,
    deliveryDays: 3,
    paymentTerms: "Net 30 Days",
    validUntil: "2026-11-28",
    status: "Under Review",
    remarks: "Includes manufacturer warranty.",
  },
];

const emptyForm = {
  rfqId: "",
  supplier: "",
  item: "",
  quantity: "",
  unit: "Units",
  unitPrice: "",
  discount: "0",
  gstRate: "18",
  delivery: "0",
  deliveryDays: "",
  paymentTerms: "Net 30 Days",
  validUntil: "",
  status: "Received",
  remarks: "",
};

const currency = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  });

const getAmounts = (quote) => {
  const subtotal = Number(quote.quantity) * Number(quote.unitPrice);
  const discount = Number(quote.discount || 0);
  const taxable = Math.max(0, subtotal - discount);
  const gst = (taxable * Number(quote.gstRate || 0)) / 100;
  const delivery = Number(quote.delivery || 0);
  return {
    subtotal,
    discount,
    taxable,
    gst,
    delivery,
    total: taxable + gst + delivery,
  };
};

const statusClass = (status) => {
  if (status === "Shortlisted") return "qt-shortlisted";
  if (status === "Under Review") return "qt-review";
  if (status === "Rejected") return "qt-rejected";
  if (status === "Selected") return "qt-selected";
  return "qt-received";
};

function Quotations() {
  const [quotes, setQuotes] = useState(initialQuotes);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [rfqFilter, setRfqFilter] = useState("All");
  const [modal, setModal] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [notice, setNotice] = useState(null);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  const notify = (message, type = "success") => {
    setNotice({ message, type });
  };

  const rfqOptions = [...new Set(quotes.map((q) => q.rfqId))];

  const filteredQuotes = useMemo(() => {
    const term = search.toLowerCase().trim();

    return quotes.filter((q) => {
      const matchesSearch = [q.id, q.rfqId, q.supplier, q.item].some((v) =>
        String(v).toLowerCase().includes(term),
      );

      const matchesStatus = statusFilter === "All" || q.status === statusFilter;

      const matchesRFQ = rfqFilter === "All" || q.rfqId === rfqFilter;

      return matchesSearch && matchesStatus && matchesRFQ;
    });
  }, [quotes, search, statusFilter, rfqFilter]);

  const totalQuotes = quotes.length;
  const reviewCount = quotes.filter((q) => q.status === "Under Review").length;
  const shortlistedCount = quotes.filter(
    (q) => q.status === "Shortlisted",
  ).length;
  const selectedCount = quotes.filter((q) => q.status === "Selected").length;

  const comparisonQuotes = filteredQuotes.filter(
    (q) =>
      q.rfqId === (rfqFilter !== "All" ? rfqFilter : filteredQuotes[0]?.rfqId),
  );

  const comparisonRFQ = comparisonQuotes[0]?.rfqId || "";

  const lowestQuoteId = comparisonQuotes.length
    ? comparisonQuotes.reduce((lowest, current) =>
        getAmounts(current).total < getAmounts(lowest).total ? current : lowest,
      ).id
    : null;

  const closeModal = () => {
    setModal("");
    setSelected(null);
    setDeleteTarget(null);
    setEditingId(null);
    setFormError("");
  };

  const openAdd = () => {
    setForm(emptyForm);
    setEditingId(null);
    setFormError("");
    setModal("form");
  };

  const openEdit = (quote) => {
    setEditingId(quote.id);
    setForm({
      ...quote,
      quantity: String(quote.quantity),
      unitPrice: String(quote.unitPrice),
      discount: String(quote.discount),
      gstRate: String(quote.gstRate),
      delivery: String(quote.delivery),
      deliveryDays: String(quote.deliveryDays),
    });
    setFormError("");
    setModal("form");
  };

  const openDetails = (quote) => {
    setSelected(quote);
    setModal("details");
  };

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setFormError("");
  };

  const saveQuote = (e) => {
    e.preventDefault();

    if (!form.rfqId || !form.supplier || !form.item.trim()) {
      setFormError("Please complete the RFQ, supplier and item details.");
      return;
    }

    if (
      !Number.isInteger(Number(form.quantity)) ||
      Number(form.quantity) <= 0 ||
      Number(form.unitPrice) <= 0
    ) {
      setFormError("Enter a valid quantity and unit price.");
      return;
    }

    if (!form.validUntil) {
      setFormError("Please enter the quotation validity date.");
      return;
    }

    const updated = {
      ...form,
      quantity: Number(form.quantity),
      unitPrice: Number(form.unitPrice),
      discount: Number(form.discount || 0),
      gstRate: Number(form.gstRate),
      delivery: Number(form.delivery || 0),
      deliveryDays: Number(form.deliveryDays || 0),
    };

    if (editingId) {
      setQuotes((prev) =>
        prev.map((q) =>
          q.id === editingId ? { ...updated, id: editingId } : q,
        ),
      );
      notify("Quotation updated successfully.");
    } else {
      const newQuote = {
        ...updated,
        id: `QT-${String(Date.now()).slice(-6)}`,
      };
      setQuotes((prev) => [newQuote, ...prev]);
      notify("Quotation added successfully.");
    }

    closeModal();
  };

  const shortlistQuote = (quote) => {
    setQuotes((prev) =>
      prev.map((q) =>
        q.id === quote.id ? { ...q, status: "Shortlisted" } : q,
      ),
    );
    setSelected(null);
    setModal("");
    notify(`${quote.supplier} quotation shortlisted.`);
  };

  const selectQuote = (quote) => {
    setQuotes((prev) =>
      prev.map((q) => (q.id === quote.id ? { ...q, status: "Selected" } : q)),
    );
    setSelected(null);
    setModal("");
    notify(`${quote.supplier} marked as selected.`);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    setQuotes((prev) => prev.filter((q) => q.id !== deleteTarget.id));
    notify(`${deleteTarget.id} deleted successfully.`);
    closeModal();
  };

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setRfqFilter("All");
  };

  const openDelete = (quote) => {
    setDeleteTarget(quote);
    setModal("delete");
  };

  const renderValue = (quote, key) => {
    if (!quote) return "—";
    const amount = getAmounts(quote);
    const values = {
      unitPrice: currency(quote.unitPrice),
      subtotal: currency(amount.subtotal),
      discount: currency(amount.discount),
      taxable: currency(amount.taxable),
      gst: currency(amount.gst),
      delivery: currency(amount.delivery),
      total: currency(amount.total),
      deliveryDays: `${quote.deliveryDays} Days`,
      paymentTerms: quote.paymentTerms,
      validUntil: quote.validUntil,
    };
    return values[key] ?? "—";
  };

  return (
    <div className="qt-page">
      {/* HEADER */}
      <motion.header
        className="qt-header"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}>
        <div>
          <span className="qt-eyebrow">PROCUREMENT / SOURCING</span>
          <h1>Quotation Management</h1>
          <p>
            Review supplier offers, compare prices and shortlist the best
            quotation.
          </p>
        </div>

        <button className="qt-add-btn" onClick={openAdd}>
          <Plus size={17} /> Add Quotation
        </button>
      </motion.header>

      {/* SUMMARY */}
      <section className="qt-summary">
        {[
          {
            label: "Total Quotations",
            value: totalQuotes,
            icon: FileText,
            tone: "blue",
          },
          {
            label: "Under Review",
            value: reviewCount,
            icon: Clock,
            tone: "amber",
          },
          {
            label: "Shortlisted",
            value: shortlistedCount,
            icon: Trophy,
            tone: "green",
          },
          {
            label: "Selected",
            value: selectedCount,
            icon: BadgeCheck,
            tone: "purple",
          },
        ].map((item, index) => {
          const Icon = item.icon;
          return (
            <motion.div
              className="qt-stat-card"
              key={item.label}
              animate={{ y: [0, -5, 0] }}
              transition={{
                duration: 4 + index * 0.3,
                repeat: Infinity,
                delay: index * 0.25,
              }}>
              <div className={`qt-stat-icon ${item.tone}`}>
                <Icon />
              </div>
              <div>
                <small>{item.label}</small>
                <h2>{item.value}</h2>
              </div>
            </motion.div>
          );
        })}
      </section>

      {/* FILTERS */}
      <section className="qt-toolbar">
        <div className="qt-search">
          <Search size={17} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search quotation ID, RFQ ID or supplier..."
          />
          {search && (
            <button onClick={() => setSearch("")}>
              <X size={15} />
            </button>
          )}
        </div>

        <select
          value={rfqFilter}
          onChange={(e) => setRfqFilter(e.target.value)}>
          <option value="All">All RFQs</option>
          {rfqOptions.map((id) => (
            <option key={id}>{id}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="All">All Statuses</option>
          <option>Received</option>
          <option>Under Review</option>
          <option>Shortlisted</option>
          <option>Selected</option>
          <option>Rejected</option>
        </select>

        <button className="qt-reset-btn" onClick={resetFilters}>
          <RotateCcw size={14} /> Reset
        </button>
      </section>

      {/* COMPARISON WORKSPACE */}
      <section className="qt-comparison-section">
        <div className="qt-section-heading">
          <div>
            <span className="qt-eyebrow">SUPPLIER EVALUATION</span>
            <h2>Quotation Comparison</h2>
            <p>Compare supplier pricing and commercial terms side by side.</p>
          </div>
          <span className="qt-rfq-label">
            {comparisonRFQ || "No RFQ selected"}
          </span>
        </div>

        {comparisonQuotes.length > 0 ? (
          <div className="qt-comparison-scroll">
            <table className="qt-comparison-table">
              <thead>
                <tr>
                  <th className="qt-label-column">Comparison Details</th>
                  {comparisonQuotes.map((q) => (
                    <th
                      key={q.id}
                      className={
                        q.id === lowestQuoteId ? "qt-lowest-column" : ""
                      }>
                      <div className="qt-vendor-head">
                        {q.id === lowestQuoteId && (
                          <span className="qt-selected-strip">
                            LOWEST TOTAL
                          </span>
                        )}
                        <span className={`qt-status ${statusClass(q.status)}`}>
                          {q.status}
                        </span>
                        <strong>{q.supplier}</strong>
                        <small>{q.id}</small>
                        {q.id === lowestQuoteId && (
                          <span className="qt-lowest-label">
                            <Trophy size={12} /> Lowest quotation
                          </span>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                <tr className="qt-group-row">
                  <td colSpan={comparisonQuotes.length + 1}>PRICE BREAKDOWN</td>
                </tr>
                <tr>
                  <td>Quantity</td>
                  {comparisonQuotes.map((q) => (
                    <td key={q.id}>
                      {q.quantity} {q.unit}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td>Unit Price</td>
                  {comparisonQuotes.map((q) => (
                    <td key={q.id}>{renderValue(q, "unitPrice")}</td>
                  ))}
                </tr>
                <tr>
                  <td>Sub Total</td>
                  {comparisonQuotes.map((q) => (
                    <td key={q.id}>{renderValue(q, "subtotal")}</td>
                  ))}
                </tr>
                <tr>
                  <td>Discount</td>
                  {comparisonQuotes.map((q) => (
                    <td key={q.id}>{renderValue(q, "discount")}</td>
                  ))}
                </tr>
                <tr>
                  <td>Taxable Amount</td>
                  {comparisonQuotes.map((q) => (
                    <td key={q.id}>{renderValue(q, "taxable")}</td>
                  ))}
                </tr>
                <tr>
                  <td>
                    GST ({comparisonQuotes[0]?.gstRate || 0}% per quotation)
                  </td>
                  {comparisonQuotes.map((q) => (
                    <td key={q.id}>{renderValue(q, "gst")}</td>
                  ))}
                </tr>
                <tr>
                  <td>Delivery Charges</td>
                  {comparisonQuotes.map((q) => (
                    <td key={q.id}>{renderValue(q, "delivery")}</td>
                  ))}
                </tr>
                <tr className="qt-total-row">
                  <td>Final Quotation Amount</td>
                  {comparisonQuotes.map((q) => (
                    <td
                      key={q.id}
                      className={
                        q.id === lowestQuoteId ? "qt-lowest-cell" : ""
                      }>
                      {renderValue(q, "total")}
                      {q.id === lowestQuoteId && (
                        <span className="qt-best-tag">BEST PRICE</span>
                      )}
                    </td>
                  ))}
                </tr>

                <tr className="qt-group-row">
                  <td colSpan={comparisonQuotes.length + 1}>
                    COMMERCIAL TERMS
                  </td>
                </tr>
                <tr>
                  <td>Delivery Period</td>
                  {comparisonQuotes.map((q) => (
                    <td key={q.id}>{renderValue(q, "deliveryDays")}</td>
                  ))}
                </tr>
                <tr>
                  <td>Payment Terms</td>
                  {comparisonQuotes.map((q) => (
                    <td key={q.id}>{renderValue(q, "paymentTerms")}</td>
                  ))}
                </tr>
                <tr>
                  <td>Quotation Valid Until</td>
                  {comparisonQuotes.map((q) => (
                    <td key={q.id}>{renderValue(q, "validUntil")}</td>
                  ))}
                </tr>

                <tr className="qt-group-row">
                  <td colSpan={comparisonQuotes.length + 1}>ACTIONS</td>
                </tr>
                <tr>
                  <td>Supplier Evaluation</td>
                  {comparisonQuotes.map((q) => (
                    <td key={q.id}>
                      <div className="qt-compare-actions">
                        <button onClick={() => openDetails(q)}>
                          <Eye size={13} /> View
                        </button>
                        {q.status !== "Selected" && q.status !== "Rejected" && (
                          <button
                            className="qt-shortlist-btn"
                            onClick={() => shortlistQuote(q)}>
                            <Star size={13} /> Shortlist
                          </button>
                        )}
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="qt-empty">
            <FileText size={34} />
            <h3>No quotations available for comparison</h3>
            <p>
              Add quotations or change your filters to compare supplier offers.
            </p>
          </div>
        )}
      </section>

      {/* QUOTATION DIRECTORY */}
      <section className="qt-directory">
        <div className="qt-section-heading">
          <div>
            <h2>Quotation Directory</h2>
            <p>Manage quotations received from suppliers.</p>
          </div>
          <span className="qt-rfq-label">
            {filteredQuotes.length} Quotations
          </span>
        </div>

        <div className="qt-directory-table-wrap">
          <table className="qt-directory-table">
            <thead>
              <tr>
                <th>Quotation ID</th>
                <th>Supplier</th>
                <th>RFQ ID</th>
                <th>Item</th>
                <th>Final Amount</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredQuotes.map((q) => (
                <tr key={q.id}>
                  <td className="qt-id">{q.id}</td>
                  <td>{q.supplier}</td>
                  <td>{q.rfqId}</td>
                  <td>{q.item}</td>
                  <td className="qt-amount">{currency(getAmounts(q).total)}</td>
                  <td>
                    <span className={`qt-status ${statusClass(q.status)}`}>
                      {q.status}
                    </span>
                  </td>
                  <td>
                    <div className="qt-directory-actions">
                      <button title="View" onClick={() => openDetails(q)}>
                        <Eye size={14} />
                      </button>
                      <button title="Edit" onClick={() => openEdit(q)}>
                        <Pencil size={14} />
                      </button>
                      <button
                        title="Delete"
                        onClick={() => {
                          setDeleteTarget(q);
                          setModal("delete");
                        }}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredQuotes.length === 0 && (
            <div className="qt-empty">
              <FileText size={30} />
              <h3>No quotations found</h3>
              <p>Try changing your search or filters.</p>
            </div>
          )}
        </div>
      </section>

      {/* TOAST */}
      <AnimatePresence>
        {notice && (
          <motion.div
            className={`qt-toast ${notice.type === "error" ? "error" : ""}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}>
            {notice.type === "error" ? (
              <AlertCircle size={18} />
            ) : (
              <CheckCircle2 size={18} />
            )}
            {notice.message}
            <button onClick={() => setNotice(null)}>
              <X size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODALS */}
      <AnimatePresence>
        {modal && (
          <motion.div
            className="qt-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}>
            <motion.div
              className="qt-modal"
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.96 }}>
              <div className="qt-modal-header">
                <div>
                  <span>PROCUREMENT / QUOTATIONS</span>
                  <h2>
                    {modal === "form"
                      ? editingId
                        ? "Edit Quotation"
                        : "Add Quotation"
                      : modal === "details"
                        ? "Quotation Details"
                        : "Delete Quotation"}
                  </h2>
                </div>
                <button onClick={closeModal}>
                  <X />
                </button>
              </div>

              {/* ADD / EDIT FORM */}
              {modal === "form" && (
                <form onSubmit={saveQuote}>
                  <div className="qt-form-grid">
                    <label>
                      RFQ ID *
                      <input
                        name="rfqId"
                        value={form.rfqId}
                        onChange={handleChange}
                        placeholder="Example: RFQ-001"
                        required
                      />
                    </label>
                    <label>
                      Supplier Name *
                      <input
                        name="supplier"
                        value={form.supplier}
                        onChange={handleChange}
                        placeholder="Enter supplier name"
                        required
                      />
                    </label>
                    <label className="qt-full">
                      Item Name *
                      <input
                        name="item"
                        value={form.item}
                        onChange={handleChange}
                        placeholder="Enter quoted item"
                        required
                      />
                    </label>
                    <label>
                      Quantity *
                      <input
                        type="number"
                        min="1"
                        name="quantity"
                        value={form.quantity}
                        onChange={handleChange}
                        placeholder="Quantity"
                        required
                      />
                    </label>
                    <label>
                      Unit
                      <select
                        name="unit"
                        value={form.unit}
                        onChange={handleChange}>
                        <option>Units</option>
                        <option>Pieces</option>
                        <option>Bundles</option>
                        <option>Boxes</option>
                        <option>Packets</option>
                      </select>
                    </label>
                    <label>
                      Unit Price (₹) *
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        name="unitPrice"
                        value={form.unitPrice}
                        onChange={handleChange}
                        placeholder="Enter unit price"
                        required
                      />
                    </label>
                    <label>
                      Discount (₹)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        name="discount"
                        value={form.discount}
                        onChange={handleChange}
                      />
                    </label>
                    <label>
                      GST Rate
                      <select
                        name="gstRate"
                        value={form.gstRate}
                        onChange={handleChange}>
                        <option value="0">0%</option>
                        <option value="5">5%</option>
                        <option value="12">12%</option>
                        <option value="18">18%</option>
                        <option value="28">28%</option>
                      </select>
                    </label>
                    <label>
                      Delivery Charges (₹)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        name="delivery"
                        value={form.delivery}
                        onChange={handleChange}
                      />
                    </label>
                    <label>
                      Delivery Period (Days)
                      <input
                        type="number"
                        min="0"
                        name="deliveryDays"
                        value={form.deliveryDays}
                        onChange={handleChange}
                        placeholder="Number of days"
                      />
                    </label>
                    <label>
                      Payment Terms
                      <select
                        name="paymentTerms"
                        value={form.paymentTerms}
                        onChange={handleChange}>
                        <option>Net 15 Days</option>
                        <option>Net 30 Days</option>
                        <option>Advance Payment</option>
                        <option>On Delivery</option>
                        <option>Net 45 Days</option>
                      </select>
                    </label>
                    <label>
                      Valid Until *
                      <input
                        type="date"
                        name="validUntil"
                        value={form.validUntil}
                        onChange={handleChange}
                        required
                      />
                    </label>
                    <label>
                      Quotation Status
                      <select
                        name="status"
                        value={form.status}
                        onChange={handleChange}>
                        <option>Received</option>
                        <option>Under Review</option>
                        <option>Shortlisted</option>
                        <option>Rejected</option>
                      </select>
                    </label>
                    <label className="qt-full">
                      Remarks
                      <textarea
                        rows="3"
                        name="remarks"
                        value={form.remarks}
                        onChange={handleChange}
                        placeholder="Additional quotation details..."
                      />
                    </label>
                  </div>

                  {formError && (
                    <div className="qt-form-error">
                      <AlertCircle size={15} />
                      {formError}
                    </div>
                  )}

                  <div className="qt-modal-actions">
                    <button type="button" onClick={closeModal}>
                      Cancel
                    </button>
                    <button type="submit" className="qt-primary-btn">
                      {editingId ? "Update Quotation" : "Save Quotation"}
                    </button>
                  </div>
                </form>
              )}

              {/* DETAILS */}
              {modal === "details" && selected && (
                <div className="qt-details">
                  <div className="qt-detail-banner">
                    <div className="qt-detail-icon">
                      <FileText size={25} />
                    </div>
                    <div>
                      <h3>{selected.supplier}</h3>
                      <p>
                        {selected.id} · Linked RFQ: {selected.rfqId}
                      </p>
                      <span
                        className={`qt-status ${statusClass(selected.status)}`}>
                        {selected.status}
                      </span>
                    </div>
                  </div>

                  <div className="qt-detail-grid">
                    <div>
                      <small>Item</small>
                      <strong>{selected.item}</strong>
                    </div>
                    <div>
                      <small>Quantity</small>
                      <strong>
                        {selected.quantity} {selected.unit}
                      </strong>
                    </div>
                    <div>
                      <small>Unit Price</small>
                      <strong>{currency(selected.unitPrice)}</strong>
                    </div>
                    <div>
                      <small>Subtotal</small>
                      <strong>{currency(getAmounts(selected).subtotal)}</strong>
                    </div>
                    <div>
                      <small>Discount</small>
                      <strong>{currency(getAmounts(selected).discount)}</strong>
                    </div>
                    <div>
                      <small>Taxable Amount</small>
                      <strong>{currency(getAmounts(selected).taxable)}</strong>
                    </div>
                    <div>
                      <small>GST ({selected.gstRate}%)</small>
                      <strong>{currency(getAmounts(selected).gst)}</strong>
                    </div>
                    <div>
                      <small>Delivery Charges</small>
                      <strong>{currency(getAmounts(selected).delivery)}</strong>
                    </div>
                    <div>
                      <small>Delivery Period</small>
                      <strong>{selected.deliveryDays} Days</strong>
                    </div>
                    <div>
                      <small>Payment Terms</small>
                      <strong>{selected.paymentTerms}</strong>
                    </div>
                    <div>
                      <small>Valid Until</small>
                      <strong>{selected.validUntil}</strong>
                    </div>
                    <div className="qt-detail-total">
                      <small>Final Quotation Amount</small>
                      <strong>{currency(getAmounts(selected).total)}</strong>
                    </div>
                    <div className="qt-full">
                      <small>Remarks</small>
                      <strong>
                        {selected.remarks || "No remarks provided."}
                      </strong>
                    </div>
                  </div>

                  <div className="qt-modal-actions">
                    <button onClick={closeModal}>Close</button>
                    {selected.status !== "Selected" &&
                      selected.status !== "Rejected" && (
                        <button
                          className="qt-primary-btn"
                          onClick={() => shortlistQuote(selected)}>
                          <Star size={15} /> Shortlist Supplier
                        </button>
                      )}
                    {selected.status === "Shortlisted" && (
                      <button
                        className="qt-primary-btn"
                        onClick={() => selectQuote(selected)}>
                        <CheckCircle2 size={15} /> Mark Selected
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* DELETE */}
              {modal === "delete" && deleteTarget && (
                <div className="qt-delete-content">
                  <div className="qt-delete-icon">
                    <Trash2 size={26} />
                  </div>
                  <h3>Delete Quotation?</h3>
                  <p>
                    Are you sure you want to delete{" "}
                    <strong>{deleteTarget.id}</strong> from{" "}
                    <strong>{deleteTarget.supplier}</strong>? This action cannot
                    be undone.
                  </p>
                  <div className="qt-modal-actions center">
                    <button onClick={closeModal}>Cancel</button>
                    <button
                      className="qt-delete-confirm"
                      onClick={confirmDelete}>
                      <Trash2 size={15} /> Delete Quotation
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default Quotations;


