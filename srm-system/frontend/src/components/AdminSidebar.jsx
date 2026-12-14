import { NavLink } from "react-router-dom";
import "../styles/dashboard.css";
import {
  LayoutDashboard,
  Truck,
  ShoppingCart,
  ClipboardList,
  Users,
  Settings,
  ChevronLeft,
  ChevronRight,
  Package,
  LogOut,
  FileText,
  PackageCheck,
  Menu,
  X,
} from "lucide-react";
import { useState } from "react";

const menuItems = [
  { name: "Dashboard", path: "/admin", icon: LayoutDashboard },
  { name: "Manage Suppliers", path: "/admin/suppliers", icon: Truck },
  { name: "Purchase Management", path: "/admin/purchases", icon: ShoppingCart },
  {
    name: "Order Management",
    path: "/admin/order-management",
    icon: ClipboardList,
  },
  { name: "Order Tracking", path: "/admin/order-tracking", icon: PackageCheck },
  { name: "Staff Management", path: "/admin/staff", icon: Users },
];

function AdminSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const closeMobileMenu = () => setMobileOpen(false);

  return (
    <>
      {/* Mobile Menu Button */}
      <button
        className="admin-mobile-toggle"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label="Toggle admin navigation">
        {mobileOpen ? <X size={22} /> : <Menu size={22} />}
      </button>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div className="admin-sidebar-overlay" onClick={closeMobileMenu} />
      )}

      {/* Sidebar */}
      <aside
        className={`admin-sidebar ${collapsed ? "collapsed" : ""} ${
          mobileOpen ? "mobile-open" : ""
        }`}>
        {/* Brand */}
        <div className="sidebar-brand">
          <div className="brand-icon">
            <Package size={22} />
          </div>

          {(!collapsed || mobileOpen) && (
            <span>
              Procure<span>Flow</span>
            </span>
          )}
        </div>

        {/* Workspace */}
        <div className="sidebar-section-label">
          {(!collapsed || mobileOpen) && "WORKSPACE"}
        </div>

        <nav className="sidebar-menu">
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.name}
                to={item.path}
                end={item.path === "/admin"}
                onClick={closeMobileMenu}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "active" : ""}`
                }
                title={collapsed && !mobileOpen ? item.name : ""}>
                <Icon size={19} strokeWidth={1.9} />

                {(!collapsed || mobileOpen) && <span>{item.name}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* Preferences */}
        <div className="sidebar-section-label settings-label">
          {(!collapsed || mobileOpen) && "PREFERENCES"}
        </div>

        <NavLink
          to="/admin/settings"
          onClick={closeMobileMenu}
          className={({ isActive }) =>
            `sidebar-link ${isActive ? "active" : ""}`
          }
          title={collapsed && !mobileOpen ? "Settings" : ""}>
          <Settings size={19} strokeWidth={1.9} />

          {(!collapsed || mobileOpen) && <span>Settings</span>}
        </NavLink>

        {/* Bottom Section */}
        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <FileText size={19} />

            {(!collapsed || mobileOpen) && (
              <div>
                <strong>Need Help?</strong>
                <small>Contact support</small>
              </div>
            )}
          </div>

          {/* Hide collapse button on mobile drawer */}
          {!mobileOpen && (
            <button
              className="collapse-btn"
              onClick={() => setCollapsed(!collapsed)}>
              {collapsed ? (
                <ChevronRight size={18} />
              ) : (
                <ChevronLeft size={18} />
              )}

              {!collapsed && "Collapse sidebar"}
            </button>
          )}

          <button
            className="sidebar-logout"
            onClick={() => {
              closeMobileMenu();
              window.location.href = "/";
            }}>
            <LogOut size={18} />

            {(!collapsed || mobileOpen) && <span>Sign Out</span>}
          </button>
        </div>
      </aside>
    </>
  );
}

export default AdminSidebar;
