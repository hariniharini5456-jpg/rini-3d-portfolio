import React, { useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Plus,
  SlidersHorizontal,
  Pencil,
  Trash2,
  Eye,
  X,
  Building2,
  Mail,
  Phone,
  MapPin,
  Hash,
  Users,
  CheckCircle2,
  RotateCcw,
  AlertCircle,
  UserRound,
} from "lucide-react";
import "./Suppliers.css";

const API_URL = import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com";

const emptyForm = {
  name: "",
  companyName: "",
  departmentName: "",
  contact: "",
  gender: "Male",
  email: "",
  phone: "",
  address: "",
  gst: "",
  status: "Active",
};

const normalizeSupplier = (row) => ({
  id: row.id,
  supplierCode: row.supplier_code || row.supplierCode || "",
  name: row.supplier_name || row.name || "",
  companyName: row.company_name || row.companyName || "",
  departmentName: row.department_name || row.departmentName || "",
  contact: row.contact_person || row.contactPerson || row.contact || "",
  gender: row.gender || "Male",
  email: row.email || "",
  phone: row.phone || "",
  address: row.address || "",
  gst: row.gst_number || row.gstNumber || row.gst || "",
  status:
    String(row.status || "active").toLowerCase() === "active"
      ? "Active"
      : "Inactive",
});

const getApiError = async (response) => {
  const data = await response.json().catch(() => ({}));
  return data.message || data.error || "Something went wrong.";
};

function Suppliers() {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [modal, setModal] = useState("");
  const [selected, setSelected] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState(emptyForm);
  const [notice, setNotice] = useState(null);
  const [formError, setFormError] = useState("");

  // ======================================
  // NOTIFICATIONS
  // ======================================

  const showNotice = (message, type = "success") => {
    setNotice({ message, type });
  };

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  // ======================================
  // FETCH SUPPLIERS
  // ======================================

  const fetchSuppliers = async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);

      const response = await fetch(`${API_URL}/api/suppliers`);

      if (!response.ok) {
        throw new Error(await getApiError(response));
      }

      const data = await response.json();
      const rows = Array.isArray(data)
        ? data
        : data.suppliers || data.data || [];

      setSuppliers(rows.map(normalizeSupplier));
    } catch (error) {
      showNotice(error.message || "Unable to load suppliers.", "error");
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  // ======================================
  // SEARCH AND FILTER
  // ======================================

  const filteredSuppliers = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return suppliers.filter((supplier) => {
      const searchableValues = [
        supplier.supplierCode,
        supplier.id,
        supplier.name,
        supplier.companyName,
        supplier.departmentName,
        supplier.contact,
        supplier.email,
        supplier.phone,
        supplier.address,
        supplier.gst,
        supplier.status,
      ];

      const matchesSearch = searchableValues.some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(keyword),
      );

      const matchesStatus =
        statusFilter === "All" || supplier.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [suppliers, search, statusFilter]);

  const activeCount = suppliers.filter(
    (supplier) => supplier.status === "Active",
  ).length;

  const inactiveCount = suppliers.length - activeCount;

  // ======================================
  // MODAL HANDLERS
  // ======================================

  const closeModal = () => {
    if (saving || deleting) return;

    setModal("");
    setSelected(null);
    setPendingDelete(null);
    setEditingId(null);
    setFormError("");
  };

  const openAddModal = () => {
    setForm(emptyForm);
    setEditingId(null);
    setFormError("");
    setModal("form");
  };

  const openEditModal = (supplier) => {
    setEditingId(supplier.id);

    setForm({
      name: supplier.name || "",
      companyName: supplier.companyName || "",
      departmentName: supplier.departmentName || "",
      contact: supplier.contact || "",
      gender: supplier.gender || "Male",
      email: supplier.email || "",
      phone: supplier.phone || "",
      address: supplier.address || "",
      gst: supplier.gst || "",
      status: supplier.status || "Active",
    });

    setSelected(null);
    setFormError("");
    setModal("form");
  };

  const openDetails = (supplier) => {
    setSelected(supplier);
    setModal("details");
  };

  const openDeleteModal = (supplier) => {
    setPendingDelete(supplier);
    setModal("delete");
  };

  // ======================================
  // FORM HANDLER
  // ======================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "phone" && !/^\d{0,10}$/.test(value)) {
      return;
    }

    const nextValue =
      name === "gst" ? value.toUpperCase().replace(/\s/g, "") : value;

    setForm((previous) => ({
      ...previous,
      [name]: nextValue,
    }));

    setFormError("");
  };

  // ======================================
  // VALIDATION
  // ======================================

  const validateForm = () => {
    const name = form.name.trim();
    const company = form.companyName.trim();
    const department = form.departmentName.trim();
    const contact = form.contact.trim();
    const email = form.email.trim().toLowerCase();
    const phone = form.phone.trim();
    const gst = form.gst.trim().toUpperCase();

    if (!/^[A-Za-z][A-Za-z .&'-]{1,99}$/.test(name)) {
      return "Supplier name must contain at least 2 valid characters.";
    }

    if (!/^[A-Za-z0-9][A-Za-z0-9 .&,'()-]{1,149}$/.test(company)) {
      return "Please enter a valid company name.";
    }

    if (!/^[A-Za-z0-9][A-Za-z0-9 &,'()/.-]{1,99}$/.test(department)) {
      return "Please enter a valid supply category or department.";
    }

    if (!/^[A-Za-z][A-Za-z .'-]{1,79}$/.test(contact)) {
      return "Please enter a valid contact person name.";
    }

    if (!/^[6-9]\d{9}$/.test(phone)) {
      return "Mobile number must be a valid 10-digit Indian number.";
    }

    if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email)) {
      return "Please enter a valid email address.";
    }

    if (gst && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i.test(gst)) {
      return "GSTIN must be a valid 15-character GST number.";
    }

    const duplicateEmail = suppliers.some(
      (supplier) =>
        supplier.email.toLowerCase() === email &&
        String(supplier.id) !== String(editingId),
    );

    if (duplicateEmail) return "This email address is already registered.";

    const duplicatePhone = suppliers.some(
      (supplier) =>
        supplier.phone === phone && String(supplier.id) !== String(editingId),
    );

    if (duplicatePhone) return "This mobile number is already registered.";

    return "";
  };

  // ======================================
  // ADD / UPDATE SUPPLIER
  // ======================================

  const saveSupplier = async (e) => {
    e.preventDefault();

    const validationMessage = validateForm();

    if (validationMessage) {
      setFormError(validationMessage);
      return;
    }

    const payload = {
      name: form.name.trim(),
      companyName: form.companyName.trim(),
      departmentName: form.departmentName.trim(),
      contactPerson: form.contact.trim(),
      gender: form.gender,
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      gstNumber: form.gst.trim().toUpperCase(),
      status: form.status.toLowerCase(),
    };

    try {
      setSaving(true);

      const response = await fetch(
        editingId
          ? `${API_URL}/api/suppliers/${editingId}`
          : `${API_URL}/api/suppliers`,
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      if (!response.ok) {
        throw new Error(await getApiError(response));
      }

      const wasEditing = Boolean(editingId);

      await fetchSuppliers(false);

      setModal("");
      setEditingId(null);
      setForm(emptyForm);
      setFormError("");

      showNotice(
        wasEditing
          ? "Supplier updated successfully."
          : "Supplier added successfully. Supplier code generated automatically.",
      );
    } catch (error) {
      setFormError(error.message || "Unable to save supplier.");
    } finally {
      setSaving(false);
    }
  };

  // ======================================
  // DELETE SUPPLIER
  // ======================================

  const confirmDelete = async () => {
    if (!pendingDelete || deleting) return;

    try {
      setDeleting(true);

      const response = await fetch(
        `${API_URL}/api/suppliers/${pendingDelete.id}`,
        { method: "DELETE" },
      );

      if (!response.ok) {
        throw new Error(await getApiError(response));
      }

      const supplierName = pendingDelete.name;

      setSuppliers((previous) =>
        previous.filter((supplier) => supplier.id !== pendingDelete.id),
      );

      setModal("");
      setPendingDelete(null);
      showNotice(`${supplierName} deleted successfully.`);
    } catch (error) {
      showNotice(error.message || "Unable to delete supplier.", "error");
    } finally {
      setDeleting(false);
    }
  };

  // ======================================
  // RESET FILTERS
  // ======================================

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("All");
  };

  // ======================================
  // AVATAR
  // ======================================

  const Avatar = ({ supplier, large = false }) => (
    <div
      className={`supplier-avatar emoji-avatar ${
        supplier.gender === "Female" ? "female-avatar" : "male-avatar"
      } ${large ? "large" : ""}`}>
      {supplier.gender === "Female" ? "👩🏻‍💼" : "👨🏻‍💼"}
    </div>
  );

  // ======================================
  // SUPPLIER CARD
  // ======================================

  const SupplierCard = ({ supplier, index }) => (
    <motion.article
      className="supplier-profile-card"
      key={`${supplier.id}-${index}`}
      whileHover={{ y: -8, scale: 1.02 }}
      transition={{ duration: 0.25 }}>
      <div className="supplier-card-top">
        <Avatar supplier={supplier} />
        <span
          className={`supplier-status ${
            supplier.status === "Active" ? "is-active" : "is-inactive"
          }`}>
          {supplier.status}
        </span>
      </div>

      <h3>{supplier.name}</h3>

      <div className="supplier-code-badge">
        <Hash size={13} />
        <span>{supplier.supplierCode || "Code unavailable"}</span>
      </div>

      <div className="supplier-card-email">
        <Building2 size={14} />
        <span title={supplier.departmentName}>
          {supplier.departmentName || "Category not provided"}
        </span>
      </div>

      <div className="supplier-card-email">
        <Mail size={14} />
        <span title={supplier.email}>{supplier.email}</span>
      </div>

      <div className="supplier-card-contact">
        <Phone size={14} />
        <span>{supplier.phone}</span>
      </div>

      <div className="supplier-card-actions">
        <button
          className="view-detail-btn"
          onClick={() => openDetails(supplier)}
          type="button">
          <Eye size={15} />
          Details
        </button>

        <button
          className="supplier-icon-btn edit"
          title="Edit Supplier"
          onClick={() => openEditModal(supplier)}
          type="button">
          <Pencil size={15} />
        </button>

        <button
          className="supplier-icon-btn delete"
          title="Delete Supplier"
          onClick={() => openDeleteModal(supplier)}
          type="button">
          <Trash2 size={15} />
        </button>
      </div>
    </motion.article>
  );

  // ======================================
  // MAIN UI
  // ======================================

  return (
    <div className="supplier-page">
      <motion.div
        className="supplier-page-header"
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}>
        <div>
          <span className="supplier-breadcrumb">PROCUREMENT / SUPPLIERS</span>
          <h1>Supplier Management</h1>
          <p>Discover, manage and maintain your supplier relationships.</p>
        </div>

        <div className="supplier-total-badge">
          <Users size={17} />
          <strong>{suppliers.length} Suppliers</strong>
        </div>
      </motion.div>

      {/* SEARCH AND FILTER */}

      <motion.div
        className="supplier-control-bar"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}>
        <div className="supplier-search-box">
          <Search size={19} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search supplier, code, company, category, email, phone..."
          />
          {search && (
            <button type="button" onClick={() => setSearch("")}>
              <X size={16} />
            </button>
          )}
        </div>

        <div className="supplier-filter-box">
          <SlidersHorizontal size={17} />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        <button
          className="supplier-reset-btn"
          onClick={resetFilters}
          type="button">
          <RotateCcw size={15} />
          Reset
        </button>

        <button
          className="supplier-add-button"
          onClick={openAddModal}
          type="button">
          <Plus size={19} />
          Add Supplier
        </button>
      </motion.div>

      {/* SUMMARY */}

      <div className="supplier-summary">
        <motion.div
          className="supplier-summary-card"
          animate={{ y: [0, -7, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}>
          <span className="summary-icon teal">
            <Building2 />
          </span>
          <div>
            <small>Total Suppliers</small>
            <h2>{suppliers.length}</h2>
          </div>
        </motion.div>

        <motion.div
          className="supplier-summary-card"
          animate={{ y: [0, -7, 0] }}
          transition={{
            duration: 4.5,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 0.5,
          }}>
          <span className="summary-icon green">
            <CheckCircle2 />
          </span>
          <div>
            <small>Active Suppliers</small>
            <h2>{activeCount}</h2>
          </div>
        </motion.div>

        <motion.div
          className="supplier-summary-card"
          animate={{ y: [0, -7, 0] }}
          transition={{
            duration: 4.2,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 1,
          }}>
          <span className="summary-icon orange">
            <Users />
          </span>
          <div>
            <small>Inactive Suppliers</small>
            <h2>{inactiveCount}</h2>
          </div>
        </motion.div>
      </div>

      {/* DIRECTORY */}

      <section className="supplier-directory-section">
        <div className="supplier-section-heading">
          <div>
            <h2>Suppliers Directory</h2>
            <p>Explore and manage your registered supplier profiles.</p>
          </div>
          <span className="supplier-live-count">
            {filteredSuppliers.length} Results
          </span>
        </div>

        <div className="supplier-marquee">
          {loading ? (
            <div className="supplier-no-results">
              <p>Loading suppliers...</p>
            </div>
          ) : filteredSuppliers.length > 0 ? (
            <div
              className={`supplier-marquee-track ${filteredSuppliers.length === 1 ? "single-card" : ""}`}>
              {filteredSuppliers.map((supplier, index) => (
                <SupplierCard
                  supplier={supplier}
                  index={index}
                  key={supplier.id}
                />
              ))}

              {filteredSuppliers.length > 1 &&
                filteredSuppliers.map((supplier, index) => (
                  <SupplierCard
                    supplier={supplier}
                    index={`duplicate-${index}`}
                    key={`duplicate-${supplier.id}`}
                  />
                ))}
            </div>
          ) : (
            <div className="supplier-no-results">
              <Users size={35} />
              <h3>No suppliers found</h3>
              <p>Try another search or add a new supplier.</p>
              <button onClick={resetFilters} type="button">
                Clear Filters
              </button>
            </div>
          )}
        </div>

        <div className="supplier-marquee-caption">
          <span className="marquee-indicator"></span>
          Moving Supplier Profiles
          <span className="marquee-hint">Hover over a card to pause</span>
        </div>
      </section>

      {/* TOAST */}

      <AnimatePresence>
        {notice && (
          <motion.div
            className={`supplier-toast ${notice.type === "error" ? "error-toast" : ""}`}
            initial={{ opacity: 0, y: 25, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20 }}>
            {notice.type === "error" ? (
              <AlertCircle size={18} />
            ) : (
              <CheckCircle2 size={18} />
            )}
            <span>{notice.message}</span>
            <button onClick={() => setNotice(null)} type="button">
              <X size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODALS */}

      <AnimatePresence>
        {modal && (
          <motion.div
            className="supplier-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}>
            <motion.div
              className="supplier-modal"
              initial={{ opacity: 0, scale: 0.9, y: 25 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ duration: 0.25 }}>
              <div className="supplier-modal-header">
                <div>
                  <span>PROCUREMENT / SUPPLIERS</span>
                  <h2>
                    {modal === "form"
                      ? editingId
                        ? "Edit Supplier"
                        : "Add New Supplier"
                      : modal === "details"
                        ? "Supplier Details"
                        : "Delete Supplier"}
                  </h2>
                </div>
                <button
                  onClick={closeModal}
                  type="button"
                  disabled={saving || deleting}>
                  <X />
                </button>
              </div>

              {/* ADD / EDIT */}

              {modal === "form" && (
                <form onSubmit={saveSupplier}>
                  <div className="supplier-form-grid">
                    <label>
                      Supplier Name *
                      <input
                        name="name"
                        value={form.name}
                        onChange={handleChange}
                        placeholder="Enter supplier name"
                        maxLength={100}
                        required
                      />
                    </label>

                    <label>
                      Company Name *
                      <input
                        name="companyName"
                        value={form.companyName}
                        onChange={handleChange}
                        placeholder="Enter company name"
                        maxLength={150}
                        required
                      />
                    </label>

                    <label>
                      Supply Category *
                      <input
                        name="departmentName"
                        value={form.departmentName}
                        onChange={handleChange}
                        placeholder="e.g. Electronics, Furniture"
                        maxLength={100}
                        required
                      />
                    </label>

                    <label>
                      Contact Person *
                      <input
                        name="contact"
                        value={form.contact}
                        onChange={handleChange}
                        placeholder="Enter contact person"
                        maxLength={80}
                        required
                      />
                    </label>

                    <label>
                      Contact Person Gender *
                      <select
                        name="gender"
                        value={form.gender}
                        onChange={handleChange}>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </label>

                    <label>
                      Email Address *
                      <input
                        type="email"
                        name="email"
                        value={form.email}
                        onChange={handleChange}
                        placeholder="supplier@example.com"
                        maxLength={150}
                        required
                      />
                    </label>

                    <label>
                      Mobile Number *
                      <input
                        type="tel"
                        name="phone"
                        value={form.phone}
                        onChange={handleChange}
                        placeholder="10-digit mobile number"
                        maxLength={10}
                        inputMode="numeric"
                        required
                      />
                    </label>

                    <label>
                      GST Number
                      <input
                        name="gst"
                        value={form.gst}
                        onChange={handleChange}
                        placeholder="Enter GST number"
                        maxLength={15}
                      />
                    </label>

                    <label>
                      Supplier Status
                      <select
                        name="status"
                        value={form.status}
                        onChange={handleChange}>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </label>

                    <label className="supplier-address-label">
                      Address
                      <textarea
                        name="address"
                        value={form.address}
                        onChange={handleChange}
                        placeholder="Enter complete supplier address"
                        rows="3"
                      />
                    </label>
                  </div>

                  {formError && (
                    <div className="supplier-form-error">
                      <AlertCircle size={16} />
                      {formError}
                    </div>
                  )}

                  <div className="supplier-modal-actions">
                    <button
                      type="button"
                      onClick={closeModal}
                      disabled={saving}>
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="save-supplier-btn"
                      disabled={saving}>
                      {saving
                        ? "Saving..."
                        : editingId
                          ? "Update Supplier"
                          : "Save Supplier"}
                    </button>
                  </div>
                </form>
              )}

              {/* DETAILS */}

              {modal === "details" && selected && (
                <div className="supplier-detail-content">
                  <div className="supplier-detail-profile">
                    <Avatar supplier={selected} large />
                    <div>
                      <h3>{selected.name}</h3>

                      <div className="supplier-detail-code">
                        <Hash size={14} />
                        <span>Supplier Code:</span>
                        <strong>
                          {selected.supplierCode || "Code unavailable"}
                        </strong>
                      </div>

                      <span
                        className={`supplier-status ${selected.status === "Active" ? "is-active" : "is-inactive"}`}>
                        {selected.status}
                      </span>
                    </div>
                  </div>

                  <div className="supplier-detail-grid">
                    <div>
                      <Building2 />
                      <small>Company Name</small>
                      <strong>{selected.companyName || "Not provided"}</strong>
                    </div>
                    <div>
                      <Building2 />
                      <small>Supply Category</small>
                      <strong>
                        {selected.departmentName || "Not provided"}
                      </strong>
                    </div>
                    <div>
                      <Users />
                      <small>Contact Person</small>
                      <strong>{selected.contact || "Not provided"}</strong>
                    </div>
                    <div>
                      <Mail />
                      <small>Email Address</small>
                      <strong>{selected.email || "Not provided"}</strong>
                    </div>
                    <div>
                      <Phone />
                      <small>Mobile Number</small>
                      <strong>{selected.phone || "Not provided"}</strong>
                    </div>
                    <div>
                      <Hash />
                      <small>GST Number</small>
                      <strong>{selected.gst || "Not provided"}</strong>
                    </div>
                    <div>
                      <UserRound />
                      <small>Contact Gender</small>
                      <strong>{selected.gender || "Not provided"}</strong>
                    </div>
                    <div className="detail-address">
                      <MapPin />
                      <small>Address</small>
                      <strong>{selected.address || "Not provided"}</strong>
                    </div>
                  </div>

                  <div className="supplier-modal-actions">
                    <button onClick={closeModal} type="button">
                      Close
                    </button>
                    <button
                      className="save-supplier-btn"
                      onClick={() => openEditModal(selected)}
                      type="button">
                      <Pencil size={15} /> Edit Supplier
                    </button>
                  </div>
                </div>
              )}

              {/* DELETE */}

              {modal === "delete" && pendingDelete && (
                <div className="supplier-delete-content">
                  <div className="delete-icon-circle">
                    <Trash2 size={28} />
                  </div>
                  <h3>Delete Supplier?</h3>
                  <p>
                    Are you sure you want to delete
                    <strong> {pendingDelete.name}</strong>? This action cannot
                    be undone.
                  </p>

                  <div className="supplier-modal-actions">
                    <button
                      onClick={closeModal}
                      type="button"
                      disabled={deleting}>
                      Cancel
                    </button>
                    <button
                      className="confirm-delete-btn"
                      onClick={confirmDelete}
                      type="button"
                      disabled={deleting}>
                      <Trash2 size={15} />
                      {deleting ? "Deleting..." : "Delete Supplier"}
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

export default Suppliers;


