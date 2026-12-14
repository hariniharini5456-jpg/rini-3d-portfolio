import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import "./StaffSidebar.css";

function StaffSidebar() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  const menuGroups = [
    {
      title: "WORKSPACE",
      items: [{ name: "Overview", path: "/staff", icon: "⌂" }],
    },
    {
      title: "PROCUREMENT",
      items: [
        { name: "Suppliers", path: "/staff/suppliers", icon: "♙" },
        {
          name: "Purchase Requests",
          path: "/staff/purchase-requests",
          icon: "▤",
        },
        { name: "RFQ Management", path: "/staff/rfq", icon: "⇄" },
        { name: "Purchase Orders", path: "/staff/purchase-orders", icon: "▣" },
        { name: "Order Tracking", path: "/staff/tracking", icon: "➜" },
      ],
    },
    {
      title: "INVENTORY & ACCOUNTS",
      items: [
        { name: "Inventory", path: "/staff/inventory", icon: "▦" },
        { name: "Goods Receipt", path: "/staff/grn", icon: "▥" },
        {
          name: "Supplier Invoices",
          path: "/staff/supplier-invoice",
          icon: "▧",
        },
        { name: "Payments", path: "/staff/payments", icon: "₹" },
        { name: "Transaction History", path: "/staff/transactions", icon: "◷" },
      ],
    },
    {
      title: "SALES MANAGEMENT",
      items: [
        { name: "Sales Orders", path: "/staff/sales/orders", icon: "▣" },
        { name: "Sales Invoices", path: "/staff/sales/invoices", icon: "▤" },
        { name: "Sales History", path: "/staff/sales/history", icon: "◷" },
      ],
    },
  ];

  const closeMenu = () => setIsOpen(false);

  return (
    <>
      <button
        className="staff-mobile-menu-btn"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Toggle navigation">
        {isOpen ? "✕" : "☰"}
      </button>

      {isOpen && <div className="staff-sidebar-overlay" onClick={closeMenu} />}

      <aside className={`staff-sidebar ${isOpen ? "mobile-open" : ""}`}>
        <div className="staff-brand">
          <div className="staff-brand-icon">P</div>
          <div>
            <h2>ProcureFlow</h2>
            <span>STAFF PORTAL</span>
          </div>
        </div>

        <div className="staff-menu">
          {menuGroups.map((group) => (
            <div className="staff-menu-group" key={group.title}>
              <p className="staff-menu-heading">{group.title}</p>

              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === "/staff"}
                  onClick={closeMenu}
                  className={({ isActive }) =>
                    `staff-menu-link ${isActive ? "active" : ""}`
                  }>
                  <span className="staff-menu-icon">{item.icon}</span>
                  <span>{item.name}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </div>

        <div className="staff-sidebar-bottom">
          <div className="staff-user">
            <div className="staff-avatar">S</div>
            <div>
              <strong>Staff Member</strong>
              <span>Procurement Team</span>
            </div>
          </div>

          <button
            className="staff-logout"
            onClick={() => {
              closeMenu();
              navigate("/");
            }}>
            ↪ Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}

export default StaffSidebar;
