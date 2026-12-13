import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";

const staffPages = [
  { name: "Overview", path: "/staff" },
  { name: "Suppliers", path: "/staff/suppliers" },
  { name: "Purchase Requests", path: "/staff/purchase-requests" },
  { name: "RFQ", path: "/staff/rfq" },
  { name: "Quotations", path: "/staff/quotations" },
  { name: "Purchase Orders", path: "/staff/purchase-orders" },
  { name: "GRN", path: "/staff/grn" },
  { name: "Order Tracking", path: "/staff/tracking" },
  { name: "Supplier Invoice", path: "/staff/supplier-invoice" },
  { name: "Payments", path: "/staff/payments" },
  { name: "Transactions", path: "/staff/transactions" },
];

function getLoggedInUser() {
  try {
    const storedUser =
      sessionStorage.getItem("procureflow_user") ||
      localStorage.getItem("procureflow_user");

    return storedUser ? JSON.parse(storedUser) : {};
  } catch {
    return {};
  }
}

function StaffTopbar() {
  const navigate = useNavigate();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [search, setSearch] = useState("");
  const [showSearchResults, setShowSearchResults] = useState(false);

  const user = useMemo(() => getLoggedInUser(), []);

  const staffName =
    user.name ||
    user.full_name ||
    user.username ||
    user.email?.split("@")[0] ||
    "Staff";

  const staffEmail = user.email || "Email not available";

  const staffCode =
    user.staff_code || user.employee_code || user.designation || "Staff Member";

  const initials = staffName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  const filteredPages = staffPages.filter((page) =>
    page.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const handleSearch = (e) => {
    setSearch(e.target.value);
    setShowSearchResults(true);
  };

  const openPage = (path) => {
    navigate(path);
    setSearch("");
    setShowSearchResults(false);
  };

  return (
    <motion.header
      className="staff-topbar"
      initial={{ opacity: 0, y: -15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}>
      <div className="topbar-heading">
        <h3>Staff Workspace</h3>
        <p>Manage your procurement activities</p>
      </div>

      <div className="topbar-actions">
        {/* WORKSPACE SEARCH */}
        <div className="topbar-search">
          <i className="bi bi-search"></i>

          <input
            type="text"
            placeholder="Search workspace..."
            value={search}
            onChange={handleSearch}
            onFocus={() => search && setShowSearchResults(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && filteredPages.length > 0) {
                openPage(filteredPages[0].path);
              }

              if (e.key === "Escape") {
                setShowSearchResults(false);
              }
            }}
          />

          <span>⌘ K</span>

          <AnimatePresence>
            {showSearchResults && search.trim() && (
              <motion.div
                className="workspace-search-results"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}>
                {filteredPages.length > 0 ? (
                  filteredPages.map((page) => (
                    <button
                      key={page.path}
                      type="button"
                      onClick={() => openPage(page.path)}>
                      <i className="bi bi-arrow-up-right-circle"></i>
                      {page.name}
                    </button>
                  ))
                ) : (
                  <p>No matching pages found.</p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* NOTIFICATIONS */}
        <div className="notification-wrapper">
          <button
            type="button"
            className="topbar-icon-button"
            onClick={() => {
              setShowNotifications((prev) => !prev);
              setShowProfile(false);
            }}
            aria-label="Notifications">
            <i className="bi bi-bell"></i>
          </button>

          <AnimatePresence>
            {showNotifications && (
              <motion.div
                className="notification-dropdown"
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10 }}>
                <strong>Notifications</strong>
                <p>No notifications available.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* DYNAMIC STAFF PROFILE */}
        <div className="topbar-profile">
          <button
            type="button"
            className="topbar-profile-trigger"
            onClick={() => {
              setShowProfile((prev) => !prev);
              setShowNotifications(false);
            }}>
            <div className="profile-avatar">{initials || "S"}</div>

            <div className="profile-details">
              <strong>{staffName}</strong>
              <small>{staffCode}</small>
            </div>

            <i className="bi bi-chevron-down"></i>
          </button>

          <AnimatePresence>
            {showProfile && (
              <motion.div
                className="staff-profile-dropdown"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}>
                <div className="profile-dropdown-heading">
                  <div className="profile-avatar">{initials || "S"}</div>

                  <div>
                    <strong>{staffName}</strong>
                    <small>{staffEmail}</small>
                  </div>
                </div>

                <div className="profile-dropdown-info">
                  <span>Staff Code / Designation</span>
                  <strong>{staffCode}</strong>
                </div>

                <div className="profile-dropdown-info">
                  <span>Account Role</span>
                  <strong>{user.role || "Staff"}</strong>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.header>
  );
}

export default StaffTopbar;


