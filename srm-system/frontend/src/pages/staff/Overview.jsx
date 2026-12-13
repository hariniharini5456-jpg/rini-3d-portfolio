import React, { useCallback, useEffect, useState } from "react";

import { Link } from "react-router-dom";
import { motion } from "framer-motion";

import {
  Network,
  Users,
  ClipboardList,
  Send,
  FileText,
  ShoppingCart,
  Truck,
  PackageCheck,
  Receipt,
  Wallet,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";

import "./Overview.css";

const API_BASE = (
  import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com"
).replace(/\/$/, "");

const API_URL = `${API_BASE}/api/staff/overview/stats`;

const initialStats = {
  suppliers: 0,
  purchaseRequests: 0,
  rfqs: 0,
  quotations: 0,
  purchaseOrders: 0,
  orderTracking: 0,
  goodsReceipt: 0,
  supplierInvoices: 0,
  payments: 0,
};

const procurementCards = [
  {
    title: "Suppliers",
    subtitle: "Manage supplier network",
    icon: Users,
    countKey: "suppliers",
    countLabel: "Active",
    path: "/staff/suppliers",
    position: "supplier-card",
    color: "mint",
    delay: 0,
  },
  {
    title: "Purchase Requests",
    subtitle: "Review purchase requirements",
    icon: ClipboardList,
    countKey: "purchaseRequests",
    countLabel: "Pending",
    path: "/staff/purchase-requests",
    position: "request-card",
    color: "blue",
    delay: 0.5,
  },
  {
    title: "RFQ Management",
    subtitle: "Request supplier quotations",
    icon: Send,
    countKey: "rfqs",
    countLabel: "Open",
    path: "/staff/rfq",
    position: "rfq-card",
    color: "purple",
    delay: 1,
  },
  {
    title: "Quotations",
    subtitle: "Compare supplier offers",
    icon: FileText,
    countKey: "quotations",
    countLabel: "Received",
    path: "/staff/quotations",
    position: "quotation-card",
    color: "orange",
    delay: 0.7,
  },
  {
    title: "Purchase Orders",
    subtitle: "Manage approved orders",
    icon: ShoppingCart,
    countKey: "purchaseOrders",
    countLabel: "Orders",
    path: "/staff/purchase-orders",
    position: "po-card",
    color: "blue",
    delay: 1.2,
  },
  {
    title: "Order Tracking",
    subtitle: "Monitor delivery progress",
    icon: Truck,
    countKey: "orderTracking",
    countLabel: "In Transit",
    path: "/staff/order-tracking",
    position: "tracking-card",
    color: "mint",
    delay: 0.3,
  },
  {
    title: "Goods Receipt",
    subtitle: "Verify received materials",
    icon: PackageCheck,
    countKey: "goodsReceipt",
    countLabel: "Awaiting",
    path: "/staff/grn",
    position: "grn-card",
    color: "purple",
    delay: 1.5,
  },
  {
    title: "Supplier Invoices",
    subtitle: "Review supplier bills",
    icon: Receipt,
    countKey: "supplierInvoices",
    countLabel: "Pending",
    path: "/staff/supplier-invoices",
    position: "invoice-card",
    color: "orange",
    delay: 0.9,
  },
  {
    title: "Payments",
    subtitle: "Manage supplier payments",
    icon: Wallet,
    countKey: "payments",
    countLabel: "Pending",
    path: "/staff/payments",
    position: "payment-card",
    color: "blue",
    delay: 1.7,
  },
];

function Overview() {
  const [stats, setStats] = useState(initialStats);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchOverviewStats = useCallback(async () => {
    try {
      setError("");

      const response = await fetch(API_URL);

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      const result = await response.json();

      if (!result.success || !result.data) {
        throw new Error(
          result.message || "Unable to load overview statistics.",
        );
      }

      setStats({
        suppliers: Number(result.data.suppliers) || 0,
        purchaseRequests: Number(result.data.purchaseRequests) || 0,
        rfqs: Number(result.data.rfqs) || 0,
        quotations: Number(result.data.quotations) || 0,
        purchaseOrders: Number(result.data.purchaseOrders) || 0,
        orderTracking: Number(result.data.orderTracking) || 0,
        goodsReceipt: Number(result.data.goodsReceipt) || 0,
        supplierInvoices: Number(result.data.supplierInvoices) || 0,
        payments: Number(result.data.payments) || 0,
      });
    } catch (err) {
      console.error("Overview API Error:", err);
      setError(err.message || "Unable to connect to server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverviewStats();

    const handleFocus = () => {
      fetchOverviewStats();
    };

    window.addEventListener("focus", handleFocus);

    return () => {
      window.removeEventListener("focus", handleFocus);
    };
  }, [fetchOverviewStats]);

  return (
    <div className="procurement-overview">
      {/* PAGE HEADING */}
      <motion.div
        className="overview-heading"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}>
        <div>
          <span className="overview-eyebrow">
            <Sparkles size={14} />
            PROCUREMENT WORKSPACE
          </span>

          <h1>Procurement Overview</h1>

          <p>Your complete procurement process, connected in one workspace.</p>
        </div>

        <div
          className="overview-date"
          title={error || "Live database statistics"}>
          <span className={`online-dot ${error ? "offline" : ""}`}></span>

          {loading
            ? "Connecting..."
            : error
              ? "Connection Issue"
              : "Live Database"}
        </div>
      </motion.div>

      {/* API ERROR */}
      {error && (
        <div className="overview-api-error">
          <span>{error}</span>
          <button onClick={fetchOverviewStats}>Retry</button>
        </div>
      )}

      {/* FLOATING PROCUREMENT NETWORK */}
      <section className="procurement-network">
        {/* DECORATIVE BACKGROUND */}
        <div className="network-glow network-glow-one"></div>
        <div className="network-glow network-glow-two"></div>

        {/* CONNECTION LINES */}
        <svg
          className="network-lines"
          viewBox="0 0 1000 650"
          preserveAspectRatio="none">
          <path d="M500 325 L180 100" />
          <path d="M500 325 L500 65" />
          <path d="M500 325 L820 110" />
          <path d="M500 325 L130 320" />
          <path d="M500 325 L870 330" />
          <path d="M500 325 L180 545" />
          <path d="M500 325 L500 590" />
          <path d="M500 325 L820 545" />
          <path d="M500 325 L350 80" />
        </svg>

        {/* FLOATING ORBIT DOTS */}
        <span className="orbit-dot dot-one"></span>
        <span className="orbit-dot dot-two"></span>
        <span className="orbit-dot dot-three"></span>
        <span className="orbit-dot dot-four"></span>
        <span className="orbit-dot dot-five"></span>

        {/* CENTRAL PROCURE FLOW HUB */}
        <motion.div
          className="procurement-center"
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, ease: "easeOut" }}>
          <div className="center-ring ring-one"></div>
          <div className="center-ring ring-two"></div>

          <div className="center-platform">
            <div className="center-logo">
              <Network size={42} strokeWidth={1.8} />
            </div>
          </div>

          <h2>ProcureFlow</h2>
          <span>CONNECTED PROCUREMENT</span>

          <div className="center-status">
            <span></span>
            Procurement Network Active
          </div>
        </motion.div>

        {/* FLOATING MODULE CARDS */}
        {procurementCards.map((item) => {
          const Icon = item.icon;
          const value = stats[item.countKey];

          const countText = loading
            ? "Loading..."
            : error
              ? "Unavailable"
              : `${String(value).padStart(2, "0")} ${item.countLabel}`;

          return (
            <motion.div
              key={item.title}
              className={`floating-module ${item.position}`}
              initial={{ opacity: 0, y: 30, scale: 0.85 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{
                duration: 0.8,
                delay: item.delay,
                ease: "easeOut",
              }}>
              <Link
                to={item.path}
                className={`module-card ${item.color}`}
                style={{
                  "--float-delay": `${item.delay * -1}s`,
                }}>
                <div className="module-card-top">
                  <div className="module-icon">
                    <Icon size={23} strokeWidth={2} />
                  </div>

                  <span className="module-arrow">
                    <ArrowUpRight size={17} />
                  </span>
                </div>

                <div className="module-card-content">
                  <h3>{item.title}</h3>
                  <p>{item.subtitle}</p>
                </div>

                <div
                  className="module-card-bottom"
                  title={error || `${value} ${item.countLabel}`}>
                  <span className="module-status-dot"></span>
                  {countText}
                </div>
              </Link>
            </motion.div>
          );
        })}
      </section>

      {/* BOTTOM INFORMATION */}
      <motion.div
        className="overview-footer"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.8 }}>
        <div>
          <span className="footer-icon">
            <Network size={19} />
          </span>

          <div>
            <strong>One Connected Workflow</strong>
            <p>
              From supplier selection to final payment, manage every stage of
              procurement.
            </p>
          </div>
        </div>

        <span className="footer-tag">PROCUREMENT MANAGEMENT</span>
      </motion.div>
    </div>
  );
}

export default Overview;


