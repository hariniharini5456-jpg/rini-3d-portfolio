import React, { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Truck,
  ShoppingCart,
  Clock,
  Download,
  ShieldCheck,
  Sparkles,
  Activity,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const API_URL = import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com";

const currency = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

const number = (value) => Number(value || 0).toLocaleString("en-IN");

const STATUS_COLORS = {
  Draft: "#94a3b8",
  Issued: "#8c7cf5",
  "Partially Received": "#fbbf24",
  Completed: "#65d9aa",
  Cancelled: "#fb7185",
};

const getToken = () =>
  sessionStorage.getItem("procureflow_token") ||
  localStorage.getItem("procureflow_token") ||
  localStorage.getItem("token") ||
  "";

async function apiGet(path, signal) {
  const token = getToken();

  const response = await fetch(`${API_URL}${path}`, {
    signal,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  const json = await response.json().catch(() => ({}));

  if (!response.ok || json.success === false) {
    throw new Error(json.message || `Request failed (${response.status})`);
  }

  return json;
}

function downloadCsv(rows, filename) {
  const csv = rows
    .map((row) =>
      row
        .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
        .join(","),
    )
    .join("\r\n");

  const blob = new Blob(["\uFEFF", csv], {
    type: "text/csv;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

function Overview() {
  const [suppliers, setSuppliers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [overview, setOverview] = useState(null);

  const [period, setPeriod] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  // ==========================================
  // FETCH DASHBOARD DATA
  // ==========================================

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      setLoading(true);
      setError("");

      try {
        const [supplierResult, orderResult, overviewResult] = await Promise.all(
          [
            apiGet("/api/suppliers", controller.signal),
            apiGet("/api/purchase-orders", controller.signal),
            apiGet(
              `/api/purchase-overview?period=${period}`,
              controller.signal,
            ),
          ],
        );

        if (controller.signal.aborted) return;

        if (
          !Array.isArray(supplierResult.suppliers) ||
          !Array.isArray(orderResult.orders)
        ) {
          throw new Error(
            "Unexpected supplier or purchase order API response.",
          );
        }

        setSuppliers(supplierResult.suppliers);
        setOrders(orderResult.orders);
        setOverview(overviewResult);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message || "Unable to load dashboard.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => controller.abort();
  }, [period, refreshKey]);

  // ==========================================
  // FILTER PURCHASE ORDERS
  // ==========================================

  const filteredOrders = useMemo(() => {
    if (period === "all") return orders;

    const now = new Date();

    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    return orders.filter((order) => {
      if (!order.order_date) return false;

      const raw = String(order.order_date).slice(0, 10);

      const date = new Date(
        raw.length === 10 ? `${raw}T00:00:00` : order.order_date,
      );

      if (Number.isNaN(date.getTime())) return false;

      const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());

      if (period === "today") {
        return day.getTime() === today.getTime();
      }

      if (period === "week") {
        const start = new Date(today);
        start.setDate(today.getDate() - 6);

        return day >= start && day <= today;
      }

      if (period === "month") {
        return (
          day.getMonth() === today.getMonth() &&
          day.getFullYear() === today.getFullYear()
        );
      }

      if (period === "year") {
        return day.getFullYear() === today.getFullYear();
      }

      return true;
    });
  }, [orders, period]);

  // ==========================================
  // DASHBOARD STATISTICS
  // ==========================================

  const stats = useMemo(() => {
    const activeSuppliers = suppliers.filter(
      (supplier) => String(supplier.status).toLowerCase() === "active",
    ).length;

    const completed = filteredOrders.filter(
      (order) => order.order_status === "Completed",
    ).length;

    const cancelled = filteredOrders.filter(
      (order) => order.order_status === "Cancelled",
    ).length;

    const pending = filteredOrders.filter(
      (order) => !["Completed", "Cancelled"].includes(order.order_status),
    ).length;

    const orderValue = filteredOrders.reduce(
      (sum, order) => sum + Number(order.grand_total || 0),
      0,
    );

    return {
      activeSuppliers,
      completed,
      cancelled,
      pending,
      orderValue,

      activeRate: suppliers.length
        ? (activeSuppliers / suppliers.length) * 100
        : 0,
    };
  }, [suppliers, filteredOrders]);

  // ==========================================
  // MONTHLY PURCHASE ORDER DATA
  // ==========================================

  const monthlyData = useMemo(() => {
    const totals = new Map();

    filteredOrders.forEach((order) => {
      if (!order.order_date) return;

      const date = new Date(order.order_date);

      if (Number.isNaN(date.getTime())) return;

      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
        2,
        "0",
      )}`;

      totals.set(key, (totals.get(key) || 0) + Number(order.grand_total || 0));
    });

    return [...totals.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, spending]) => ({
        month: new Date(`${key}-01T00:00:00`).toLocaleDateString("en-IN", {
          month: "short",
          year: "2-digit",
        }),
        spending,
      }));
  }, [filteredOrders]);

  // ==========================================
  // DEPARTMENT DATA
  // ==========================================

  const departmentData = useMemo(
    () =>
      (overview?.departments || [])
        .map((department) => ({
          name: department.department || "Unassigned",
          value: Number(department.estimated_value || 0),
          count: Number(department.requisition_count || 0),
        }))
        .filter((department) => department.value > 0 || department.count > 0),
    [overview],
  );

  // ==========================================
  // PURCHASE ORDER STATUS DATA
  // ==========================================

  const statusData = useMemo(
    () =>
      Object.keys(STATUS_COLORS).map((name) => ({
        name,
        value: filteredOrders.filter((order) => order.order_status === name)
          .length,
        color: STATUS_COLORS[name],
      })),
    [filteredOrders],
  );

  // ==========================================
  // EXPORT REPORT
  // ==========================================

  const exportReport = useCallback(() => {
    const rows = [
      ["PO Number", "Supplier", "Order Date", "Status", "Grand Total (INR)"],

      ...filteredOrders.map((order) => [
        order.po_number,
        order.supplier_name || "",
        order.order_date ? String(order.order_date).slice(0, 10) : "",
        order.order_status,
        Number(order.grand_total || 0),
      ]),
    ];

    downloadCsv(rows, `procureflow-orders-${period}.csv`);
  }, [filteredOrders, period]);

  const tooltipStyle = {
    background: "#222440",
    border: "1px solid rgba(255,255,255,.12)",
    borderRadius: 10,
    color: "#fff",
  };

  // ==========================================
  // MAIN DASHBOARD
  // ==========================================

  return (
    <div className="overview-page">
      {/* ERROR MESSAGE */}

      {error && (
        <div
          role="alert"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: 15,
            marginBottom: 18,
            background: "#3b1d2b",
            color: "#fecaca",
            borderRadius: 12,
          }}>
          <AlertCircle size={20} />

          {error}

          <button
            type="button"
            onClick={() => setRefreshKey((key) => key + 1)}
            style={{ marginLeft: "auto" }}>
            Retry
          </button>
        </div>
      )}

      {/* ======================================
          1. PROCUREMENT COMMAND DECK
      ====================================== */}

      <motion.section
        className="command-deck"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}>
        <div className="command-glow command-glow-one" />
        <div className="command-glow command-glow-two" />

        <div className="command-content">
          <div className="command-topline">
            <span className="command-eyebrow">
              <Sparkles size={14} />
              PROCUREMENT INTELLIGENCE
            </span>

            <span className="system-live">
              <span className="live-dot" />

              {loading
                ? "SYNCING"
                : error
                  ? "DATA UNAVAILABLE"
                  : "DATA CONNECTED"}
            </span>
          </div>

          <div className="command-heading">
            <div>
              <h1>Procurement in Motion.</h1>

              <p>
                Live supplier, requisition and purchase order insights from
                ProcureFlow.
              </p>
            </div>

            <div className="command-actions">
              <button
                className="command-outline-btn"
                type="button"
                onClick={() => setRefreshKey((key) => key + 1)}
                disabled={loading}>
                <RefreshCw size={16} />
                Refresh
              </button>

              <button
                className="command-primary-btn"
                type="button"
                onClick={exportReport}
                disabled={loading || !!error}>
                <Download size={16} />
                Export Report
              </button>
            </div>
          </div>

          <div className="command-bottom">
            {/* ACTIVE SUPPLIER RATE */}

            <div className="health-card">
              <div className="health-card-heading">
                <div className="health-title">
                  <ShieldCheck size={19} />
                  <span>Active Supplier Rate</span>
                </div>

                <strong>
                  {loading || error ? "—" : `${stats.activeRate.toFixed(1)}%`}
                </strong>
              </div>

              <div className="health-track">
                <motion.div
                  className="health-progress"
                  initial={{ width: 0 }}
                  animate={{
                    width: loading || error ? "0%" : `${stats.activeRate}%`,
                  }}
                />
              </div>

              <span className="health-caption">
                Percentage of registered suppliers marked active
              </span>
            </div>

            {/* LIVE METRICS */}

            <div className="command-metrics">
              {[
                {
                  label: "Suppliers",
                  value: suppliers.length,
                  icon: Truck,
                  color: "metric-purple",
                },
                {
                  label: "Purchase Orders",
                  value: filteredOrders.length,
                  icon: ShoppingCart,
                  color: "metric-blue",
                },
                {
                  label: "Open Orders",
                  value: stats.pending,
                  icon: Clock,
                  color: "metric-orange",
                },
              ].map((item) => (
                <motion.div
                  className="command-metric"
                  key={item.label}
                  whileHover={{ y: -5 }}>
                  <div className={`metric-icon ${item.color}`}>
                    <item.icon size={19} />
                  </div>

                  <div>
                    <strong>
                      {loading || error ? "—" : number(item.value)}
                    </strong>

                    <span>{item.label}</span>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </motion.section>

      {/* ======================================
          2. PROCUREMENT ANALYTICS
      ====================================== */}

      <div className="analytics-grid">
        {/* MONTHLY PURCHASE VALUE */}

        <div className="dashboard-panel procurement-panel">
          <div className="panel-heading">
            <div>
              <h3>Procurement Overview</h3>
              <p>Purchase order value by month</p>
            </div>

            <select
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
              aria-label="Dashboard date range">
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="week">Last 7 Days</option>
              <option value="month">This Month</option>
              <option value="year">This Year</option>
            </select>
          </div>

          <div className="chart-summary">
            <h2>{loading || error ? "—" : currency(stats.orderValue)}</h2>

            <small>Total purchase order value · {period}</small>
          </div>

          <div className="main-chart">
            {monthlyData.length && !loading && !error ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyData}>
                  <defs>
                    <linearGradient
                      id="spendingGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1">
                      <stop offset="0%" stopColor="#7466e8" stopOpacity={0.3} />

                      <stop
                        offset="95%"
                        stopColor="#7466e8"
                        stopOpacity={0.01}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="rgba(255,255,255,.12)"
                  />

                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fill: "#aaaac5",
                      fontSize: 11,
                    }}
                  />

                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fill: "#aaaac5",
                      fontSize: 10,
                    }}
                    tickFormatter={(value) => `${value / 1000}k`}
                  />

                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value) => currency(value)}
                  />

                  <Area
                    type="monotone"
                    dataKey="spending"
                    stroke="#8b7cf6"
                    strokeWidth={3}
                    fill="url(#spendingGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="overview-empty">
                {loading
                  ? "Loading chart..."
                  : error
                    ? "Chart unavailable"
                    : "No purchase orders in this period"}
              </div>
            )}
          </div>
        </div>

        {/* DEPARTMENT ANALYTICS */}

        <div className="dashboard-panel category-panel">
          <div className="panel-heading">
            <div>
              <h3>Requisitions by Department</h3>
              <p>Estimated purchase value by department</p>
            </div>
          </div>

          <div className="category-chart">
            {departmentData.length && !loading && !error ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={departmentData}
                  layout="vertical"
                  margin={{ left: 10, right: 15 }}>
                  <CartesianGrid
                    horizontal={false}
                    stroke="rgba(255,255,255,.12)"
                  />

                  <XAxis type="number" hide />

                  <YAxis
                    type="category"
                    dataKey="name"
                    width={115}
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fill: "#aaaac5",
                      fontSize: 10,
                    }}
                  />

                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value) => currency(value)}
                  />

                  <Bar
                    dataKey="value"
                    name="Estimated Value"
                    fill="#806df0"
                    radius={[0, 7, 7, 0]}
                    barSize={16}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="overview-empty">
                {loading
                  ? "Loading departments..."
                  : error
                    ? "Chart unavailable"
                    : "No requisition data available"}
              </div>
            )}
          </div>

          <div className="category-footer">
            <span>
              <i className="category-dot" />
              Requisition distribution
            </span>

            <strong>
              {loading || error
                ? "—"
                : `${number(
                    overview?.summary?.total_requisitions,
                  )} Requisitions`}
            </strong>
          </div>
        </div>
      </div>

      {/* ======================================
          3. SUPPLIER & ORDER INTELLIGENCE
      ====================================== */}

      <motion.section
        className="final-analytics-section"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}>
        <div className="final-analytics-header">
          <div>
            <span className="final-analytics-eyebrow">
              <Sparkles size={14} />
              BUSINESS PERFORMANCE
            </span>

            <h2>Supplier & Order Intelligence</h2>

            <p>Real supplier activity and purchase order status breakdown.</p>
          </div>

          <span className="final-analytics-status">
            <span className="live-dot" />
            Database Analytics
          </span>
        </div>

        <div className="final-analytics-grid">
          {/* SUPPLIER STATUS */}

          <motion.div
            className="final-chart-card supplier-chart-card"
            whileHover={{ y: -4 }}>
            <div className="final-chart-heading">
              <div>
                <span className="final-chart-label">SUPPLIER ACTIVITY</span>

                <h3>Supplier Status</h3>

                <p>Active versus inactive supplier accounts</p>
              </div>

              <div className="final-chart-icon supplier-icon">
                <ShieldCheck size={20} />
              </div>
            </div>

            <div className="overview-supplier-score">
              <strong>
                {loading || error ? "—" : `${stats.activeRate.toFixed(1)}%`}
              </strong>

              <span>Active Supplier Rate</span>

              <div className="overview-score-track">
                <div
                  style={{
                    width: `${stats.activeRate}%`,
                  }}
                />
              </div>
            </div>

            <div className="supplier-stats">
              <div className="supplier-stat-row">
                <div>
                  <span className="supplier-status-dot verified-dot" />
                  <span>Active Suppliers</span>
                </div>

                <strong>
                  {loading || error ? "—" : number(stats.activeSuppliers)}
                </strong>
              </div>

              <div className="supplier-stat-row">
                <div>
                  <span className="supplier-status-dot review-dot" />
                  <span>Other / Inactive</span>
                </div>

                <strong>
                  {loading || error
                    ? "—"
                    : number(suppliers.length - stats.activeSuppliers)}
                </strong>
              </div>

              <div className="supplier-stat-row total-suppliers">
                <div>
                  <span className="supplier-status-dot total-dot" />
                  <span>Total Suppliers</span>
                </div>

                <strong>
                  {loading || error ? "—" : number(suppliers.length)}
                </strong>
              </div>
            </div>
          </motion.div>

          {/* PURCHASE ORDER DISTRIBUTION */}

          <motion.div
            className="final-chart-card order-chart-card"
            whileHover={{ y: -4 }}>
            <div className="final-chart-heading">
              <div>
                <span className="final-chart-label">
                  PURCHASE ORDER ANALYSIS
                </span>

                <h3>Order Distribution</h3>

                <p>Actual order statuses</p>
              </div>

              <div className="final-chart-icon order-icon">
                <ShoppingCart size={20} />
              </div>
            </div>

            <div className="order-donut-container">
              {!loading && !error && filteredOrders.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData.filter((item) => item.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={76}
                      outerRadius={105}
                      paddingAngle={4}
                      stroke="none">
                      {statusData
                        .filter((item) => item.value > 0)
                        .map((item) => (
                          <Cell key={item.name} fill={item.color} />
                        ))}
                    </Pie>

                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value, name) => [`${value} Orders`, name]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="overview-empty">
                  {loading
                    ? "Loading..."
                    : error
                      ? "Unavailable"
                      : "No orders yet"}
                </div>
              )}

              <div className="order-donut-center">
                <strong>
                  {loading || error ? "—" : number(filteredOrders.length)}
                </strong>

                <span>Total Orders</span>
              </div>
            </div>

            <div className="order-status-list">
              {statusData.map((item) => (
                <div className="order-status-item" key={item.name}>
                  <div className="order-status-name">
                    <span
                      className="order-status-dot"
                      style={{
                        backgroundColor: item.color,
                      }}
                    />

                    <span>{item.name}</span>
                  </div>

                  <div className="order-status-value">
                    <strong>{loading || error ? "—" : item.value}</strong>

                    <span>
                      {!loading && !error && filteredOrders.length
                        ? `${(
                            (item.value / filteredOrders.length) *
                            100
                          ).toFixed(1)}%`
                        : "0%"}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="order-chart-footer">
              <Activity size={15} />
              <span>Purchase order status overview</span>
            </div>
          </motion.div>
        </div>
      </motion.section>
    </div>
  );
}

export default Overview;


