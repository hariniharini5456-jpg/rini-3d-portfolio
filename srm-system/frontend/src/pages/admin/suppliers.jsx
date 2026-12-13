import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  SlidersHorizontal,
  Globe2,
  Building2,
  X,
  Network,
  Mail,
  Phone,
  MapPin,
  Hash,
  Users,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  UserRound,
  Layers,
} from "lucide-react";
import "./supplier.css";

const API_URL = import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com";

const categoryColors = [
  "#FFB94F",
  "#E8C95C",
  "#D9D46A",
  "#F39C52",
  "#6CC5C8",
  "#A99AE8",
  "#F28FA5",
  "#79A8EA",
];

// NORMALIZE STAFF SUPPLIER DATA
const normalizeSupplier = (row, index) => {
  const category = row.department_name || row.departmentName || "Uncategorized";

  return {
    id: row.id,
    supplierCode: row.supplier_code || row.supplierCode || "",
    name: row.supplier_name || row.name || "Unnamed Supplier",
    companyName: row.company_name || row.companyName || "",
    category,
    contact: row.contact_person || row.contactPerson || row.contact || "",
    gender: row.gender || "",
    email: row.email || "",
    phone: row.phone || "",
    address: row.address || "",
    gst: row.gst_number || row.gstNumber || row.gst || "",
    status:
      String(row.status || "active").toLowerCase() === "active"
        ? "Active"
        : "Inactive",
    color: categoryColors[index % categoryColors.length],
  };
};

// GENERATE NETWORK POSITIONS
// These are only visual positions, not fake supplier records.
function createNetwork(count) {
  const rings = [57, 101, 145, 190];
  const nodes = [];

  for (let i = 0; i < count; i++) {
    const ringIndex = i % rings.length;
    const ringCount = Math.ceil(count / rings.length);
    const positionInRing = Math.floor(i / rings.length);

    const angle = (positionInRing / ringCount) * Math.PI * 2 - Math.PI / 2;

    const radius = rings[ringIndex] + Math.sin(i * 12.73) * 4;

    nodes.push({
      x: 250 + Math.cos(angle) * radius,
      y: 250 + Math.sin(angle) * radius,
      r: 4 + Math.abs(Math.sin(i * 8.2)) * 3,
      delay: (i % 20) * 0.025,
    });
  }

  return nodes;
}

// API ERROR HANDLING
async function getApiError(response) {
  const data = await response.json().catch(() => ({}));

  return data.message || data.error || `Request failed (${response.status})`;
}

function Suppliers() {
  // SUPPLIER DATA
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  // FILTERS
  const [search, setSearch] = useState("");
  const [industry, setIndustry] = useState("All Industries");
  const [statusFilter, setStatusFilter] = useState("All");
  const [maxSuppliers, setMaxSuppliers] = useState("All");
  const [showFilters, setShowFilters] = useState(false);

  // SELECTED SUPPLIER
  const [selectedSupplier, setSelectedSupplier] = useState(null);

  // FETCH SUPPLIERS CREATED BY STAFF
  const fetchSuppliers = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_URL}/api/suppliers`);

      if (!response.ok) {
        throw new Error(await getApiError(response));
      }

      const data = await response.json();

      const rows = Array.isArray(data)
        ? data
        : data.suppliers || data.data || [];

      if (!Array.isArray(rows)) {
        throw new Error("Invalid supplier response from server.");
      }

      // UNIQUE CATEGORY LIST
      const categories = [
        ...new Set(
          rows.map(
            (row) =>
              row.department_name || row.departmentName || "Uncategorized",
          ),
        ),
      ];

      // NORMALIZE SUPPLIERS
      setSuppliers(
        rows.map((row) => {
          const category =
            row.department_name || row.departmentName || "Uncategorized";

          return normalizeSupplier(row, categories.indexOf(category));
        }),
      );

      setLastUpdated(new Date());
    } catch (err) {
      console.error("Error fetching suppliers:", err);

      setError(err.message || "Failed to load suppliers.");

      setSuppliers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // INITIAL API CALL
  useEffect(() => {
    fetchSuppliers();
  }, [fetchSuppliers]);

  // DYNAMIC CATEGORY LIST
  const supplierGroups = useMemo(() => {
    const categories = [
      ...new Set(suppliers.map((supplier) => supplier.category)),
    ];

    return categories.map((name, index) => ({
      name,
      count: suppliers.filter((supplier) => supplier.category === name).length,
      color: categoryColors[index % categoryColors.length],
    }));
  }, [suppliers]);

  // DYNAMIC COUNTS
  const activeCount = suppliers.filter(
    (supplier) => supplier.status === "Active",
  ).length;

  const inactiveCount = suppliers.length - activeCount;

  // SEARCH AND FILTER
  const filteredSuppliers = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return suppliers.filter((supplier) => {
      const searchableValues = [
        supplier.name,
        supplier.supplierCode,
        supplier.companyName,
        supplier.category,
        supplier.contact,
        supplier.email,
        supplier.phone,
        supplier.address,
        supplier.gst,
      ];

      const matchesSearch = searchableValues.some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(keyword),
      );

      const matchesCategory =
        industry === "All Industries" || supplier.category === industry;

      const matchesStatus =
        statusFilter === "All" || supplier.status === statusFilter;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [suppliers, search, industry, statusFilter]);

  // NETWORK SUPPLIER LIMIT
  const visibleSuppliers = useMemo(() => {
    if (maxSuppliers === "All") {
      return filteredSuppliers;
    }

    return filteredSuppliers.slice(0, Number(maxSuppliers));
  }, [filteredSuppliers, maxSuppliers]);

  // NETWORK POSITIONS
  const networkNodes = useMemo(
    () => createNetwork(visibleSuppliers.length),
    [visibleSuppliers.length],
  );

  // SELECTED SUPPLIER DETAILS
  const selected = suppliers.find(
    (supplier) => String(supplier.id) === String(selectedSupplier),
  );

  // RESET FILTERS
  const resetFilters = () => {
    setSearch("");
    setIndustry("All Industries");
    setStatusFilter("All");
    setMaxSuppliers("All");
    setSelectedSupplier(null);
  };

  return (
    <div className="supplier-universe">
      {/* HEADER */}
      <div className="universe-header">
        <div>
          <span className="universe-eyebrow">
            <Network size={13} />
            SUPPLIER INTELLIGENCE
          </span>

          <h1>Supplier Universe</h1>

          <p>
            Explore, discover and monitor your connected supplier ecosystem.
          </p>

          {lastUpdated && !loading && (
            <small>Last synchronized: {lastUpdated.toLocaleTimeString()}</small>
          )}
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button
            className="universe-filter-toggle"
            onClick={fetchSuppliers}
            disabled={loading}
            type="button">
            <RefreshCw size={16} className={loading ? "spin" : ""} />
            Refresh
          </button>

          <button
            className="universe-filter-toggle"
            onClick={() => setShowFilters(!showFilters)}
            type="button">
            <SlidersHorizontal size={16} />
            Filters
          </button>
        </div>
      </div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="supplier-selection" style={{ marginBottom: 20 }}>
          <AlertCircle size={20} color="#DC4444" />

          <strong>Unable to load suppliers</strong>

          <span>{error}</span>

          <button
            className="universe-filter-toggle"
            onClick={fetchSuppliers}
            type="button">
            Try Again
          </button>
        </div>
      )}

      {/* MAIN WORKSPACE */}
      <div className="universe-workspace">
        {/* LEFT NETWORK SECTION */}
        <section className="universe-visual">
          {/* CONNECTION STATUS */}
          <div className="network-status">
            <span className="network-live-dot" />

            {loading
              ? "SYNCHRONIZING SUPPLIERS"
              : error
                ? "CONNECTION ERROR"
                : "CONNECTED SUPPLIER NETWORK"}
          </div>

          {/* STATISTICS */}
          <div className="network-stats">
            <div>
              <strong>{loading ? "—" : filteredSuppliers.length}</strong>
              <span>Matching Suppliers</span>
            </div>

            <div>
              <strong>{loading ? "—" : activeCount}</strong>
              <span>Active</span>
            </div>

            <div>
              <strong>{loading ? "—" : inactiveCount}</strong>
              <span>Inactive</span>
            </div>
          </div>

          {/* NETWORK VISUALIZATION */}
          <div className="network-canvas">
            {loading ? (
              <div className="supplier-no-results">
                Loading supplier network...
              </div>
            ) : error ? (
              <div className="supplier-no-results">Network unavailable</div>
            ) : visibleSuppliers.length === 0 ? (
              <div className="supplier-no-results">
                <Users size={35} />

                <h3>No suppliers available</h3>

                <p>
                  Supplier records will appear here after they are registered by
                  Staff.
                </p>
              </div>
            ) : (
              <svg
                viewBox="0 0 500 500"
                className="supplier-network-svg"
                role="img"
                aria-label="Interactive supplier network">
                <defs>
                  <radialGradient id="networkCenter">
                    <stop offset="0%" stopColor="#23396D" />
                    <stop offset="100%" stopColor="#0B1435" />
                  </radialGradient>

                  <filter id="bubbleGlow">
                    <feGaussianBlur stdDeviation="3" result="blur" />

                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* NETWORK RINGS */}
                {[190, 145, 101, 57].map((radius) => (
                  <circle
                    key={radius}
                    cx="250"
                    cy="250"
                    r={radius}
                    fill="none"
                    stroke="#34436E"
                    strokeWidth="1"
                    strokeDasharray="3 8"
                    opacity="0.55"
                  />
                ))}

                {/* SUPPLIER NODES */}
                {visibleSuppliers.map((supplier, index) => {
                  const node = networkNodes[index];

                  if (!node) return null;

                  return (
                    <motion.circle
                      key={supplier.id}
                      cx={node.x}
                      cy={node.y}
                      r={
                        String(selectedSupplier) === String(supplier.id)
                          ? node.r + 3
                          : node.r
                      }
                      fill={supplier.color}
                      stroke="#FFE3A2"
                      strokeWidth="0.9"
                      opacity={0.9}
                      filter="url(#bubbleGlow)"
                      initial={{
                        opacity: 0,
                        scale: 0,
                      }}
                      animate={{
                        opacity: [0.65, 1, 0.75],
                        scale: 1,
                      }}
                      transition={{
                        opacity: {
                          duration: 2.5,
                          repeat: Infinity,
                          delay: node.delay,
                        },
                        scale: {
                          duration: 0.45,
                          delay: node.delay,
                        },
                      }}
                      style={{
                        transformOrigin: `${node.x}px ${node.y}px`,
                        cursor: "pointer",
                      }}
                      className="supplier-bubble"
                      onClick={() => setSelectedSupplier(supplier.id)}>
                      <title>
                        {supplier.name} - {supplier.category}
                      </title>
                    </motion.circle>
                  );
                })}

                {/* CENTER BRAND */}
                <circle
                  cx="250"
                  cy="250"
                  r="36"
                  fill="url(#networkCenter)"
                  stroke="#8297D5"
                  strokeOpacity="0.5"
                />

                <circle
                  cx="250"
                  cy="250"
                  r="27"
                  fill="#FFFFFF"
                  stroke="#A8B8E9"
                  strokeWidth="2"
                />

                <text
                  x="250"
                  y="247"
                  textAnchor="middle"
                  fill="#17254D"
                  fontSize="10"
                  fontWeight="800">
                  PF
                </text>

                <text
                  x="250"
                  y="260"
                  textAnchor="middle"
                  fill="#53648E"
                  fontSize="6">
                  NETWORK
                </text>
              </svg>
            )}
          </div>

          {/* CATEGORY LEGEND */}
          {!loading && !error && supplierGroups.length > 0 && (
            <div className="network-legend">
              {supplierGroups.map((group) => (
                <span key={group.name}>
                  <i
                    style={{
                      background: group.color,
                    }}
                  />
                  {group.name} ({group.count})
                </span>
              ))}
            </div>
          )}

          {/* SEARCH */}
          <div className="network-search">
            <Search size={17} />

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search supplier, code, company or email..."
            />

            {search && (
              <button onClick={() => setSearch("")} type="button">
                <X size={15} />
              </button>
            )}
          </div>

          {/* SELECTED SUPPLIER DETAILS */}
          <AnimatePresence>
            {selected && (
              <motion.div
                className="supplier-selection"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 15 }}>
                <button
                  className="selection-close"
                  onClick={() => setSelectedSupplier(null)}
                  type="button">
                  <X size={15} />
                </button>

                <span className="selection-label">SELECTED SUPPLIER</span>

                <strong>{selected.name}</strong>

                <span>
                  <Hash size={13} />
                  {selected.supplierCode || "Code unavailable"}
                </span>

                <span>
                  <Building2 size={13} />
                  {selected.companyName || "Company not provided"}
                </span>

                <span>
                  <UserRound size={13} />
                  {selected.contact || "Contact not provided"}
                </span>

                <span>
                  <Layers size={13} />
                  {selected.category}
                </span>

                <span>
                  <Mail size={13} />
                  {selected.email || "Email not provided"}
                </span>

                <span>
                  <Phone size={13} />
                  {selected.phone || "Phone not provided"}
                </span>

                <span>
                  <MapPin size={13} />
                  {selected.address || "Address not provided"}
                </span>

                <span>
                  <Hash size={13} />
                  GST: {selected.gst || "Not provided"}
                </span>

                <span>
                  <CheckCircle2 size={13} />
                  {selected.status}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* RIGHT FILTER PANEL */}
        <aside className={`universe-controls ${showFilters ? "show" : ""}`}>
          <div className="controls-heading">
            <div>
              <span>NETWORK CONTROLS</span>
              <h3>Explore Suppliers</h3>
            </div>

            <Globe2 size={21} />
          </div>

          {/* CATEGORY FILTER */}
          <label className="universe-label">Industry / Category</label>

          <select
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}>
            <option value="All Industries">All Industries</option>

            {supplierGroups.map((group) => (
              <option key={group.name} value={group.name}>
                {group.name} ({group.count})
              </option>
            ))}
          </select>

          <div className="control-divider" />

          {/* STATUS FILTER */}
          <label className="universe-label">Supplier Status</label>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>

          <div className="control-divider" />

          {/* NETWORK LIMIT */}
          <label className="universe-label">Maximum Suppliers</label>

          <select
            value={maxSuppliers}
            onChange={(e) => setMaxSuppliers(e.target.value)}>
            <option value="60">60 suppliers</option>
            <option value="120">120 suppliers</option>
            <option value="180">180 suppliers</option>
            <option value="All">All suppliers</option>
          </select>

          <div className="control-divider" />

          {/* RESULTS */}
          <div className="supplier-result">
            <Building2 size={17} />

            <span>
              Showing <strong>{visibleSuppliers.length}</strong> of{" "}
              <strong>{filteredSuppliers.length}</strong> matching suppliers
            </span>
          </div>

          {/* RESET FILTERS */}
          <button
            className="reset-filters"
            onClick={resetFilters}
            type="button">
            Reset all filters
          </button>

          {/* REFRESH DATA */}
          <button
            className="reset-filters"
            onClick={fetchSuppliers}
            disabled={loading}
            type="button">
            <RefreshCw size={14} />
            Refresh Supplier Data
          </button>

          <div className="control-divider" />

          {/* ADMIN PERMISSION */}
          <div className="supplier-result">
            <UserRound size={17} />

            <span>
              Admin access: <strong>View Only</strong>
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default Suppliers;


