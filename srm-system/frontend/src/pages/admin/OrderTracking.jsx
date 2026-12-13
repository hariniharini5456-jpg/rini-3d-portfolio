import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Package,
  PackageCheck,
  Truck,
  Clock3,
  Search,
  Bell,
  Plus,
  MoreHorizontal,
  MapPin,
  CalendarDays,
  Box,
  CircleCheck,
  CircleAlert,
  RefreshCw,
  X,
  Pencil,
  Trash2,
  ChevronRight,
  Activity,
} from "lucide-react";
import "./OrderTracking.css";

const API_URL = import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com";

const STATUSES = [
  "Order Placed",
  "Confirmed",
  "Shipped",
  "In Transit",
  "Delivered",
  "Delayed",
  "Cancelled",
];

const initialForm = {
  po_id: "",
  courier_name: "",
  tracking_number: "",
  dispatch_date: "",
  expected_delivery_date: "",
  shipment_status: "Order Placed",
  delivery_location: "",
  admin_notes: "",
};

const formatDate = (date) => {
  if (!date) return "Not scheduled";
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getStatusClass = (status = "") =>
  status.toLowerCase().replaceAll(" ", "-");

function OrderTracking() {
  const [shipments, setShipments] = useState([]);
  const [eligiblePOs, setEligiblePOs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingShipment, setEditingShipment] = useState(null);
  const [selectedShipment, setSelectedShipment] = useState(null);
  const [history, setHistory] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);

  const loadShipments = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_URL}/api/order-tracking`);
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load shipments.");
      }

      setShipments(data.shipments || []);
    } catch (err) {
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadEligiblePOs = async () => {
    try {
      const response = await fetch(
        `${API_URL}/api/order-tracking/eligible-pos`,
      );
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load purchase orders.");
      }

      setEligiblePOs(data.orders || []);
    } catch (err) {
      alert(err.message);
    }
  };

  useEffect(() => {
    loadShipments();
  }, [loadShipments]);

  const stats = useMemo(
    () => ({
      total: shipments.length,
      inTransit: shipments.filter((s) =>
        ["Shipped", "In Transit"].includes(s.shipment_status),
      ).length,
      pending: shipments.filter((s) =>
        ["Order Placed", "Confirmed"].includes(s.shipment_status),
      ).length,
      delivered: shipments.filter((s) => s.shipment_status === "Delivered")
        .length,
      delayed: shipments.filter((s) => s.shipment_status === "Delayed").length,
    }),
    [shipments],
  );

  const filteredShipments = useMemo(() => {
    return shipments.filter((shipment) => {
      const searchText = [
        shipment.po_number,
        shipment.supplier_name,
        shipment.company_name,
        shipment.courier_name,
        shipment.tracking_number,
        shipment.items,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch = searchText.includes(search.toLowerCase());
      const matchesFilter =
        filter === "All" || shipment.shipment_status === filter;

      return matchesSearch && matchesFilter;
    });
  }, [shipments, search, filter]);

  const weeklyActivity = useMemo(() => {
    const days = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const key = date.toISOString().slice(0, 10);

      const dispatched = shipments.filter(
        (s) => s.dispatch_date?.slice(0, 10) === key,
      ).length;

      const delivered = shipments.filter(
        (s) => s.delivered_date?.slice(0, 10) === key,
      ).length;

      days.push({
        label: date.toLocaleDateString("en-IN", { weekday: "short" }),
        dispatched,
        delivered,
      });
    }

    return days;
  }, [shipments]);

  const chartMax = Math.max(
    4,
    ...weeklyActivity.map((d) => Math.max(d.dispatched, d.delivered)),
  );

  const openCreateModal = async () => {
    setEditingShipment(null);
    setForm(initialForm);
    await loadEligiblePOs();
    setModalOpen(true);
  };

  const openEditModal = (shipment) => {
    setEditingShipment(shipment);
    setForm({
      po_id: shipment.po_id,
      courier_name: shipment.courier_name || "",
      tracking_number: shipment.tracking_number || "",
      dispatch_date: shipment.dispatch_date?.slice(0, 10) || "",
      expected_delivery_date:
        shipment.expected_delivery_date?.slice(0, 10) || "",
      shipment_status: shipment.shipment_status || "Order Placed",
      delivery_location: shipment.delivery_location || "",
      admin_notes: shipment.admin_notes || "",
    });
    setModalOpen(true);
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const saveShipment = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);

      const url = editingShipment
        ? `${API_URL}/api/order-tracking/${editingShipment.id}`
        : `${API_URL}/api/order-tracking`;

      const response = await fetch(url, {
        method: editingShipment ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to save shipment.");
      }

      setModalOpen(false);
      setForm(initialForm);
      setEditingShipment(null);
      await loadShipments();
      alert(data.message || "Shipment saved successfully.");
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteShipment = async (shipment) => {
    if (!window.confirm(`Delete tracking record for ${shipment.po_number}?`))
      return;

    try {
      const response = await fetch(
        `${API_URL}/api/order-tracking/${shipment.id}`,
        { method: "DELETE" },
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to delete shipment.");
      }

      setSelectedShipment(null);
      await loadShipments();
    } catch (err) {
      alert(err.message);
    }
  };

  const selectShipment = async (shipment) => {
    setSelectedShipment(shipment);
    setHistory([]);

    try {
      const response = await fetch(
        `${API_URL}/api/order-tracking/${shipment.id}/history`,
      );
      const data = await response.json();

      if (response.ok && data.success) {
        setHistory(data.history || []);
      }
    } catch (err) {
      console.error("History loading error:", err);
    }
  };

  const latestShipment = selectedShipment || shipments[0];

  return (
    <div className="ot-page">
      {/* TITLE */}
      <div className="ot-page-heading">
        <div>
          <div className="ot-eyebrow">LOGISTICS / OVERVIEW</div>
          <h1>Order Tracking</h1>
          <p>Monitor supplier shipments and delivery progress.</p>
        </div>

        <button className="ot-add-btn" onClick={openCreateModal}>
          <Plus size={18} />
          Add Shipment
        </button>
      </div>

      {error && (
        <div className="ot-error">
          <CircleAlert size={17} />
          {error}
          <button onClick={loadShipments}>Retry</button>
        </div>
      )}

      {/* MAIN DASHBOARD GRID */}
      <div className="ot-dashboard-grid">
        {/* LEFT MAIN CONTENT */}
        <main className="ot-main-column">
          {/* STAT CARDS */}
          <section className="ot-section">
            <div className="ot-section-heading">
              <div>
                <span className="ot-eyebrow">PERFORMANCE</span>
                <h3>Shipment Status</h3>
              </div>
              <span className="ot-muted-label">All time</span>
            </div>

            <div className="ot-stats-grid">
              <div className="ot-stat-card">
                <div className="ot-stat-top">
                  <span>Total Shipments</span>
                  <div className="ot-stat-icon green">
                    <Package size={19} />
                  </div>
                </div>
                <strong>{stats.total}</strong>
                <small>All registered shipments</small>
              </div>

              <div className="ot-stat-card">
                <div className="ot-stat-top">
                  <span>In Transit</span>
                  <div className="ot-stat-icon purple">
                    <Truck size={19} />
                  </div>
                </div>
                <strong>{stats.inTransit}</strong>
                <small>Currently moving</small>
              </div>

              <div className="ot-stat-card">
                <div className="ot-stat-top">
                  <span>Pending Package</span>
                  <div className="ot-stat-icon orange">
                    <Clock3 size={19} />
                  </div>
                </div>
                <strong>{stats.pending}</strong>
                <small>Awaiting dispatch</small>
              </div>

              <div className="ot-stat-card">
                <div className="ot-stat-top">
                  <span>Delivered</span>
                  <div className="ot-stat-icon blue">
                    <PackageCheck size={19} />
                  </div>
                </div>
                <strong>{stats.delivered}</strong>
                <small>Delivery completed</small>
              </div>
            </div>
          </section>

          {/* CHART */}
          <section className="ot-panel ot-chart-panel">
            <div className="ot-panel-heading">
              <div>
                <span className="ot-eyebrow">SHIPMENT ANALYTICS</span>
                <h3>Delivery Activity</h3>
              </div>
              <div className="ot-chart-legend">
                <span>
                  <i className="legend-dispatch" /> Dispatched
                </span>
                <span>
                  <i className="legend-delivered" /> Delivered
                </span>
              </div>
            </div>

            <div className="ot-chart">
              <div className="ot-chart-y">
                {[
                  chartMax,
                  Math.ceil(chartMax * 0.75),
                  Math.ceil(chartMax * 0.5),
                  Math.ceil(chartMax * 0.25),
                  0,
                ].map((n, i) => (
                  <span key={i}>{n}</span>
                ))}
              </div>

              <div className="ot-chart-area">
                <div className="ot-chart-lines">
                  {[0, 1, 2, 3, 4].map((n) => (
                    <i key={n} />
                  ))}
                </div>

                <div className="ot-bars">
                  {weeklyActivity.map((day) => (
                    <div className="ot-bar-group" key={day.label}>
                      <div className="ot-bar-pair">
                        <div
                          className="ot-bar dispatched"
                          style={{
                            height: `${Math.max(4, (day.dispatched / chartMax) * 100)}%`,
                          }}
                          title={`Dispatched: ${day.dispatched}`}
                        />
                        <div
                          className="ot-bar delivered"
                          style={{
                            height: `${Math.max(4, (day.delivered / chartMax) * 100)}%`,
                          }}
                          title={`Delivered: ${day.delivered}`}
                        />
                      </div>
                      <span>{day.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* SHIPMENT TABLE */}
          <section className="ot-panel ot-shipment-panel">
            <div className="ot-panel-heading ot-table-heading">
              <div>
                <span className="ot-eyebrow">PROCUREMENT LOGISTICS</span>
                <h3>Shipment Records</h3>
              </div>
              <button className="ot-text-btn" onClick={loadShipments}>
                View latest <ChevronRight size={15} />
              </button>
            </div>

            <div className="ot-table-toolbar">
              <div className="ot-search">
                <Search size={16} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search PO, supplier, courier..."
                />
              </div>

              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="ot-filter">
                <option value="All">All statuses</option>
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            <div className="ot-table-wrap">
              <table className="ot-table">
                <thead>
                  <tr>
                    <th>Purchase Order</th>
                    <th>Supplier</th>
                    <th>Courier / Tracking</th>
                    <th>Expected Delivery</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="ot-empty">
                        Loading shipment records...
                      </td>
                    </tr>
                  ) : filteredShipments.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="ot-empty">
                        <Package size={28} />
                        <strong>No shipment records found</strong>
                        <span>
                          Create a shipment from an issued purchase order.
                        </span>
                      </td>
                    </tr>
                  ) : (
                    filteredShipments.map((shipment) => (
                      <tr
                        key={shipment.id}
                        className={
                          selectedShipment?.id === shipment.id ? "selected" : ""
                        }
                        onClick={() => selectShipment(shipment)}>
                        <td>
                          <strong className="ot-po-number">
                            {shipment.po_number}
                          </strong>
                          <small>
                            {shipment.items || "Purchase order items"}
                          </small>
                        </td>
                        <td>
                          <strong>{shipment.supplier_name}</strong>
                          <small>{shipment.company_name || "Supplier"}</small>
                        </td>
                        <td>
                          <strong>
                            {shipment.courier_name || "Not assigned"}
                          </strong>
                          <small>
                            {shipment.tracking_number || "No tracking number"}
                          </small>
                        </td>
                        <td>{formatDate(shipment.expected_delivery_date)}</td>
                        <td>
                          <span
                            className={`ot-status ${getStatusClass(shipment.shipment_status)}`}>
                            <i />
                            {shipment.shipment_status}
                          </span>
                        </td>
                        <td>
                          <button
                            className="ot-row-action"
                            title="Edit shipment"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(shipment);
                            }}>
                            <Pencil size={15} />
                          </button>
                          <button
                            className="ot-row-action danger"
                            title="Delete shipment"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteShipment(shipment);
                            }}>
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="ot-table-footer">
              Showing {filteredShipments.length} of {shipments.length} shipments
            </div>
          </section>
        </main>

        {/* RIGHT TRACKING COLUMN */}
        <aside className="ot-side-column">
          <section className="ot-panel ot-delivery-panel">
            <div className="ot-panel-heading">
              <div>
                <span className="ot-eyebrow">DELIVERY OVERVIEW</span>
                <h3>Shipment Summary</h3>
              </div>
              <MoreHorizontal size={19} />
            </div>

            <div className="ot-donut-wrap">
              <div
                className="ot-donut"
                style={{
                  "--progress": `${stats.total ? (stats.delivered / stats.total) * 100 : 0}%`,
                }}>
                <div>
                  <strong>
                    {stats.total
                      ? Math.round((stats.delivered / stats.total) * 100)
                      : 0}
                    %
                  </strong>
                  <span>Delivered</span>
                </div>
              </div>
            </div>

            <div className="ot-summary-list">
              <div>
                <span>
                  <i className="summary-dot green-dot" /> Delivered
                </span>
                <strong>{stats.delivered}</strong>
              </div>
              <div>
                <span>
                  <i className="summary-dot purple-dot" /> In Transit
                </span>
                <strong>{stats.inTransit}</strong>
              </div>
              <div>
                <span>
                  <i className="summary-dot orange-dot" /> Pending
                </span>
                <strong>{stats.pending}</strong>
              </div>
              <div>
                <span>
                  <i className="summary-dot red-dot" /> Delayed
                </span>
                <strong>{stats.delayed}</strong>
              </div>
            </div>
          </section>

          <section className="ot-panel ot-timeline-panel">
            <div className="ot-panel-heading">
              <div>
                <span className="ot-eyebrow">LATEST ACTIVITY</span>
                <h3>Tracking Timeline</h3>
              </div>
              <Activity size={19} />
            </div>

            {latestShipment ? (
              <>
                <div className="ot-timeline-shipment">
                  <div className="ot-timeline-shipment-icon">
                    <PackageCheck size={21} />
                  </div>
                  <div>
                    <span>TRACKING PURCHASE ORDER</span>
                    <strong>{latestShipment.po_number}</strong>
                    <small>{latestShipment.supplier_name}</small>
                  </div>
                </div>

                <div className="ot-latest-status">
                  <div className="ot-latest-status-top">
                    <span> CURRENT SHIPMENT STATUS</span>
                    <span
                      className={`ot-status ${getStatusClass(latestShipment.shipment_status)}`}>
                      <i />
                      {latestShipment.shipment_status}
                    </span>
                  </div>

                  <div className="ot-status-progress">
                    <div className="ot-status-progress-icon">
                      <Truck size={20} />
                    </div>
                    <div>
                      <strong>{latestShipment.shipment_status}</strong>
                      <p>
                        {latestShipment.admin_notes ||
                          "Shipment status recorded successfully."}
                      </p>
                    </div>
                  </div>

                  <div className="ot-status-meta">
                    <span>
                      <CalendarDays size={13} />
                      Expected delivery
                    </span>
                    <strong>
                      {formatDate(latestShipment.expected_delivery_date)}
                    </strong>
                  </div>

                  <div className="ot-status-meta">
                    <span>
                      <MapPin size={13} />
                      Destination
                    </span>
                    <strong>
                      {latestShipment.delivery_location || "Not specified"}
                    </strong>
                  </div>
                </div>

                <div className="ot-history-heading">
                  <strong>Status History</strong>
                  <span>{history.length} updates</span>
                </div>

                <div className="ot-timeline">
                  {history.length > 0 ? (
                    history.map((item, index) => (
                      <div className="ot-timeline-item" key={item.id}>
                        <div
                          className={`ot-timeline-dot ${index === 0 ? "active" : ""}`}
                        />
                        <div className="ot-timeline-content">
                          <strong>{item.new_status}</strong>
                          <small>{formatDate(item.created_at)}</small>
                          {item.remarks && <p>{item.remarks}</p>}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="ot-timeline-item">
                      <div className="ot-timeline-dot active" />
                      <div className="ot-timeline-content">
                        <strong>{latestShipment.shipment_status}</strong>
                        <small>Latest recorded status</small>
                        <p>No previous status updates available.</p>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  className="ot-details-btn"
                  onClick={() => openEditModal(latestShipment)}>
                  <Pencil size={14} />
                  Update Shipment
                  <ChevronRight size={16} />
                </button>
              </>
            ) : (
              <div className="ot-side-empty">
                <Truck size={30} />
                <p>
                  Shipment activity will appear here once you add a shipment.
                </p>
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* ADD / EDIT SHIPMENT MODAL */}
      {modalOpen && (
        <div className="ot-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="ot-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ot-modal-header">
              <div>
                <span className="ot-eyebrow">SHIPMENT MANAGEMENT</span>
                <h2>
                  {editingShipment ? "Update Shipment" : "Add New Shipment"}
                </h2>
                <p>Enter supplier shipment and delivery details.</p>
              </div>
              <button
                className="ot-modal-close"
                onClick={() => setModalOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveShipment}>
              <div className="ot-form-grid">
                <label className="full">
                  Purchase Order *
                  <select
                    name="po_id"
                    value={form.po_id}
                    onChange={handleFormChange}
                    required
                    disabled={!!editingShipment}>
                    <option value="">Select an issued purchase order</option>
                    {editingShipment && (
                      <option value={editingShipment.po_id}>
                        {editingShipment.po_number} —{" "}
                        {editingShipment.supplier_name}
                      </option>
                    )}
                    {eligiblePOs.map((po) => (
                      <option value={po.id} key={po.id}>
                        {po.po_number} — {po.supplier_name}
                      </option>
                    ))}
                  </select>
                  {!editingShipment && eligiblePOs.length === 0 && (
                    <small>No eligible issued purchase orders available.</small>
                  )}
                </label>

                <label>
                  Courier Name
                  <input
                    name="courier_name"
                    value={form.courier_name}
                    onChange={handleFormChange}
                    placeholder="e.g. Blue Dart"
                  />
                </label>

                <label>
                  Tracking Number
                  <input
                    name="tracking_number"
                    value={form.tracking_number}
                    onChange={handleFormChange}
                    placeholder="Enter tracking ID"
                  />
                </label>

                <label>
                  Dispatch Date
                  <input
                    type="date"
                    name="dispatch_date"
                    value={form.dispatch_date}
                    onChange={handleFormChange}
                  />
                </label>

                <label>
                  Expected Delivery
                  <input
                    type="date"
                    name="expected_delivery_date"
                    value={form.expected_delivery_date}
                    onChange={handleFormChange}
                  />
                </label>

                <label>
                  Shipment Status
                  <select
                    name="shipment_status"
                    value={form.shipment_status}
                    onChange={handleFormChange}>
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Delivery Location
                  <input
                    name="delivery_location"
                    value={form.delivery_location}
                    onChange={handleFormChange}
                    placeholder="Warehouse / destination"
                  />
                </label>

                <label className="full">
                  Admin Notes
                  <textarea
                    name="admin_notes"
                    value={form.admin_notes}
                    onChange={handleFormChange}
                    placeholder="Add supplier confirmation or delivery remarks..."
                    rows="3"
                  />
                </label>
              </div>

              <div className="ot-modal-footer">
                <button
                  type="button"
                  className="ot-cancel-btn"
                  onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="ot-save-btn" disabled={saving}>
                  {saving
                    ? "Saving..."
                    : editingShipment
                      ? "Save Changes"
                      : "Create Shipment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default OrderTracking;


