import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Plus,
  X,
  Pencil,
  Trash2,
  Eye,
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
  CalendarDays,
  Package,
  UserRound,
  Building2,
  AlertCircle,
  RotateCcw,
  ChevronDown,
  IndianRupee,
  Truck,
  ClipboardList,
  Loader2,
  ShoppingBag,
  MapPin,
} from "lucide-react";
import "./PurchaseRequests.css";

const API_BASE = (
  import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com"
).replace(/\/+$/, "");

const API_URL = `${API_BASE}/api/purchase-requisitions`;
const CATEGORY_URL = `${API_URL}/categories`;

const today = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
};

const currency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const dateFormat = (value) => {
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

const statusOf = (r) => r?.status || "Draft";

const itemsOf = (r) => (Array.isArray(r?.items) ? r.items : []);

const itemName = (item) => item?.item_name || item?.itemName || "Unnamed item";

const itemTotal = (item) =>
  Number(item?.quantity || 0) *
  Number(item?.estimated_unit_price ?? item?.estimatedUnitPrice ?? 0);

const requestTotal = (r) => {
  if (r?.estimated_total !== undefined) {
    return Number(r.estimated_total || 0);
  }
  return itemsOf(r).reduce((sum, item) => sum + itemTotal(item), 0);
};

const emptyItem = () => ({
  itemName: "",
  itemCategory: "",
  description: "",
  brandPreference: "",
  specification: "",
  quantity: "1",
  unit: "Pieces",
  estimatedUnitPrice: "0",
  remarks: "",
});

const emptyForm = () => ({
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
  items: [emptyItem()],
});

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || data.error || "Request failed.");
  }

  return data;
}

export default function PurchaseRequests() {
  const [requests, setRequests] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [modal, setModal] = useState("");
  const [selected, setSelected] = useState(null);
  const [pendingCancel, setPendingCancel] = useState(null);

  const [form, setForm] = useState(emptyForm());
  const [editingId, setEditingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState(null);

  const showNotice = (message, type = "success") => {
    setNotice({ message, type });
    window.setTimeout(() => setNotice(null), 3500);
  };

  const loadRequests = async () => {
    try {
      setLoading(true);
      const data = await apiRequest(API_URL);
      setRequests(Array.isArray(data.requisitions) ? data.requisitions : []);
    } catch (error) {
      showNotice(error.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      const data = await apiRequest(CATEGORY_URL);
      setCategories(Array.isArray(data.categories) ? data.categories : []);
    } catch (error) {
      console.error("Category loading:", error.message);
    }
  };

  useEffect(() => {
    loadRequests();
    loadCategories();
  }, []);

  const filteredRequests = useMemo(() => {
    const term = search.trim().toLowerCase();

    return requests.filter((r) => {
      const values = [
        r.pr_number,
        r.requested_by,
        r.employee_id,
        r.department,
        r.purpose,
        ...itemsOf(r).map(itemName),
      ];

      const matchesSearch = values.some((v) =>
        String(v || "")
          .toLowerCase()
          .includes(term),
      );

      const matchesStatus =
        statusFilter === "All" || statusOf(r) === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [requests, search, statusFilter]);

  const totalCount = requests.length;
  const pendingCount = requests.filter(
    (r) => statusOf(r) === "Pending Approval",
  ).length;
  const approvedCount = requests.filter(
    (r) => statusOf(r) === "Approved",
  ).length;
  const rejectedCount = requests.filter(
    (r) => statusOf(r) === "Rejected",
  ).length;
  const totalValue = requests.reduce((sum, r) => sum + requestTotal(r), 0);

  const closeModal = () => {
    setModal("");
    setSelected(null);
    setPendingCancel(null);
    setEditingId(null);
    setForm(emptyForm());
    setFormError("");
  };

  const openAdd = () => {
    setForm(emptyForm());
    setEditingId(null);
    setFormError("");
    setModal("form");
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFormError("");
  };

  const handleItemChange = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) =>
        i === index ? { ...item, [field]: value } : item,
      ),
    }));
    setFormError("");
  };

  const addItem = () => {
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, emptyItem()],
    }));
  };

  const removeItem = (index) => {
    if (form.items.length === 1) {
      setFormError("At least one product is required.");
      return;
    }

    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  };

  const openEdit = async (request) => {
    if (!["Draft", "Pending Approval"].includes(statusOf(request))) {
      showNotice("This requisition cannot be edited.", "error");
      return;
    }

    try {
      setDetailsLoading(true);
      const data = await apiRequest(`${API_URL}/${request.id}`);
      const r = data.requisition;

      setEditingId(r.id);
      setForm({
        requiredByDate: String(r.required_by_date || "").slice(0, 10),
        requestedBy: r.requested_by || "",
        employeeId: r.employee_id || "",
        department: r.department || "",
        priority: r.priority || "Normal",
        requestType: r.request_type || "New Purchase",
        purpose: r.purpose || "",
        deliveryLocation: r.delivery_location || "",
        deliveryDepartment: r.delivery_department || "",
        deliveryAddress: r.delivery_address || "",
        requiredDeliveryDate: String(r.required_delivery_date || "").slice(
          0,
          10,
        ),
        deliveryInstructions: r.delivery_instructions || "",
        items:
          Array.isArray(r.items) && r.items.length
            ? r.items.map((item) => ({
                itemName: item.item_name || "",
                itemCategory: item.item_category || "",
                description: item.description || "",
                brandPreference: item.brand_preference || "",
                specification: item.specification || "",
                quantity: String(item.quantity || 1),
                unit: item.unit || "Pieces",
                estimatedUnitPrice: String(item.estimated_unit_price ?? 0),
                remarks: item.remarks || "",
              }))
            : [emptyItem()],
      });

      setFormError("");
      setModal("form");
    } catch (error) {
      showNotice(error.message, "error");
    } finally {
      setDetailsLoading(false);
    }
  };

  const validateForm = () => {
    if (!form.requiredByDate) return "Select the required by date.";
    if (form.requiredByDate < today())
      return "Required by date cannot be in the past.";
    if (!form.requestedBy.trim()) return "Enter the requester name.";
    if (!form.employeeId.trim()) return "Enter the employee ID.";
    if (!form.department.trim()) return "Enter the department.";
    if (!form.purpose.trim()) return "Enter the purchase purpose.";
    if (!form.items.length) return "Add at least one product.";

    for (let i = 0; i < form.items.length; i++) {
      const item = form.items[i];

      if (!item.itemName.trim()) return `Enter product ${i + 1} name.`;
      if (!item.itemCategory.trim())
        return `Select category for product ${i + 1}.`;

      if (
        !Number.isInteger(Number(item.quantity)) ||
        Number(item.quantity) < 1
      ) {
        return `Enter a valid quantity for product ${i + 1}.`;
      }

      if (
        item.estimatedUnitPrice === "" ||
        !Number.isFinite(Number(item.estimatedUnitPrice)) ||
        Number(item.estimatedUnitPrice) < 0
      ) {
        return `Enter a valid estimated unit price for product ${i + 1}.`;
      }

      if (!item.unit.trim()) return `Enter unit for product ${i + 1}.`;
    }

    if (form.requiredDeliveryDate && form.requiredDeliveryDate < today()) {
      return "Required delivery date cannot be in the past.";
    }

    return "";
  };

  const saveRequest = async (e) => {
    e.preventDefault();

    const error = validateForm();
    if (error) {
      setFormError(error);
      return;
    }

    const payload = {
      requiredByDate: form.requiredByDate,
      requestedBy: form.requestedBy.trim(),
      employeeId: form.employeeId.trim(),
      department: form.department.trim(),
      priority: form.priority,
      requestType: form.requestType,
      purpose: form.purpose.trim(),
      deliveryLocation: form.deliveryLocation.trim(),
      deliveryDepartment: form.deliveryDepartment.trim(),
      deliveryAddress: form.deliveryAddress.trim(),
      requiredDeliveryDate: form.requiredDeliveryDate || null,
      deliveryInstructions: form.deliveryInstructions.trim(),
      status: "Pending Approval",
      items: form.items.map((item) => ({
        itemName: item.itemName.trim(),
        itemCategory: item.itemCategory,
        description: item.description.trim(),
        brandPreference: item.brandPreference.trim(),
        specification: item.specification.trim(),
        quantity: Number(item.quantity),
        unit: item.unit.trim(),
        estimatedUnitPrice: Number(item.estimatedUnitPrice),
        remarks: item.remarks.trim(),
      })),
    };

    try {
      setSaving(true);

      if (editingId) {
        await apiRequest(`${API_URL}/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        showNotice("Requisition updated successfully.");
      } else {
        await apiRequest(API_URL, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        showNotice("Requisition submitted successfully.");
      }

      closeModal();
      await loadRequests();
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSaving(false);
    }
  };

  const openDetails = async (request) => {
    setModal("details");
    setSelected(null);
    setDetailsLoading(true);

    try {
      const data = await apiRequest(`${API_URL}/${request.id}`);
      setSelected(data.requisition);
    } catch (error) {
      showNotice(error.message, "error");
      setModal("");
    } finally {
      setDetailsLoading(false);
    }
  };

  const askCancel = (request) => {
    if (!["Draft", "Pending Approval"].includes(statusOf(request))) {
      showNotice(
        "Only draft or pending requisitions can be cancelled.",
        "error",
      );
      return;
    }
    setPendingCancel(request);
    setModal("cancel");
  };

  const confirmCancel = async () => {
    if (!pendingCancel) return;

    try {
      setSaving(true);
      await apiRequest(`${API_URL}/${pendingCancel.id}/cancel`, {
        method: "PATCH",
      });
      showNotice(`${pendingCancel.pr_number} cancelled successfully.`);
      closeModal();
      await loadRequests();
    } catch (error) {
      showNotice(error.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const statusClass = (status) => {
    const s = String(status || "").toLowerCase();
    if (s === "approved") return "approved";
    if (s === "rejected" || s === "cancelled") return "rejected";
    if (s === "draft") return "draft";
    return "pending";
  };

  const totalFormValue = form.items.reduce(
    (sum, item) => sum + itemTotal(item),
    0,
  );

  return (
    <div className="pr-page">
      <motion.header
        className="pr-header"
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}>
        <div>
          <span className="pr-eyebrow">SELF SERVICE PROCUREMENT</span>
          <h1>My Purchase Requisitions</h1>
          <p>Create purchase requests and track their approval progress.</p>
        </div>
        <button className="pr-add-button" onClick={openAdd}>
          <Plus size={18} /> New Requisition
        </button>
      </motion.header>

      <div className="pr-search-panel">
        <div className="pr-search">
          <Search size={18} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search PR number, requester, department or product..."
          />
          {search && (
            <button type="button" onClick={() => setSearch("")}>
              <X size={15} />
            </button>
          )}
        </div>

        <div className="pr-filter">
          <Package size={17} />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}>
            <option>All</option>
            <option>Draft</option>
            <option>Pending Approval</option>
            <option>Approved</option>
            <option>Rejected</option>
            <option>Cancelled</option>
          </select>
          <ChevronDown size={14} />
        </div>

        <button
          className="pr-reset-button"
          onClick={() => {
            setSearch("");
            setStatusFilter("All");
          }}>
          <RotateCcw size={15} /> Reset
        </button>
      </div>

      <section className="pr-stats">
        {[
          ["Total Requisitions", totalCount, FileText, "blue"],
          ["Pending Approval", pendingCount, Clock, "amber"],
          ["Approved", approvedCount, CheckCircle2, "green"],
          ["Rejected", rejectedCount, XCircle, "red"],
          ["Estimated Value", currency(totalValue), IndianRupee, "blue"],
        ].map(([label, value, Icon, color]) => (
          <motion.div
            className="pr-stat-card"
            key={label}
            whileHover={{ y: -5 }}>
            <span className={`pr-stat-icon ${color}`}>
              <Icon />
            </span>
            <div>
              <small>{label}</small>
              <h2
                className={
                  label === "Estimated Value" ? "pr-value-number" : ""
                }>
                {value}
              </h2>
            </div>
          </motion.div>
        ))}
      </section>

      <section className="pr-requisitions">
        <div className="pr-section-heading">
          <div>
            <h2>My Requisitions</h2>
            <p>View and manage purchase requisitions submitted by employees.</p>
          </div>
          <span className="pr-result-count">
            {filteredRequests.length} Requests
          </span>
        </div>

        {loading ? (
          <div className="pr-empty">
            <Loader2 className="pr-loading-icon" size={32} />
            <h3>Loading requisitions...</h3>
          </div>
        ) : filteredRequests.length ? (
          <motion.div layout className="pr-grid">
            <AnimatePresence>
              {filteredRequests.map((r, index) => (
                <motion.article
                  className="pr-card"
                  key={r.id}
                  layout
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}>
                  <div className="pr-card-top">
                    <span className={`pr-status ${statusClass(statusOf(r))}`}>
                      {statusOf(r)}
                    </span>
                    <span className="pr-request-id">{r.pr_number}</span>
                  </div>

                  <div className="pr-card-priority">
                    <span
                      className={`pr-priority-tag ${String(r.priority || "Normal").toLowerCase()}`}>
                      {r.priority || "Normal"} Priority
                    </span>
                    <span className="pr-request-type">{r.request_type}</span>
                  </div>

                  <div className="pr-card-requester">
                    <div className="pr-requester-icon">
                      <UserRound size={18} />
                    </div>
                    <div>
                      <small>Requested By</small>
                      <strong>{r.requested_by || "—"}</strong>
                    </div>
                  </div>

                  <div className="pr-card-department">
                    <Building2 size={15} />
                    <span>
                      {r.department || "—"} · {r.employee_id || "—"}
                    </span>
                  </div>

                  <div className="pr-card-items">
                    <div className="pr-card-items-heading">
                      <span>
                        <ShoppingBag size={15} /> Requested Items
                      </span>
                      <strong>{itemsOf(r).length} Items</strong>
                    </div>
                    <div className="pr-card-item-list">
                      {itemsOf(r)
                        .slice(0, 3)
                        .map((item, i) => (
                          <div className="pr-card-item-row" key={item.id || i}>
                            <span>{itemName(item)}</span>
                            <strong>
                              {item.quantity} {item.unit}
                            </strong>
                          </div>
                        ))}
                      {itemsOf(r).length > 3 && (
                        <small className="pr-more-items">
                          +{itemsOf(r).length - 3} more items
                        </small>
                      )}
                    </div>
                  </div>

                  <div className="pr-card-total">
                    <div>
                      <small>Estimated Total</small>
                      <strong>{currency(requestTotal(r))}</strong>
                    </div>
                    <span className="pr-total-icon">
                      <IndianRupee size={18} />
                    </span>
                  </div>

                  <div className="pr-card-dates">
                    <div>
                      <small>
                        <CalendarDays size={13} /> Requested
                      </small>
                      <strong>{dateFormat(r.request_date)}</strong>
                    </div>
                    <div>
                      <small>
                        <Clock size={13} /> Required By
                      </small>
                      <strong>{dateFormat(r.required_by_date)}</strong>
                    </div>
                  </div>

                  <div className="pr-card-footer">
                    <div className="pr-card-actions">
                      <button
                        className="pr-view-button"
                        onClick={() => openDetails(r)}>
                        <Eye size={15} /> View Details
                      </button>

                      {["Draft", "Pending Approval"].includes(statusOf(r)) && (
                        <>
                          <button
                            className="pr-action edit"
                            onClick={() => openEdit(r)}
                            title="Edit">
                            <Pencil size={15} />
                          </button>
                          <button
                            className="pr-action delete"
                            onClick={() => askCancel(r)}
                            title="Cancel">
                            <Trash2 size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>
          </motion.div>
        ) : (
          <div className="pr-empty">
            <FileText size={38} />
            <h3>
              {requests.length
                ? "No matching requisitions"
                : "No requisitions available"}
            </h3>
            <p>
              {requests.length
                ? "Try changing your search or status filter."
                : "Create your first purchase requisition to get started."}
            </p>
            {!requests.length && (
              <button onClick={openAdd}>
                <Plus size={16} /> Create Requisition
              </button>
            )}
          </div>
        )}
      </section>

      <AnimatePresence>
        {notice && (
          <motion.div
            className={`pr-toast ${notice.type === "error" ? "error" : ""}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}>
            {notice.type === "error" ? (
              <AlertCircle size={18} />
            ) : (
              <CheckCircle2 size={18} />
            )}
            <span>{notice.message}</span>
            <button onClick={() => setNotice(null)}>
              <X size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {modal && (
          <motion.div
            className="pr-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}>
            <motion.div
              className="pr-modal"
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.96 }}>
              <div className="pr-modal-header">
                <div>
                  <span>PROCUREMENT / PURCHASE REQUISITIONS</span>
                  <h2>
                    {modal === "form"
                      ? editingId
                        ? "Edit Requisition"
                        : "Create Requisition"
                      : modal === "details"
                        ? "Requisition Details"
                        : "Cancel Requisition"}
                  </h2>
                </div>
                <button onClick={closeModal}>
                  <X />
                </button>
              </div>

              {modal === "form" && (
                <form onSubmit={saveRequest}>
                  {/* REQUEST INFORMATION */}
                  <div className="pr-form-section">
                    <div className="pr-form-section-title">
                      <ClipboardList size={17} />
                      <h3>Requisition Information</h3>
                    </div>

                    <div className="pr-form-grid">
                      <label>
                        Request Date
                        <input value={today()} readOnly />
                      </label>

                      <label>
                        Required By Date *
                        <input
                          type="date"
                          name="requiredByDate"
                          min={today()}
                          value={form.requiredByDate}
                          onChange={handleChange}
                          required
                        />
                      </label>

                      <label>
                        Requested By *
                        <input
                          name="requestedBy"
                          value={form.requestedBy}
                          onChange={handleChange}
                          placeholder="Enter employee name"
                          required
                        />
                      </label>

                      <label>
                        Employee ID *
                        <input
                          name="employeeId"
                          value={form.employeeId}
                          onChange={handleChange}
                          placeholder="Example: EMP-001"
                          required
                        />
                      </label>

                      <label>
                        Department *
                        <input
                          name="department"
                          value={form.department}
                          onChange={handleChange}
                          placeholder="Example: IT Department"
                          required
                        />
                      </label>

                      <label>
                        Priority *
                        <select
                          name="priority"
                          value={form.priority}
                          onChange={handleChange}>
                          <option>Normal</option>
                          <option>Urgent</option>
                          <option>Critical</option>
                        </select>
                      </label>

                      <label>
                        Request Type *
                        <select
                          name="requestType"
                          value={form.requestType}
                          onChange={handleChange}>
                          <option>New Purchase</option>
                          <option>Replacement</option>
                        </select>
                      </label>

                      <label className="pr-full">
                        Purpose of Purchase *
                        <textarea
                          name="purpose"
                          value={form.purpose}
                          onChange={handleChange}
                          placeholder="Explain why these products are required"
                          rows="3"
                          required
                        />
                      </label>
                    </div>
                  </div>

                  {/* PRODUCT DETAILS - ONLY ONE SECTION AND ONE ADD BUTTON */}
                  <div className="pr-form-section">
                    <div className="pr-form-section-title">
                      <Package size={17} />
                      <h3>Product / Material Details</h3>
                    </div>

                    {form.items.map((item, index) => (
                      <div className="pr-item-form-card" key={index}>
                        <div className="pr-item-form-heading">
                          <strong>Product {index + 1}</strong>
                          {form.items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeItem(index)}
                              title="Remove product">
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>

                        <div className="pr-form-grid">
                          <label className="pr-full">
                            Item Name *
                            <input
                              value={item.itemName}
                              onChange={(e) =>
                                handleItemChange(
                                  index,
                                  "itemName",
                                  e.target.value,
                                )
                              }
                              placeholder="Enter product name"
                              required
                            />
                          </label>

                          <div className="pr-full">
                            <button
                              type="button"
                              className="pr-add-item-button"
                              onClick={addItem}>
                              <Plus size={15} /> Add Product
                            </button>
                          </div>

                          <label>
                            Item Category *
                            <select
                              value={item.itemCategory}
                              onChange={(e) =>
                                handleItemChange(
                                  index,
                                  "itemCategory",
                                  e.target.value,
                                )
                              }
                              required>
                              <option value="">Select category</option>
                              {categories.map((category) => (
                                <option
                                  key={category.id}
                                  value={category.category_name}>
                                  {category.category_name}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label>
                            Brand Preference
                            <input
                              value={item.brandPreference}
                              onChange={(e) =>
                                handleItemChange(
                                  index,
                                  "brandPreference",
                                  e.target.value,
                                )
                              }
                              placeholder="Example: Dell / HP"
                            />
                          </label>

                          <label className="pr-full">
                            Specification
                            <textarea
                              value={item.specification}
                              onChange={(e) =>
                                handleItemChange(
                                  index,
                                  "specification",
                                  e.target.value,
                                )
                              }
                              placeholder="Example: Intel Core i5, 16GB RAM, 512GB SSD"
                              rows="2"
                            />
                          </label>

                          <label>
                            Quantity *
                            <input
                              type="number"
                              min="1"
                              step="1"
                              value={item.quantity}
                              onChange={(e) =>
                                handleItemChange(
                                  index,
                                  "quantity",
                                  e.target.value,
                                )
                              }
                              onKeyDown={(e) => {
                                if (["-", "+", "e", "E", "."].includes(e.key)) {
                                  e.preventDefault();
                                }
                              }}
                              required
                            />
                          </label>

                          <label>
                            Unit *
                            <select
                              value={item.unit}
                              onChange={(e) =>
                                handleItemChange(index, "unit", e.target.value)
                              }
                              required>
                              <option>Pieces</option>
                              <option>Boxes</option>
                              <option>Sets</option>
                              <option>Packets</option>
                              <option>Units</option>
                              <option>Pairs</option>
                            </select>
                          </label>

                          <label>
                            Estimated Unit Price (₹) *
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.estimatedUnitPrice}
                              onChange={(e) =>
                                handleItemChange(
                                  index,
                                  "estimatedUnitPrice",
                                  e.target.value,
                                )
                              }
                              required
                            />
                          </label>

                          <label>
                            Estimated Total
                            <input readOnly value={currency(itemTotal(item))} />
                          </label>

                          <label className="pr-full">
                            Description
                            <textarea
                              value={item.description}
                              onChange={(e) =>
                                handleItemChange(
                                  index,
                                  "description",
                                  e.target.value,
                                )
                              }
                              placeholder="Enter product description"
                              rows="2"
                            />
                          </label>

                          <label className="pr-full">
                            Remarks
                            <textarea
                              value={item.remarks}
                              onChange={(e) =>
                                handleItemChange(
                                  index,
                                  "remarks",
                                  e.target.value,
                                )
                              }
                              placeholder="Additional remarks"
                              rows="2"
                            />
                          </label>
                        </div>
                      </div>
                    ))}

                    <div className="pr-form-estimated-total">
                      <span>Total Estimated Requisition Value</span>
                      <strong>{currency(totalFormValue)}</strong>
                    </div>
                  </div>

                  {/* DELIVERY INFORMATION */}
                  <div className="pr-form-section">
                    <div className="pr-form-section-title">
                      <Truck size={17} />
                      <h3>Delivery Information</h3>
                    </div>

                    <div className="pr-form-grid">
                      <label>
                        Delivery Location
                        <input
                          name="deliveryLocation"
                          value={form.deliveryLocation}
                          onChange={handleChange}
                          placeholder="Example: Coimbatore Office"
                        />
                      </label>

                      <label>
                        Delivery Department
                        <input
                          name="deliveryDepartment"
                          value={form.deliveryDepartment}
                          onChange={handleChange}
                          placeholder="Enter delivery department"
                        />
                      </label>

                      <label>
                        Required Delivery Date
                        <input
                          type="date"
                          name="requiredDeliveryDate"
                          min={today()}
                          value={form.requiredDeliveryDate}
                          onChange={handleChange}
                        />
                      </label>

                      <label className="pr-full">
                        Delivery Address
                        <textarea
                          name="deliveryAddress"
                          value={form.deliveryAddress}
                          onChange={handleChange}
                          placeholder="Enter complete delivery address"
                          rows="2"
                        />
                      </label>

                      <label className="pr-full">
                        Delivery Instructions
                        <textarea
                          name="deliveryInstructions"
                          value={form.deliveryInstructions}
                          onChange={handleChange}
                          placeholder="Enter delivery instructions"
                          rows="2"
                        />
                      </label>
                    </div>
                  </div>

                  {/* APPROVAL FIELDS ARE NOT EMPLOYEE-EDITABLE */}
                  <div className="pr-approval-note">
                    <Clock size={17} />
                    <div>
                      <strong>Approval Workflow</strong>
                      <p>
                        After submission, the requisition will be routed for
                        approval. Department Head, Approved By, Approval Status
                        and Approval Remarks are maintained by the approval
                        process.
                      </p>
                    </div>
                  </div>

                  {formError && (
                    <div className="pr-form-error">
                      <AlertCircle size={16} /> {formError}
                    </div>
                  )}

                  <div className="pr-modal-actions">
                    <button
                      type="button"
                      onClick={closeModal}
                      disabled={saving}>
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="pr-submit-button"
                      disabled={saving}>
                      {saving
                        ? "Saving..."
                        : editingId
                          ? "Update Requisition"
                          : "Submit Requisition"}
                    </button>
                  </div>
                </form>
              )}

              {modal === "details" && (
                <div className="pr-details">
                  {detailsLoading || !selected ? (
                    <div className="pr-empty">
                      <Loader2 className="pr-loading-icon" />
                      <p>Loading requisition details...</p>
                    </div>
                  ) : (
                    <>
                      <div className="pr-detail-banner">
                        <FileText size={28} />
                        <div>
                          <h3>{selected.pr_number}</h3>
                          <span>
                            Request Date: {dateFormat(selected.request_date)}
                          </span>
                          <span
                            className={`pr-status ${statusClass(statusOf(selected))}`}>
                            {statusOf(selected)}
                          </span>
                        </div>
                      </div>

                      <div className="pr-detail-section">
                        <h3>
                          <ClipboardList size={17} /> Requisition Information
                        </h3>
                        <div className="pr-detail-grid">
                          {[
                            ["Requested By", selected.requested_by],
                            ["Employee ID", selected.employee_id],
                            ["Department", selected.department],
                            ["Priority", selected.priority],
                            ["Request Type", selected.request_type],
                            [
                              "Required By Date",
                              dateFormat(selected.required_by_date),
                            ],
                            ["Purpose", selected.purpose],
                          ].map(([label, value]) => (
                            <div key={label}>
                              <small>{label}</small>
                              <strong>{value || "—"}</strong>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="pr-detail-section">
                        <h3>
                          <Package size={17} /> Requested Products
                        </h3>
                        {itemsOf(selected).map((item, index) => (
                          <div
                            className="pr-detail-item"
                            key={item.id || index}>
                            <div className="pr-detail-item-heading">
                              <strong>
                                {index + 1}. {itemName(item)}
                              </strong>
                              <span>
                                {item.quantity} {item.unit}
                              </span>
                            </div>
                            <div className="pr-detail-grid">
                              {[
                                ["Category", item.item_category],
                                ["Brand Preference", item.brand_preference],
                                ["Specification", item.specification],
                                ["Quantity", `${item.quantity} ${item.unit}`],
                                [
                                  "Estimated Unit Price",
                                  currency(item.estimated_unit_price),
                                ],
                                ["Estimated Total", currency(itemTotal(item))],
                                ["Description", item.description],
                                ["Remarks", item.remarks],
                              ].map(([label, value]) => (
                                <div key={label}>
                                  <small>{label}</small>
                                  <strong>{value || "—"}</strong>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                        <div className="pr-form-estimated-total">
                          <span>Total Estimated Value</span>
                          <strong>{currency(requestTotal(selected))}</strong>
                        </div>
                      </div>

                      <div className="pr-detail-section">
                        <h3>
                          <Truck size={17} /> Delivery Information
                        </h3>
                        <div className="pr-detail-grid">
                          {[
                            ["Delivery Location", selected.delivery_location],
                            [
                              "Delivery Department",
                              selected.delivery_department,
                            ],
                            [
                              "Required Delivery Date",
                              dateFormat(selected.required_delivery_date),
                            ],
                            ["Delivery Address", selected.delivery_address],
                            [
                              "Delivery Instructions",
                              selected.delivery_instructions,
                            ],
                          ].map(([label, value]) => (
                            <div key={label}>
                              <small>{label}</small>
                              <strong>{value || "—"}</strong>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="pr-detail-section">
                        <h3>
                          <CheckCircle2 size={17} /> Approval Information
                        </h3>
                        <div className="pr-detail-grid">
                          {[
                            ["Approval Status", selected.approval_status],
                            ["Department Head", selected.department_head],
                            ["Approved By", selected.approved_by],
                            ["Approval Remarks", selected.approval_remarks],
                          ].map(([label, value]) => (
                            <div key={label}>
                              <small>{label}</small>
                              <strong>{value || "—"}</strong>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="pr-modal-actions">
                        <button onClick={closeModal}>Close</button>
                        {["Draft", "Pending Approval"].includes(
                          statusOf(selected),
                        ) && (
                          <button
                            className="pr-submit-button"
                            onClick={() => openEdit(selected)}>
                            <Pencil size={15} /> Edit Requisition
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {modal === "cancel" && pendingCancel && (
                <div className="pr-delete-content">
                  <div className="pr-delete-icon">
                    <Trash2 size={28} />
                  </div>
                  <h3>Cancel this requisition?</h3>
                  <p>
                    Are you sure you want to cancel
                    <strong> {pendingCancel.pr_number}</strong>?
                  </p>
                  <div className="pr-modal-actions center">
                    <button onClick={closeModal} disabled={saving}>
                      Keep Request
                    </button>
                    <button
                      className="pr-confirm-delete"
                      onClick={confirmCancel}
                      disabled={saving}>
                      {saving ? "Cancelling..." : "Confirm Cancel"}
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


