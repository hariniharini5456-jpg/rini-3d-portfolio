import { Search, Bell, ChevronDown, LogOut, Settings } from "lucide-react";
import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";

function AdminTopbar() {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [search, setSearch] = useState("");

  const navigate = useNavigate();

  const user = useMemo(() => {
    try {
      const savedUser =
        sessionStorage.getItem("procureflow_user") ||
        localStorage.getItem("procureflow_user");

      return savedUser ? JSON.parse(savedUser) : {};
    } catch {
      return {};
    }
  }, []);

  const adminName =
    user.name ||
    user.full_name ||
    user.username ||
    user.email?.split("@")[0] ||
    "Administrator";

  const adminEmail = user.email || "Email not available";
  const adminRole = user.role || "Admin";

  const initials = adminName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  const adminPages = [
    { name: "Overview", path: "/admin" },
    { name: "Suppliers", path: "/admin/suppliers" },
    { name: "Purchases", path: "/admin/purchases" },
    { name: "Order Tracking", path: "/admin/order-tracking" },
    { name: "Staff Management", path: "/admin/staff" },
    { name: "Settings", path: "/admin/settings" },
    { name: "Order Management", path: "/admin/order-management" },
  ];

  const filteredPages = adminPages.filter((page) =>
    page.name.toLowerCase().includes(search.toLowerCase()),
  );

  const handleSearch = (e) => {
    e.preventDefault();

    if (filteredPages.length > 0) {
      navigate(filteredPages[0].path);
      setSearch("");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("procureflow_token");
    localStorage.removeItem("procureflow_role");
    localStorage.removeItem("procureflow_user");

    sessionStorage.removeItem("procureflow_token");
    sessionStorage.removeItem("procureflow_role");
    sessionStorage.removeItem("procureflow_user");

    navigate("/", { replace: true });
  };

  return (
    <header className="admin-topbar">
      <div className="topbar-left">
        <div className="topbar-heading">
          <h2>Admin Workspace</h2>
          <p>Manage your procurement operations</p>
        </div>
      </div>

      <div className="topbar-right">
        <div className="topbar-search-wrapper">
          <form className="topbar-search" onSubmit={handleSearch}>
            <Search size={17} />

            <input
              type="text"
              placeholder="Search modules..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <span>⌘ K</span>
          </form>

          {search.trim() && (
            <div className="admin-search-results">
              {filteredPages.length > 0 ? (
                filteredPages.map((page) => (
                  <button
                    type="button"
                    key={page.path}
                    onClick={() => {
                      navigate(page.path);
                      setSearch("");
                    }}>
                    <Search size={15} />
                    {page.name}
                  </button>
                ))
              ) : (
                <p>No matching pages found.</p>
              )}
            </div>
          )}
        </div>

        <div className="notification-wrapper">
          <button
            className="notification-btn"
            type="button"
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowProfile(false);
            }}
            aria-label="Notifications">
            <Bell size={19} />
            <span className="notification-dot"></span>
          </button>

          {showNotifications && (
            <div className="notification-dropdown">
              <strong>Notifications</strong>
              <p>3 purchase orders are awaiting review.</p>
              <p>2 new suppliers have been added.</p>
              <p>Monthly procurement report is ready.</p>
            </div>
          )}
        </div>

        <div className="admin-profile-wrapper">
          <button
            className="admin-profile"
            type="button"
            onClick={() => {
              setShowProfile(!showProfile);
              setShowNotifications(false);
            }}>
            <div className="profile-avatar">{initials || "A"}</div>

            <div className="profile-info">
              <strong>{adminName}</strong>
              <small>{adminRole}</small>
            </div>

            <ChevronDown size={15} />
          </button>

          {showProfile && (
            <div className="admin-profile-dropdown">
              <div className="admin-profile-details">
                <div className="profile-avatar">{initials || "A"}</div>

                <div>
                  <strong>{adminName}</strong>
                  <small>{adminEmail}</small>
                </div>
              </div>

              <div className="profile-dropdown-divider"></div>

              <button
                type="button"
                onClick={() => {
                  navigate("/admin/settings");
                  setShowProfile(false);
                }}>
                <Settings size={16} />
                Settings
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="logout-option">
                <LogOut size={16} />
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default AdminTopbar;
