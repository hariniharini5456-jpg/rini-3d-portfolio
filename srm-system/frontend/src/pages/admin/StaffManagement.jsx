import React, { useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Plus,
  Users,
  UserCheck,
  UserX,
  X,
  Mail,
  Phone,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Eye,
  Filter,
  UserRound,
  MapPin,
  RefreshCw,
  Pencil,
  Trash2,
  ShieldCheck,
  LockKeyhole,
  Hash,
  AlertCircle,
} from "lucide-react";
import "./StaffManagement.css";

const API_URL = import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com";
const STAFF_API = `${API_URL}/api/staff`;

const departments = [
  "Purchase",
  "Sales",
  "Accounts",
  "Warehouse",
  "Administration",
  "Human Resources",
];

const emptyForm = {
  name: "",
  email: "",
  password: "",
  staff_code: "",
  phone: "",
  department: "Purchase",
  designation: "",
  joining_date: "",
  address: "",
};
const getToken = () => {
  return (
    sessionStorage.getItem("procureflow_token") ||
    localStorage.getItem("procureflow_token") ||
    localStorage.getItem("token") ||
    localStorage.getItem("authToken") ||
    localStorage.getItem("accessToken") ||
    ""
  );
};

const getAvatar = (employee) => (employee.gender === "male" ? "👨🏻‍💼" : "👩🏻‍💼");

const formatDate = (date) => {
  if (!date) return "Not provided";

  const value = String(date).slice(0, 10);
  const parsed = new Date(`${value}T00:00:00`);

  if (Number.isNaN(parsed.getTime())) return value;

  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const normalizeEmployee = (item) => ({
  id: item.id,
  userId: item.user_id,
  staffCode: item.staff_code || "",
  name: item.name || "",
  email: item.email || "",
  phone: item.phone || "",
  role: item.designation || "Not assigned",
  department: item.department || "Unassigned",
  status: String(item.status || "inactive").toLowerCase(),
  joined: item.joining_date,
  address: item.address || "",
  location: item.address || "Not provided",
  createdAt: item.created_at,
});

async function apiRequest(url, options = {}) {
  const token = getToken();

  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    const responseText = await response.text();

    throw new Error(
      response.status === 401
        ? "Your login session has expired. Please log in again."
        : `Server returned an unexpected response (${response.status}). Check the API route.`,
    );
  }

  const result = await response.json();

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Something went wrong.");
  }

  return result;
}

function StaffManagement() {
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);

  const [formData, setFormData] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // ==========================================
  // FETCH STAFF FROM DATABASE
  // ==========================================

  const fetchStaff = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const result = await apiRequest(STAFF_API);

      const staffRows = Array.isArray(result.data)
        ? result.data
        : Array.isArray(result.staff)
          ? result.staff
          : [];

      setEmployees(staffRows.map(normalizeEmployee));
    } catch (err) {
      setError(err.message || "Unable to load staff records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  // ==========================================
  // STATISTICS
  // ==========================================

  const activeCount = employees.filter(
    (employee) => employee.status === "active",
  ).length;

  const inactiveCount = employees.filter(
    (employee) => employee.status !== "active",
  ).length;

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredEmployees = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return employees.filter((employee) => {
      const searchableFields = [
        employee.name,
        employee.staffCode,
        employee.role,
        employee.department,
        employee.email,
        employee.phone,
        employee.status,
        employee.address,
      ];

      const matchesSearch =
        !searchText ||
        searchableFields.some((field) =>
          String(field || "")
            .toLowerCase()
            .includes(searchText),
        );

      const matchesDepartment =
        departmentFilter === "All" || employee.department === departmentFilter;

      const matchesStatus =
        statusFilter === "All" ||
        employee.status === statusFilter.toLowerCase();

      return matchesSearch && matchesDepartment && matchesStatus;
    });
  }, [employees, search, departmentFilter, statusFilter]);

  // ==========================================
  // FORM HANDLERS
  // ==========================================

  const handleFormChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: name === "phone" ? value.replace(/\D/g, "").slice(0, 10) : value,
    }));
  };

  const openAddModal = () => {
    setEditingEmployee(null);
    setFormData({ ...emptyForm });
    setError("");
    setShowFormModal(true);
  };

  const openEditModal = (employee) => {
    setEditingEmployee(employee);

    setFormData({
      name: employee.name,
      email: employee.email,
      password: "",
      staff_code: employee.staffCode,
      phone: employee.phone,
      department: employee.department,
      designation: employee.role === "Not assigned" ? "" : employee.role,
      joining_date: employee.joined ? String(employee.joined).slice(0, 10) : "",
      address: employee.address,
    });

    setSelectedEmployee(null);
    setError("");
    setShowFormModal(true);
  };

  const closeFormModal = () => {
    if (saving) return;

    setShowFormModal(false);
    setEditingEmployee(null);
    setFormData({ ...emptyForm });
  };

  // ==========================================
  // CREATE / UPDATE STAFF
  // ==========================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (saving) return;

    if (!formData.name.trim() || !formData.email.trim()) {
      setError("Please enter the employee name and email.");
      return;
    }

    if (!editingEmployee && !formData.password.trim()) {
      setError("Password is required for a new staff account.");
      return;
    }

    if (!editingEmployee && formData.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (!editingEmployee && !formData.staff_code.trim()) {
      setError("Staff Code is required.");
      return;
    }

    if (formData.phone && !/^[6-9]\d{9}$/.test(formData.phone)) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }

    const payload = {
      name: formData.name.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      department: formData.department,
      designation: formData.designation.trim(),
      joining_date: formData.joining_date || null,
      address: formData.address.trim(),
    };

    if (!editingEmployee) {
      payload.staff_code = formData.staff_code.trim();
      payload.password = formData.password;
    }

    try {
      setSaving(true);
      setError("");

      const isEditing = Boolean(editingEmployee);

      await apiRequest(
        isEditing ? `${STAFF_API}/${editingEmployee.id}` : STAFF_API,
        {
          method: isEditing ? "PUT" : "POST",
          body: JSON.stringify(payload),
        },
      );

      setSuccessMessage(
        isEditing
          ? "Staff details updated successfully."
          : "New staff account created successfully.",
      );

      closeFormModal();
      await fetchStaff();
    } catch (err) {
      setError(err.message || "Unable to save staff details.");
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // ACTIVATE / DEACTIVATE
  // ==========================================

  const handleStatusChange = async (employee) => {
    const nextStatus = employee.status === "active" ? "inactive" : "active";

    const confirmed = window.confirm(
      `Are you sure you want to ${nextStatus} ${employee.name}?`,
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);
      setError("");

      await apiRequest(`${STAFF_API}/${employee.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });

      setSuccessMessage(`${employee.name} is now ${nextStatus}.`);

      setSelectedEmployee(null);
      await fetchStaff();
    } catch (err) {
      setError(err.message || "Unable to update staff status.");
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // SOFT DELETE STAFF
  // ==========================================

  const handleDelete = async (employee) => {
    const confirmed = window.confirm(
      `Deactivate ${employee.name}'s staff account? This will mark the account inactive.`,
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);
      setError("");

      await apiRequest(`${STAFF_API}/${employee.id}`, {
        method: "DELETE",
      });

      setSuccessMessage(`${employee.name}'s account was deactivated.`);

      setSelectedEmployee(null);
      await fetchStaff();
    } catch (err) {
      setError(err.message || "Unable to deactivate staff account.");
    } finally {
      setActionLoading(false);
    }
  };

  const closeProfile = () => setSelectedEmployee(null);

  // ==========================================
  // UI
  // ==========================================

  return (
    <div className="staff-page">
      {/* PAGE HEADER */}
      <div className="staff-heading">
        <div>
          <span className="staff-eyebrow">TEAM MANAGEMENT</span>
          <h1>Staff Management</h1>
          <p>
            Manage employee accounts, roles, departments and access details.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button
            type="button"
            className="staff-cancel-btn"
            onClick={fetchStaff}
            disabled={loading}>
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            type="button"
            className="staff-add-btn"
            onClick={openAddModal}>
            <Plus size={18} />
            Add Employee
          </button>
        </div>
      </div>

      {/* ALERTS */}
      <AnimatePresence>
        {error && (
          <motion.div
            className="staff-error-message"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}>
            <AlertCircle size={18} />
            <span>{error}</span>
            <button type="button" onClick={() => setError("")}>
              <X size={16} />
            </button>
          </motion.div>
        )}

        {successMessage && (
          <motion.div
            className="staff-success-message"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}>
            <ShieldCheck size={18} />
            <span>{successMessage}</span>
            <button type="button" onClick={() => setSuccessMessage("")}>
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* STATISTICS */}
      <div className="staff-stats">
        <motion.div className="staff-stat-card" whileHover={{ y: -5 }}>
          <div className="staff-stat-icon blue">
            <Users size={21} />
          </div>
          <div>
            <span>Total Employees</span>
            <h2>{employees.length}</h2>
          </div>
        </motion.div>

        <motion.div className="staff-stat-card" whileHover={{ y: -5 }}>
          <div className="staff-stat-icon green">
            <UserCheck size={21} />
          </div>
          <div>
            <span>Active Employees</span>
            <h2>{activeCount}</h2>
          </div>
        </motion.div>

        <motion.div className="staff-stat-card" whileHover={{ y: -5 }}>
          <div className="staff-stat-icon orange">
            <UserX size={21} />
          </div>
          <div>
            <span>Inactive Employees</span>
            <h2>{inactiveCount}</h2>
          </div>
        </motion.div>
      </div>

      {/* SEARCH AND FILTERS */}
      <div className="staff-toolbar">
        <div className="staff-search">
          <Search size={18} />

          <input
            type="search"
            placeholder="Search name, ID, role, email, phone..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          {search && (
            <button
              type="button"
              className="staff-search-clear"
              onClick={() => setSearch("")}
              aria-label="Clear search">
              <X size={16} />
            </button>
          )}
        </div>

        <div className="staff-filter">
          <Filter size={16} />
          <select
            value={departmentFilter}
            onChange={(event) => setDepartmentFilter(event.target.value)}>
            <option value="All">All Departments</option>
            {departments.map((department) => (
              <option key={department} value={department}>
                {department}
              </option>
            ))}
          </select>
        </div>

        <div className="staff-filter">
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="All">All Status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>

      {/* DIRECTORY HEADING */}
      <div className="staff-results-heading">
        <div>
          <h3>Employees Directory</h3>
          <p>Click an employee card to view complete details.</p>
        </div>

        <span>{filteredEmployees.length} Employees</span>
      </div>

      {/* EMPLOYEE CARDS */}
      {loading ? (
        <div className="staff-empty">
          <RefreshCw size={30} className="staff-loading-icon" />
          <h3>Loading employees...</h3>
          <p>Fetching staff records from the database.</p>
        </div>
      ) : (
        <div className="staff-grid">
          <AnimatePresence mode="popLayout">
            {filteredEmployees.map((employee, index) => (
              <motion.button
                type="button"
                key={employee.id}
                className="staff-card"
                onClick={() => setSelectedEmployee(employee)}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ delay: index * 0.035, duration: 0.25 }}
                whileHover={{ y: -8, scale: 1.015 }}
                whileTap={{ scale: 0.98 }}>
                <div className="staff-card-top">
                  <div className="staff-avatar-wrap">
                    <span className="staff-avatar staff-emoji-avatar">👨🏻‍💼</span>

                    <span
                      className={`staff-online-dot ${
                        employee.status === "active" ? "online" : "offline"
                      }`}
                    />
                  </div>

                  <span
                    className={`staff-status ${
                      employee.status === "active" ? "active" : "inactive"
                    }`}>
                    {employee.status}
                  </span>
                </div>

                <div className="staff-card-info">
                  <h3>{employee.name}</h3>
                  <p className="staff-role">{employee.role}</p>
                </div>

                <div className="staff-card-meta">
                  <div>
                    <span>STAFF CODE</span>
                    <strong>{employee.staffCode || "—"}</strong>
                  </div>

                  <div>
                    <span>DEPARTMENT</span>
                    <strong>{employee.department}</strong>
                  </div>
                </div>

                <div className="staff-card-footer">
                  <span>
                    <Building2 size={14} />
                    {employee.department}
                  </span>

                  <span className="staff-view-link">
                    View Details <Eye size={14} />
                  </span>
                </div>
              </motion.button>
            ))}
          </AnimatePresence>

          {filteredEmployees.length === 0 && (
            <div className="staff-empty">
              <Users size={35} />
              <h3>No employees found</h3>
              <p>
                {employees.length === 0
                  ? "No staff accounts have been created yet."
                  : "Try another keyword or change your filters."}
              </p>

              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setDepartmentFilter("All");
                  setStatusFilter("All");
                }}>
                Clear All Filters
              </button>
            </div>
          )}
        </div>
      )}

      {/* EMPLOYEE PROFILE MODAL */}
      <AnimatePresence>
        {selectedEmployee && (
          <motion.div
            className="staff-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeProfile}>
            <motion.div
              className="staff-detail-modal"
              initial={{ opacity: 0, y: 25, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.96 }}
              onClick={(event) => event.stopPropagation()}>
              <button
                type="button"
                className="staff-modal-close"
                onClick={closeProfile}>
                <X size={20} />
              </button>

              <div className="staff-profile-banner">
                <div className="staff-profile-avatar staff-emoji-avatar">
                  👨🏻‍💼
                </div>

                <span
                  className={`staff-status ${
                    selectedEmployee.status === "active" ? "active" : "inactive"
                  }`}>
                  {selectedEmployee.status}
                </span>

                <h2>{selectedEmployee.name}</h2>
                <p>{selectedEmployee.role}</p>
                <span className="staff-profile-id">
                  {selectedEmployee.staffCode}
                </span>
              </div>

              <div className="staff-detail-content">
                <h3>Employee Information</h3>

                <div className="staff-detail-grid">
                  <div className="staff-detail-item">
                    <Hash />
                    <div>
                      <span>Staff Code</span>
                      <strong>{selectedEmployee.staffCode}</strong>
                    </div>
                  </div>

                  <div className="staff-detail-item">
                    <BriefcaseBusiness />
                    <div>
                      <span>Designation</span>
                      <strong>{selectedEmployee.role}</strong>
                    </div>
                  </div>

                  <div className="staff-detail-item">
                    <Building2 />
                    <div>
                      <span>Department</span>
                      <strong>{selectedEmployee.department}</strong>
                    </div>
                  </div>

                  <div className="staff-detail-item">
                    <Mail />
                    <div>
                      <span>Email Address</span>
                      <strong>{selectedEmployee.email}</strong>
                    </div>
                  </div>

                  <div className="staff-detail-item">
                    <Phone />
                    <div>
                      <span>Phone Number</span>
                      <strong>
                        {selectedEmployee.phone || "Not provided"}
                      </strong>
                    </div>
                  </div>

                  <div className="staff-detail-item">
                    <CalendarDays />
                    <div>
                      <span>Date Joined</span>
                      <strong>{formatDate(selectedEmployee.joined)}</strong>
                    </div>
                  </div>

                  <div className="staff-detail-item">
                    <UserRound />
                    <div>
                      <span>Database ID</span>
                      <strong>{selectedEmployee.id}</strong>
                    </div>
                  </div>

                  <div className="staff-detail-item">
                    <MapPin />
                    <div>
                      <span>Address</span>
                      <strong>
                        {selectedEmployee.address || "Not provided"}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="staff-modal-footer">
                <button
                  type="button"
                  className="staff-cancel-btn"
                  onClick={() => openEditModal(selectedEmployee)}
                  disabled={actionLoading}>
                  <Pencil size={16} />
                  Edit Details
                </button>

                <button
                  type="button"
                  className="staff-cancel-btn"
                  onClick={() => handleStatusChange(selectedEmployee)}
                  disabled={actionLoading}>
                  {selectedEmployee.status === "active"
                    ? "Deactivate"
                    : "Activate"}
                </button>

                <button
                  type="button"
                  className="staff-close-btn"
                  onClick={() => handleDelete(selectedEmployee)}
                  disabled={actionLoading}>
                  <Trash2 size={16} />
                  Deactivate Account
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ADD / EDIT STAFF MODAL */}
      <AnimatePresence>
        {showFormModal && (
          <motion.div
            className="staff-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeFormModal}>
            <motion.form
              className="staff-add-modal"
              initial={{ opacity: 0, y: 25, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.96 }}
              onSubmit={handleSubmit}
              onClick={(event) => event.stopPropagation()}>
              <div className="staff-add-modal-heading">
                <div>
                  <span>TEAM MANAGEMENT</span>
                  <h2>
                    {editingEmployee ? "Edit Employee" : "Add New Employee"}
                  </h2>
                  <p>
                    {editingEmployee
                      ? "Update the employee's registered details."
                      : "Create a new staff account."}
                  </p>
                </div>

                <button
                  type="button"
                  className="staff-modal-close"
                  onClick={closeFormModal}>
                  <X size={20} />
                </button>
              </div>

              {!editingEmployee && (
                <>
                  <label>Staff Code *</label>
                  <input
                    required
                    name="staff_code"
                    value={formData.staff_code}
                    onChange={handleFormChange}
                    placeholder="Example: STF-001"
                  />
                </>
              )}

              <label>Employee Name *</label>
              <input
                required
                minLength={3}
                name="name"
                value={formData.name}
                onChange={handleFormChange}
                placeholder="Enter employee name"
              />

              <label>Email Address *</label>
              <input
                required
                type="email"
                name="email"
                value={formData.email}
                onChange={handleFormChange}
                placeholder="employee@company.com"
              />

              {!editingEmployee && (
                <>
                  <label>Password *</label>
                  <input
                    required
                    type="password"
                    minLength={8}
                    name="password"
                    value={formData.password}
                    onChange={handleFormChange}
                    placeholder="Minimum 8 characters"
                  />
                </>
              )}

              <label>Phone Number</label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                name="phone"
                value={formData.phone}
                onChange={handleFormChange}
                placeholder="10-digit mobile number"
              />

              <label>Department</label>
              <select
                name="department"
                value={formData.department}
                onChange={handleFormChange}>
                {departments.map((department) => (
                  <option key={department} value={department}>
                    {department}
                  </option>
                ))}
              </select>

              <label>Designation</label>
              <input
                name="designation"
                value={formData.designation}
                onChange={handleFormChange}
                placeholder="Example: Purchase Executive"
              />

              <label>Joining Date</label>
              <input
                type="date"
                name="joining_date"
                value={formData.joining_date}
                onChange={handleFormChange}
              />

              <label>Address</label>
              <textarea
                name="address"
                value={formData.address}
                onChange={handleFormChange}
                placeholder="Enter employee address"
                rows={3}
              />

              {error && (
                <div className="staff-error-message">
                  <AlertCircle size={17} />
                  {error}
                </div>
              )}

              <div className="staff-add-actions">
                <button
                  type="button"
                  className="staff-cancel-btn"
                  onClick={closeFormModal}
                  disabled={saving}>
                  Cancel
                </button>

                <button
                  type="submit"
                  className="staff-add-btn"
                  disabled={saving}>
                  {saving ? (
                    "Saving..."
                  ) : (
                    <>
                      {editingEmployee ? (
                        <Pencil size={17} />
                      ) : (
                        <Plus size={17} />
                      )}
                      {editingEmployee ? "Update Employee" : "Create Employee"}
                    </>
                  )}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default StaffManagement;


