import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  SlidersHorizontal,
  Package,
  Truck,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  CalendarDays,
  Eye,
  X,
  RotateCcw,
  Activity,
  Check,
  FileText,
  RefreshCw,
} from "lucide-react";

import "./OrderTracking.css";

const API_URL = import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com";

const statuses = [
  "Order Placed",
  "Confirmed",
  "Shipped",
  "In Transit",
  "Delivered",
  "Delayed",
  "Cancelled",
];

const statusClass = (status) =>
  ({
    "Order Placed": "ot-placed",
    Confirmed: "ot-confirmed",
    Shipped: "ot-shipped",
    "In Transit": "ot-transit",
    Delivered: "ot-delivered",
    Delayed: "ot-delayed",
    Cancelled: "ot-cancelled",
  })[status] || "ot-placed";

const progressValue = (status) =>
  ({
    "Order Placed": 15,
    Confirmed: 38,
    Shipped: 62,
    "In Transit": 82,
    Delivered: 100,
    Delayed: 62,
    Cancelled: 0,
  })[status] ?? 0;

const formatDate = (date) => {
  if (!date) return "Not available";

  const value = String(date).slice(0, 10);
  const parsed = new Date(`${value}T00:00:00`);

  if (Number.isNaN(parsed.getTime())) return "Not available";

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

// Convert database shipment fields into the existing Staff card format.
const mapShipment = (shipment) => ({
  id: shipment.po_number || `PO-${shipment.po_id}`,
  trackingRecordId: shipment.id,
  poId: shipment.po_id,
  trackingId: shipment.tracking_number || "Not assigned",
  supplier: shipment.supplier_name || "Unknown supplier",
  email: shipment.email || "",
  phone: shipment.phone || "",
  item: shipment.items || "Purchase order items",
  quantity: "",
  unit: "",
  orderDate: shipment.order_date,
  expectedDate: shipment.expected_delivery_date,
  deliveredDate: shipment.delivered_date,
  status: shipment.shipment_status || "Order Placed",
  location: shipment.delivery_location || "Not specified",
  carrier: shipment.courier_name || "Not assigned",
  notes: shipment.admin_notes || "",
});

function OrderTracking() {
  const [shipments, setShipments] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [showFilters, setShowFilters] = useState(false);

  const [modal, setModal] = useState("");
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState([]);

  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadShipments = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

const token =
  sessionStorage.getItem("procureflow_token") ||
  localStorage.getItem("procureflow_token");

const response = await fetch(`${API_URL}/api/order-tracking`, {
  headers: {
    Authorization: `Bearer ${token}`,
  },
});
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load shipment records.");
      }

      setShipments((data.shipments || []).map(mapShipment));
    } catch (err) {
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShipments();
  }, [loadShipments]);

  const showNotice = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  };

  const counts = {
    total: shipments.length,
    transit: shipments.filter((s) =>
      ["Shipped", "In Transit"].includes(s.status),
    ).length,
    delivered: shipments.filter((s) => s.status === "Delivered").length,
    delayed: shipments.filter((s) => s.status === "Delayed").length,
  };

  const filteredShipments = useMemo(() => {
    return shipments.filter((s) => {
      const term = search.toLowerCase();

      const matchesSearch = [
        s.id,
        s.trackingId,
        s.supplier,
        s.item,
        s.location,
        s.carrier,
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(term),
      );

      const matchesStatus = filter === "All" || s.status === filter;

      return matchesSearch && matchesStatus;
    });
  }, [shipments, search, filter]);

  const closeModal = () => {
    setModal("");
    setSelected(null);
    setHistory([]);
  };

  const openDetails = async (shipment) => {
    setSelected(shipment);
    setHistory([]);
    setModal("details");
    setHistoryLoading(true);

    try {
      const token =
  sessionStorage.getItem("procureflow_token") ||
  localStorage.getItem("procureflow_token");

const response = await fetch(
  `${API_URL}/api/order-tracking/${shipment.trackingRecordId}/history`,
  {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  },
);      const data = await response.json();

      if (response.ok && data.success) {
        setHistory(data.history || []);
      }
    } catch (err) {
      console.error("Shipment history error:", err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const resetFilters = () => {
    setSearch("");
    setFilter("All");
  };

  const stats = [
    {
      label: "Total Orders",
      value: counts.total,
      icon: Package,
      color: "blue",
      filter: "All",
    },
    {
      label: "In Transit",
      value: counts.transit,
      icon: Truck,
      color: "purple",
      filter: "In Transit",
    },
    {
      label: "Delivered",
      value: counts.delivered,
      icon: CheckCircle2,
      color: "green",
      filter: "Delivered",
    },
    {
      label: "Delayed",
      value: counts.delayed,
      icon: AlertTriangle,
      color: "orange",
      filter: "Delayed",
    },
  ];

  return (
    <div
      className="ot-page"
      style={{
        backgroundColor: "#ffffff",
        minHeight: "100vh",
        color: "#244a46",
      }}>
      {/* HEADER */}
      <motion.div
        className="ot-header"
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}>
        <div>
          <span className="ot-eyebrow">PROCUREMENT / LOGISTICS</span>
          <h1>Order Tracking</h1>
          <p>
            Track supplier shipments, monitor delivery progress and view
            shipment updates.
          </p>
        </div>

        <button
          className="ot-primary-btn"
          type="button"
          onClick={() => {
            loadShipments();
            showNotice("Shipment information refreshed.");
          }}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </motion.div>

      {/* API ERROR */}
      {error && (
        <div className="ot-error">
          <AlertTriangle size={16} />
          {error}
          <button onClick={loadShipments}>Retry</button>
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="ot-stats">
        {stats.map((stat, index) => {
          const Icon = stat.icon;

          return (
            <motion.button
              key={stat.label}
              className="ot-stat-card"
              onClick={() => setFilter(stat.filter)}
              animate={{ y: [0, -4, 0] }}
              transition={{
                duration: 3.5 + index * 0.25,
                repeat: Infinity,
                ease: "easeInOut",
                delay: index * 0.2,
              }}>
              <div className={`ot-stat-icon ${stat.color}`}>
                <Icon size={20} />
              </div>

              <div>
                <strong>{loading ? "—" : stat.value}</strong>
                <span>{stat.label}</span>
              </div>

              <div className="ot-stat-dot" />
            </motion.button>
          );
        })}
      </div>

      {/* SEARCH AND FILTERS */}
      <div className="ot-toolbar">
        <div className="ot-search">
          <Search size={17} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search PO ID, supplier, tracking ID or item..."
          />

          {search && (
            <button onClick={() => setSearch("")}>
              <X size={15} />
            </button>
          )}
        </div>

        <div className="ot-toolbar-actions">
          <div className="ot-filter-wrap">
            <button
              className={`ot-filter-btn ${showFilters ? "selected" : ""}`}
              onClick={() => setShowFilters((prev) => !prev)}>
              <SlidersHorizontal size={15} />
              Filters
            </button>

            <AnimatePresence>
              {showFilters && (
                <motion.div
                  className="ot-filter-dropdown"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}>
                  <strong>Filter by status</strong>

                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}>
                    <option value="All">All Shipments</option>
                    {statuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>

                  <button onClick={resetFilters}>
                    <RotateCcw size={13} />
                    Reset Filters
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <select
            className="ot-status-select"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}>
            <option value="All">All Statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <button className="ot-reset-btn" onClick={resetFilters}>
            <RotateCcw size={14} />
            Reset
          </button>
        </div>
      </div>

      {/* DIRECTORY TITLE */}
      <div className="ot-section-heading">
        <div>
          <h2>Active Shipments</h2>
          <p>Follow every purchase order from confirmation to delivery.</p>
        </div>

        <span>{filteredShipments.length} Shipments</span>
      </div>

      {/* SHIPMENT CARDS */}
      <div className="ot-shipment-grid">
        {filteredShipments.map((shipment, index) => (
          <motion.article
            key={shipment.trackingRecordId}
            className="ot-shipment-card"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              delay: index * 0.06,
              duration: 0.35,
            }}
            whileHover={{ y: -5 }}>
            <div className="ot-card-top">
              <div className="ot-order-icon">
                <Package size={21} />
              </div>

              <span className={`ot-status ${statusClass(shipment.status)}`}>
                <span />
                {shipment.status}
              </span>
            </div>

            <div className="ot-order-info">
              <h3>{shipment.id}</h3>
              <p>{shipment.supplier}</p>
            </div>

            <div className="ot-item-box">
              <div>
                <span>ITEM DETAILS</span>
                <strong>{shipment.item}</strong>
              </div>

              <div>
                <span>COURIER</span>
                <strong>{shipment.carrier}</strong>
              </div>
            </div>

            <div className="ot-progress-area">
              <div className="ot-progress-heading">
                <strong>Delivery Progress</strong>
                <span>{progressValue(shipment.status)}%</span>
              </div>

              <div className="ot-progress-track">
                <motion.div
                  className={`ot-progress-fill ${
                    shipment.status === "Delayed" ? "delayed" : ""
                  }`}
                  initial={{ width: 0 }}
                  animate={{ width: `${progressValue(shipment.status)}%` }}
                  transition={{ duration: 0.8 }}
                />
              </div>

              <div className="ot-progress-labels">
                <span>Ordered</span>
                <span>Shipped</span>
                <span>Delivered</span>
              </div>
            </div>

            <div className="ot-shipment-meta">
              <div>
                <CalendarDays size={15} />
                <span>Expected Delivery</span>
              </div>
              <strong>{formatDate(shipment.expectedDate)}</strong>
            </div>

            <div className="ot-tracking-id">
              <span>Tracking ID</span>
              <strong>{shipment.trackingId}</strong>
            </div>

            <div className="ot-card-actions">
              <button
                className="ot-details-btn"
                onClick={() => openDetails(shipment)}>
                <Eye size={14} />
                View Details
              </button>
            </div>
          </motion.article>
        ))}
      </div>

      {/* LOADING AND EMPTY STATES */}
      {loading && (
        <div className="ot-empty">
          <RefreshCw size={30} />
          <h3>Loading shipments...</h3>
          <p>Getting the latest shipment records from Admin.</p>
        </div>
      )}

      {!loading && filteredShipments.length === 0 && (
        <div className="ot-empty">
          <Package size={35} />
          <h3>No shipments found</h3>
          <p>
            {shipments.length === 0
              ? "No shipments have been registered by Admin yet."
              : "Try changing your search or filters."}
          </p>
          <button className="ot-primary-btn" onClick={resetFilters}>
            Reset Filters
          </button>
        </div>
      )}

      {/* NOTIFICATION */}
      <AnimatePresence>
        {notice && (
          <motion.div
            className="ot-toast"
            initial={{ opacity: 0, x: 35 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 35 }}>
            <CheckCircle2 size={18} />
            {notice}
            <button onClick={() => setNotice("")}>
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SHIPMENT DETAILS MODAL */}
      <AnimatePresence>
        {modal === "details" && selected && (
          <motion.div
            className="ot-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}>
            <motion.div
              className="ot-modal"
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.97 }}>
              <div className="ot-modal-heading">
                <div>
                  <span>PROCUREMENT / ORDER TRACKING</span>
                  <h2>Shipment Details</h2>
                </div>

                <button onClick={closeModal}>
                  <X />
                </button>
              </div>

              <div className="ot-details-content">
                <div className="ot-details-banner">
                  <div className="ot-order-icon">
                    <Truck size={24} />
                  </div>

                  <div>
                    <h3>{selected.id}</h3>
                    <p>{selected.supplier}</p>

                    <span
                      className={`ot-status ${statusClass(selected.status)}`}>
                      <span />
                      {selected.status}
                    </span>
                  </div>
                </div>

                <div className="ot-timeline">
                  <h3>Shipment Status History</h3>

                  {historyLoading ? (
                    <p>Loading status history...</p>
                  ) : history.length > 0 ? (
                    history.map((item) => (
                      <div className="ot-timeline-row" key={item.id}>
                        <div className="ot-timeline-marker complete">
                          <Check size={13} />
                        </div>

                        <div>
                          <strong>{item.new_status}</strong>
                          <small>{formatDate(item.created_at)}</small>
                          {item.remarks && <p>{item.remarks}</p>}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p>No status history available.</p>
                  )}
                </div>

                <div className="ot-details-grid">
                  <div>
                    <small>Tracking ID</small>
                    <strong>{selected.trackingId}</strong>
                  </div>

                  <div>
                    <small>Supplier</small>
                    <strong>{selected.supplier}</strong>
                  </div>

                  <div>
                    <small>Item Details</small>
                    <strong>{selected.item}</strong>
                  </div>

                  <div>
                    <small>Courier</small>
                    <strong>{selected.carrier}</strong>
                  </div>

                  <div>
                    <small>Order Date</small>
                    <strong>{formatDate(selected.orderDate)}</strong>
                  </div>

                  <div>
                    <small>Expected Delivery</small>
                    <strong>{formatDate(selected.expectedDate)}</strong>
                  </div>

                  <div>
                    <small>Delivered Date</small>
                    <strong>{formatDate(selected.deliveredDate)}</strong>
                  </div>

                  <div>
                    <small>Delivery Location</small>
                    <strong>{selected.location}</strong>
                  </div>

                  <div className="ot-full">
                    <small>Admin Notes</small>
                    <strong>{selected.notes || "No additional notes."}</strong>
                  </div>
                </div>

                <div className="ot-modal-actions">
                  <button onClick={closeModal}>Close</button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default OrderTracking;
