import React, { useCallback, useEffect, useMemo, useState } from "react";
import "./InventoryManagement.css";

// ============================================================
// PROCUREFLOW INVENTORY MANAGEMENT
// API CONFIGURATION
// ============================================================

const API_BASE_URL = import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com";

const API = {
  dashboard: "/api/inventory/dashboard",
  items: "/api/inventory/items",
  warehouses: "/api/inventory/warehouses",
  stock: "/api/inventory/stock",
  movements: "/api/inventory/movements",
  adjustment: "/api/inventory/stock/adjust",
};

const emptyItemForm = {
  item_code: "",
  item_name: "",
  category: "Stationery",
  description: "",
  unit: "Piece",
  unit_price: "",
  minimum_stock: "0",
  reorder_level: "0",
  opening_quantity: "0",
  warehouse_id: "",
};

const emptyMovementForm = {
  item_id: "",
  warehouse_id: "",
  quantity: "",
  date: new Date().toISOString().slice(0, 10),
  reason: "",
  remarks: "",
};

// ============================================================
// HELPERS
// ============================================================

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const number = (value) => Number(value || 0);

const getToken = () =>
  sessionStorage.getItem("procureflow_token") ||
  localStorage.getItem("procureflow_token") ||
  localStorage.getItem("token") ||
  "";

async function apiRequest(endpoint, options = {}) {
  const token = getToken();

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.success === false) {
    throw new Error(data.message || `Request failed (${response.status})`);
  }

  return data;
}

const getMovementCategory = (type) => {
  if (["IN", "ADJUSTMENT_IN", "RETURN_IN"].includes(type)) {
    return "Stock In";
  }

  if (["OUT", "ADJUSTMENT_OUT"].includes(type)) {
    return "Stock Out";
  }

  if (type === "TRANSFER_IN") return "Transfer In";
  if (type === "TRANSFER_OUT") return "Transfer Out";

  return "Other";
};

// ============================================================
// MAIN COMPONENT
// ============================================================

export default function InventoryManagement() {
  const [activeTab, setActiveTab] = useState("overview");

  // Data
  const [items, setItems] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [stock, setStock] = useState([]);
  const [movements, setMovements] = useState([]);
  const [dashboard, setDashboard] = useState({});

  // Loading
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Modal
  const [modal, setModal] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);

  // Forms
  const [itemForm, setItemForm] = useState(emptyItemForm);
  const [movementForm, setMovementForm] = useState(emptyMovementForm);

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [warehouseFilter, setWarehouseFilter] = useState("All");
  const [movementFilter, setMovementFilter] = useState("All");

  // Notification
  const [alert, setAlert] = useState(null);

  const notify = (message, type = "success") => {
    setAlert({ message, type });
  };

  useEffect(() => {
    if (!alert) return;

    const timer = setTimeout(() => setAlert(null), 3500);

    return () => clearTimeout(timer);
  }, [alert]);

  // ============================================================
  // LOAD DATA
  // ============================================================

  const loadInventory = useCallback(async () => {
    try {
      setLoading(true);

      const [dashboardData, itemData, warehouseData, stockData, movementData] =
        await Promise.all([
          apiRequest(API.dashboard),
          apiRequest(API.items),
          apiRequest(API.warehouses),
          apiRequest(API.stock),
          apiRequest(API.movements),
        ]);

      setDashboard(dashboardData.summary || {});
      setItems(itemData.items || []);

      setWarehouses(
        (warehouseData.warehouses || []).filter(
          (warehouse) => warehouse.warehouse_status === "Active",
        ),
      );

      setStock(stockData.stock || []);
      setMovements(movementData.movements || []);
    } catch (error) {
      console.error("Inventory Loading Error:", error);
      notify(error.message || "Unable to load inventory data.", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  // ============================================================
  // DERIVED DATA
  // ============================================================

  const categories = useMemo(
    () => [...new Set(items.map((item) => item.category).filter(Boolean))],
    [items],
  );

  const totalItems = Number(dashboard?.total_items ?? items.length);

  const totalUnits = Number(
    dashboard?.total_stock ??
      stock.reduce((sum, row) => sum + number(row.quantity), 0),
  );

  const lowStock = Number(dashboard?.low_stock_items ?? 0);

  const outOfStock = Number(dashboard?.out_of_stock_items ?? 0);

  const totalValue = Number(
    dashboard?.inventory_value ??
      items.reduce(
        (sum, item) => sum + number(item.unit_price) * number(item.total_stock),
        0,
      ),
  );

  // ============================================================
  // STOCK ROWS
  // ============================================================

  const stockRows = useMemo(() => {
    const rows = [];

    items.forEach((item) => {
      const itemStocks = stock.filter(
        (row) => Number(row.item_id) === Number(item.id),
      );

      if (!itemStocks.length) {
        rows.push({
          id: `item-${item.id}`,
          item_id: item.id,
          item_code: item.item_code,
          item_name: item.item_name,
          category: item.category,
          unit: item.unit,
          unit_price: number(item.unit_price),
          warehouse_name: "Not assigned",
          warehouse_id: "",
          quantity: 0,
          reserved_quantity: 0,
          available_quantity: 0,
          minimum_stock: number(item.minimum_stock),
          reorder_level: number(item.reorder_level),
        });
      } else {
        itemStocks.forEach((row) => {
          rows.push({
            ...row,
            item_id: item.id,
            item_code: item.item_code,
            item_name: item.item_name,
            category: item.category,
            unit: item.unit,
            unit_price: number(item.unit_price),
            minimum_stock: number(item.minimum_stock),
            reorder_level: number(item.reorder_level),
          });
        });
      }
    });

    return rows;
  }, [items, stock]);

  const getStatus = (item) => {
    const available = number(item.available_quantity);

    if (available <= 0) return "Out of Stock";
    if (available <= number(item.minimum_stock)) return "Low Stock";

    return "In Stock";
  };

  const filteredItems = useMemo(() => {
    return stockRows.filter((item) => {
      const searchText = [item.item_code, item.item_name, item.category]
        .join(" ")
        .toLowerCase();

      return (
        searchText.includes(search.toLowerCase()) &&
        (categoryFilter === "All" || item.category === categoryFilter) &&
        (warehouseFilter === "All" ||
          String(item.warehouse_id) === warehouseFilter)
      );
    });
  }, [stockRows, search, categoryFilter, warehouseFilter]);

  const filteredMovements = useMemo(() => {
    return movements.filter((movement) => {
      const searchText = [
        movement.movement_number,
        movement.item_name,
        movement.item_code,
        movement.reason,
      ]
        .join(" ")
        .toLowerCase();

      const category = getMovementCategory(movement.movement_type);

      return (
        (movementFilter === "All" || category === movementFilter) &&
        searchText.includes(search.toLowerCase())
      );
    });
  }, [movements, movementFilter, search]);

  // ============================================================
  // ANALYTICS
  // ============================================================

  const categoryAnalytics = useMemo(() => {
    const categoryMap = {};

    stockRows.forEach((row) => {
      const category = row.category || "Uncategorized";

      categoryMap[category] =
        (categoryMap[category] || 0) + number(row.quantity);
    });

    return Object.entries(categoryMap)
      .map(([name, quantity]) => ({ name, quantity }))
      .sort((a, b) => b.quantity - a.quantity);
  }, [stockRows]);

  const stockHealth = useMemo(() => {
    let healthy = 0;
    let low = 0;
    let empty = 0;

    items.forEach((item) => {
      const itemRows = stockRows.filter(
        (row) => Number(row.item_id) === Number(item.id),
      );

      const available = itemRows.reduce(
        (sum, row) => sum + number(row.available_quantity),
        0,
      );

      if (available <= 0) {
        empty++;
      } else if (available <= number(item.minimum_stock)) {
        low++;
      } else {
        healthy++;
      }
    });

    return { healthy, low, empty };
  }, [items, stockRows]);

  const categoryValues = useMemo(() => {
    const map = {};

    stockRows.forEach((row) => {
      const category = row.category || "Uncategorized";

      map[category] =
        (map[category] || 0) + number(row.quantity) * number(row.unit_price);
    });

    return Object.entries(map)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [stockRows]);

  const topItems = useMemo(() => {
    const map = {};

    stockRows.forEach((row) => {
      const key = row.item_id;

      if (!map[key]) {
        map[key] = {
          item_id: key,
          item_name: row.item_name,
          item_code: row.item_code,
          category: row.category,
          quantity: 0,
          value: 0,
          unit: row.unit,
        };
      }

      map[key].quantity += number(row.quantity);
      map[key].value += number(row.quantity) * number(row.unit_price);
    });

    return Object.values(map)
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [stockRows]);

  const warehouseAnalytics = useMemo(() => {
    return warehouses.map((warehouse) => {
      const warehouseRows = stockRows.filter(
        (row) => Number(row.warehouse_id) === Number(warehouse.id),
      );

      const quantity = warehouseRows.reduce(
        (sum, row) => sum + number(row.quantity),
        0,
      );

      const value = warehouseRows.reduce(
        (sum, row) => sum + number(row.quantity) * number(row.unit_price),
        0,
      );

      return {
        id: warehouse.id,
        name: warehouse.warehouse_name,
        quantity,
        value,
        itemCount: warehouseRows.length,
      };
    });
  }, [warehouses, stockRows]);

  const movementAnalytics = useMemo(() => {
    const inward = movements
      .filter((row) =>
        ["IN", "ADJUSTMENT_IN", "RETURN_IN"].includes(row.movement_type),
      )
      .reduce((sum, row) => sum + number(row.quantity), 0);

    const outward = movements
      .filter((row) => ["OUT", "ADJUSTMENT_OUT"].includes(row.movement_type))
      .reduce((sum, row) => sum + number(row.quantity), 0);

    return { inward, outward };
  }, [movements]);

  const recentMovements = useMemo(
    () =>
      [...movements]
        .sort(
          (a, b) =>
            new Date(b.transaction_date || b.created_at) -
            new Date(a.transaction_date || a.created_at),
        )
        .slice(0, 5),
    [movements],
  );

  const criticalItems = useMemo(
    () =>
      stockRows
        .filter((row) => ["Low Stock", "Out of Stock"].includes(getStatus(row)))
        .sort(
          (a, b) => number(a.available_quantity) - number(b.available_quantity),
        )
        .slice(0, 8),
    [stockRows],
  );

  // ============================================================
  // MODAL HANDLERS
  // ============================================================

  const closeModal = () => {
    setModal(null);
    setEditingItem(null);
    setSelectedItem(null);
    setItemForm(emptyItemForm);
    setMovementForm(emptyMovementForm);
  };

  const openAddItem = () => {
    setEditingItem(null);

    setItemForm({
      ...emptyItemForm,
      warehouse_id: warehouses[0] ? String(warehouses[0].id) : "",
    });

    setModal("item");
  };

  const openEditItem = (item) => {
    setEditingItem(item);

    setItemForm({
      item_code: item.item_code || "",
      item_name: item.item_name || "",
      category: item.category || "Stationery",
      description: item.description || "",
      unit: item.unit || "Piece",
      unit_price: String(item.unit_price ?? 0),
      minimum_stock: String(item.minimum_stock ?? 0),
      reorder_level: String(item.reorder_level ?? 0),
      opening_quantity: "0",
      warehouse_id: "",
    });

    setModal("item");
  };

  // ============================================================
  // SAVE ITEM
  // ============================================================

  const saveItem = async (event) => {
    event.preventDefault();

    if (saving) return;

    const price = Number(itemForm.unit_price);
    const minimum = Number(itemForm.minimum_stock);
    const reorder = Number(itemForm.reorder_level);
    const opening = Number(itemForm.opening_quantity || 0);

    if (
      !itemForm.item_code.trim() ||
      !itemForm.item_name.trim() ||
      !itemForm.unit
    ) {
      notify("Please enter all required item details.", "error");
      return;
    }

    if (
      !Number.isFinite(price) ||
      price < 0 ||
      !Number.isInteger(minimum) ||
      minimum < 0 ||
      !Number.isInteger(reorder) ||
      reorder < 0 ||
      !Number.isInteger(opening) ||
      opening < 0
    ) {
      notify("Enter valid price and stock quantities.", "error");
      return;
    }

    if (!editingItem && opening > 0 && !itemForm.warehouse_id) {
      notify("Select a warehouse for opening stock.", "error");
      return;
    }

    const payload = {
      item_code: itemForm.item_code.trim().toUpperCase(),
      item_name: itemForm.item_name.trim(),
      category: itemForm.category || null,
      description: itemForm.description || null,
      unit: itemForm.unit,
      unit_price: price,
      minimum_stock: minimum,
      reorder_level: reorder,
      ...(editingItem ? { item_status: editingItem.item_status } : {}),
    };

    try {
      setSaving(true);

      if (editingItem) {
        await apiRequest(`${API.items}/${editingItem.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });

        notify("Inventory item updated successfully.");
      } else {
        const result = await apiRequest(API.items, {
          method: "POST",
          body: JSON.stringify(payload),
        });

        if (opening > 0) {
          const newItemId = result.itemId || result.item?.id || result.id;

          if (!newItemId) {
            throw new Error(
              "Item created, but the API did not return an item ID for opening stock.",
            );
          }

          await apiRequest(API.adjustment, {
            method: "POST",
            body: JSON.stringify({
              item_id: newItemId,
              warehouse_id: Number(itemForm.warehouse_id),
              adjustment_type: "IN",
              quantity: opening,
              reason: "Opening stock",
              remarks: "Initial inventory entry",
            }),
          });
        }

        notify("Inventory item created successfully.");
      }

      closeModal();
      await loadInventory();
    } catch (error) {
      console.error("Save Item Error:", error);
      notify(error.message || "Unable to save item.", "error");
    } finally {
      setSaving(false);
    }
  };

  // ============================================================
  // DELETE ITEM
  // ============================================================

  const deleteItem = async () => {
    if (!selectedItem || saving) return;

    try {
      setSaving(true);

      await apiRequest(`${API.items}/${selectedItem.id}`, {
        method: "DELETE",
      });

      notify("Inventory item deleted successfully.");
      closeModal();
      await loadInventory();
    } catch (error) {
      console.error("Delete Item Error:", error);
      notify(error.message || "Unable to delete item.", "error");
    } finally {
      setSaving(false);
    }
  };

  // ============================================================
  // STOCK IN / STOCK OUT
  // ============================================================

  const openMovement = (type) => {
    setMovementForm({
      ...emptyMovementForm,
      warehouse_id: warehouses[0] ? String(warehouses[0].id) : "",
    });

    setModal(type);
  };

  const submitMovement = async (event) => {
    event.preventDefault();

    if (saving) return;

    const quantity = Number(movementForm.quantity);
    const itemId = Number(movementForm.item_id);
    const warehouseId = Number(movementForm.warehouse_id);

    if (
      !itemId ||
      !warehouseId ||
      !Number.isInteger(quantity) ||
      quantity <= 0
    ) {
      notify("Select an item, warehouse and enter a valid quantity.", "error");
      return;
    }

    const item = items.find((row) => Number(row.id) === itemId);

    if (!item) {
      notify("Selected inventory item not found.", "error");
      return;
    }

    // Prevent stock-out from exceeding available quantity.
    if (modal === "out") {
      const currentStock = stock
        .filter(
          (row) =>
            Number(row.item_id) === itemId &&
            Number(row.warehouse_id) === warehouseId,
        )
        .reduce(
          (sum, row) => sum + number(row.available_quantity ?? row.quantity),
          0,
        );

      if (quantity > currentStock) {
        notify(
          `Insufficient stock. Available quantity: ${currentStock}`,
          "error",
        );
        return;
      }
    }

    try {
      setSaving(true);

      await apiRequest(API.adjustment, {
        method: "POST",
        body: JSON.stringify({
          item_id: itemId,
          warehouse_id: warehouseId,
          adjustment_type: modal === "in" ? "IN" : "OUT",
          quantity,
          reason:
            movementForm.reason.trim() ||
            (modal === "in" ? "Manual stock receipt" : "Stock issue"),
          remarks: movementForm.remarks || null,
        }),
      });

      notify(
        modal === "in"
          ? "Stock received successfully."
          : "Stock issued successfully.",
      );

      closeModal();
      await loadInventory();
    } catch (error) {
      console.error("Stock Movement Error:", error);
      notify(error.message || "Unable to process stock movement.", "error");
    } finally {
      setSaving(false);
    }
  };

  // ============================================================
  // NAVIGATION
  // ============================================================

  const navItems = [
    {
      id: "overview",
      label: "Stock Overview",
      icon: "bi-grid-1x2",
    },
    {
      id: "analytics",
      label: "Analytics",
      icon: "bi-graph-up-arrow",
    },
    {
      id: "in",
      label: "Stock In",
      icon: "bi-box-arrow-in-down",
    },
    {
      id: "out",
      label: "Stock Out",
      icon: "bi-box-arrow-up",
    },
    {
      id: "ledger",
      label: "Stock Ledger",
      icon: "bi-journal-text",
    },
  ];

  const movementTitle = modal === "in" ? "Stock In" : "Stock Out";

  // ============================================================
  // LOADING SCREEN
  // ============================================================

  if (loading) {
    return (
      <div className="inventory-page">
        <div className="inv-loading">
          <i className="bi bi-arrow-repeat" />
          <p>Loading inventory data...</p>
        </div>
      </div>
    );
  }

  // ============================================================
  // COMPONENT HELPERS
  // ============================================================

  const StatusBadge = ({ item }) => (
    <span
      className={`inv-status ${getStatus(item)
        .toLowerCase()
        .replaceAll(" ", "-")}`}>
      {getStatus(item)}
    </span>
  );

  const SectionHeading = ({ title, subtitle, right }) => (
    <div className="inv-table-heading">
      <div>
        <h3>{title}</h3>
        <p>{subtitle}</p>
      </div>
      {right && <span>{right}</span>}
    </div>
  );

  // ============================================================
  // UI
  // ============================================================

  return (
    <div className="inventory-page">
      {/* HEADER */}
      <header className="inventory-heading">
        <div>
          <div className="inventory-breadcrumb">ProcureFlow / Inventory</div>

          <h1>Inventory Management</h1>

          <p>
            Monitor stock levels, warehouse availability and inventory
            movements.
          </p>
        </div>

        <div className="inventory-heading-actions">
          <button
            className="inv-btn inv-btn-light"
            onClick={() => setActiveTab("ledger")}>
            <i className="bi bi-clock-history" />
            View Ledger
          </button>

          <button className="inv-btn inv-btn-primary" onClick={openAddItem}>
            <i className="bi bi-plus-lg" />
            Add Item
          </button>

          <button className="inv-btn inv-btn-light" onClick={loadInventory}>
            <i className="bi bi-arrow-clockwise" />
            Refresh
          </button>
        </div>
      </header>

      {/* NAVIGATION */}
      <div className="inventory-tabs">
        {navItems.map((tab) => (
          <button
            key={tab.id}
            className={
              activeTab === tab.id ? "inventory-tab active" : "inventory-tab"
            }
            onClick={() => {
              setActiveTab(tab.id);
              setSearch("");
            }}>
            <i className={`bi ${tab.icon}`} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* KPI CARDS */}
      <div className="inventory-stats">
        <div className="inv-stat-card">
          <div className="inv-stat-icon blue">
            <i className="bi bi-box-seam" />
          </div>
          <div>
            <span>Total Items</span>
            <strong>{totalItems}</strong>
            <small>Registered materials</small>
          </div>
        </div>

        <div className="inv-stat-card">
          <div className="inv-stat-icon purple">
            <i className="bi bi-stack" />
          </div>
          <div>
            <span>Total Stock Units</span>
            <strong>{totalUnits.toLocaleString("en-IN")}</strong>
            <small>Across warehouses</small>
          </div>
        </div>

        <div className="inv-stat-card">
          <div className="inv-stat-icon orange">
            <i className="bi bi-exclamation-triangle" />
          </div>
          <div>
            <span>Low Stock</span>
            <strong>{lowStock}</strong>
            <small>Below stock threshold</small>
          </div>
        </div>

        <div className="inv-stat-card">
          <div className="inv-stat-icon red">
            <i className="bi bi-box" />
          </div>
          <div>
            <span>Out of Stock</span>
            <strong>{outOfStock}</strong>
            <small>Unavailable items</small>
          </div>
        </div>

        <div className="inv-stat-card">
          <div className="inv-stat-icon green">
            <i className="bi bi-currency-rupee" />
          </div>
          <div>
            <span>Stock Value</span>
            <strong className="inv-value">{money(totalValue)}</strong>
            <small>Estimated inventory value</small>
          </div>
        </div>
      </div>

      {/* ALERT BANNER */}
      {(lowStock > 0 || outOfStock > 0) && (
        <div className="inventory-alert-banner">
          <i className="bi bi-bell-fill" />

          <div>
            <strong>Inventory attention required</strong>
            <span>
              {lowStock} low-stock item(s) and {outOfStock} out-of-stock item(s)
              need attention.
            </span>
          </div>

          <button
            onClick={() => {
              setActiveTab("overview");
              setCategoryFilter("All");
            }}>
            Review Stock
          </button>
        </div>
      )}

      {/* CONTENT */}
      <div className="inventory-content">
        {/* ================================================= */}
        {/* STOCK OVERVIEW */}
        {/* ================================================= */}

        {activeTab === "overview" && (
          <>
            <div className="inventory-toolbar">
              <div className="inventory-search">
                <i className="bi bi-search" />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search item code or name..."
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}>
                <option value="All">All Categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>

              <select
                value={warehouseFilter}
                onChange={(event) => setWarehouseFilter(event.target.value)}>
                <option value="All">All Warehouses</option>
                {warehouses.map((warehouse) => (
                  <option key={warehouse.id} value={String(warehouse.id)}>
                    {warehouse.warehouse_name}
                  </option>
                ))}
              </select>

              <button className="inv-btn inv-btn-primary" onClick={openAddItem}>
                <i className="bi bi-plus-lg" />
                Add Item
              </button>
            </div>

            <div className="inventory-table-wrap">
              <SectionHeading
                title="Current Stock"
                subtitle="Warehouse-wise inventory quantities from your database."
                right={`${filteredItems.length} records found`}
              />

              <table className="inventory-table">
                <thead>
                  <tr>
                    <th>ITEM DETAILS</th>
                    <th>CATEGORY</th>
                    <th>WAREHOUSE</th>
                    <th>QUANTITY</th>
                    <th>AVAILABLE</th>
                    <th>MINIMUM STOCK</th>
                    <th>STOCK VALUE</th>
                    <th>STATUS</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredItems.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="inv-item-name">
                          <strong>{item.item_name}</strong>
                          <span>{item.item_code}</span>
                        </div>
                      </td>

                      <td>
                        {item.category || "—"}
                        <small className="inv-subtext">{item.unit}</small>
                      </td>

                      <td>{item.warehouse_name}</td>
                      <td>
                        <strong>{item.quantity}</strong>
                      </td>
                      <td>{item.available_quantity}</td>
                      <td>{item.minimum_stock}</td>

                      <td>
                        {money(number(item.quantity) * number(item.unit_price))}
                      </td>

                      <td>
                        <StatusBadge item={item} />
                      </td>

                      <td>
                        <div className="inv-actions">
                          <button
                            title="Edit"
                            onClick={() => {
                              const original = items.find(
                                (x) => Number(x.id) === Number(item.item_id),
                              );

                              if (original) openEditItem(original);
                            }}>
                            <i className="bi bi-pencil-square" />
                          </button>

                          <button
                            title="Delete"
                            className="delete"
                            onClick={() => {
                              const original = items.find(
                                (x) => Number(x.id) === Number(item.item_id),
                              );

                              setSelectedItem(original);
                              setModal("delete");
                            }}>
                            <i className="bi bi-trash3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredItems.length === 0 && (
                    <tr>
                      <td colSpan="9" className="inv-empty">
                        No inventory items found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* STOCK ALERTS */}
            <div className="inv-analytics-card inv-alerts-card">
              <SectionHeading
                title="Stock Alerts"
                subtitle="Items requiring replenishment or inventory attention."
                right={`${criticalItems.length} alerts`}
              />

              {criticalItems.length === 0 ? (
                <div className="inv-success-message">
                  <i className="bi bi-check-circle-fill" />
                  All tracked items are currently above their minimum stock
                  level.
                </div>
              ) : (
                <div className="inv-alert-list">
                  {criticalItems.map((item) => (
                    <div className="inv-alert-row" key={item.id}>
                      <div className="inv-alert-item">
                        <span className="inv-alert-dot" />
                        <div>
                          <strong>{item.item_name}</strong>
                          <small>{item.item_code}</small>
                        </div>
                      </div>

                      <div className="inv-alert-quantity">
                        <strong>{item.available_quantity}</strong>
                        <small>Available</small>
                      </div>

                      <StatusBadge item={item} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* ================================================= */}
        {/* ANALYTICS */}
        {/* ================================================= */}

        {activeTab === "analytics" && (
          <div className="inv-analytics-page">
            {/* INVENTORY FLOW */}
            <div className="inv-analytics-card inv-flow-card">
              <SectionHeading
                title="Inventory Operations Flow"
                subtitle="How materials move through the inventory process."
              />

              <div className="inv-flow">
                <div className="inv-flow-step purchase">
                  <div className="inv-flow-icon">
                    <i className="bi bi-cart-check" />
                  </div>
                  <strong>Purchase / GRN</strong>
                  <small>Goods received</small>
                </div>

                <i className="bi bi-arrow-right inv-flow-arrow" />

                <div className="inv-flow-step stock-in">
                  <div className="inv-flow-icon">
                    <i className="bi bi-box-arrow-in-down" />
                  </div>
                  <strong>Stock In</strong>
                  <small>Receipt entry</small>
                </div>

                <i className="bi bi-arrow-right inv-flow-arrow" />

                <div className="inv-flow-step storage">
                  <div className="inv-flow-icon">
                    <i className="bi bi-building" />
                  </div>
                  <strong>Warehouse</strong>
                  <small>Storage & tracking</small>
                </div>

                <i className="bi bi-arrow-right inv-flow-arrow" />

                <div className="inv-flow-step control">
                  <div className="inv-flow-icon">
                    <i className="bi bi-clipboard-data" />
                  </div>
                  <strong>Inventory Control</strong>
                  <small>Availability check</small>
                </div>

                <i className="bi bi-arrow-right inv-flow-arrow" />

                <div className="inv-flow-step stock-out">
                  <div className="inv-flow-icon">
                    <i className="bi bi-box-arrow-up" />
                  </div>
                  <strong>Stock Out</strong>
                  <small>Issue / dispatch</small>
                </div>
              </div>

              <div className="inv-flow-note">
                <i className="bi bi-info-circle" />
                Stock movement transactions are recorded in the inventory ledger
                for traceability.
              </div>
            </div>

            {/* CATEGORY ANALYTICS */}
            <div className="inv-analytics-grid">
              <div className="inv-analytics-card">
                <SectionHeading
                  title="Stock by Category"
                  subtitle="Quantity distribution across product categories."
                />

                {categoryAnalytics.length === 0 ? (
                  <div className="inv-chart-empty">
                    No category data available.
                  </div>
                ) : (
                  <div className="inv-bar-chart">
                    {categoryAnalytics.map((category, index) => {
                      const max = Math.max(
                        ...categoryAnalytics.map((c) => c.quantity),
                        1,
                      );

                      const width = (category.quantity / max) * 100;

                      return (
                        <div className="inv-bar-row" key={category.name}>
                          <div className="inv-bar-label">
                            <span>{category.name}</span>
                            <strong>{category.quantity}</strong>
                          </div>

                          <div className="inv-bar-track">
                            <div
                              className={`inv-bar-fill color-${index % 5}`}
                              style={{ width: `${width}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* STOCK HEALTH */}
              <div className="inv-analytics-card">
                <SectionHeading
                  title="Stock Health"
                  subtitle="Current product availability status."
                />

                <div className="inv-health-summary">
                  <div className="inv-health-total">
                    <strong>{items.length}</strong>
                    <span>Total Products</span>
                  </div>

                  <div className="inv-health-bar">
                    <div
                      className="healthy"
                      style={{
                        width: `${
                          items.length
                            ? (stockHealth.healthy / items.length) * 100
                            : 0
                        }%`,
                      }}
                    />

                    <div
                      className="low"
                      style={{
                        width: `${
                          items.length
                            ? (stockHealth.low / items.length) * 100
                            : 0
                        }%`,
                      }}
                    />

                    <div
                      className="empty"
                      style={{
                        width: `${
                          items.length
                            ? (stockHealth.empty / items.length) * 100
                            : 0
                        }%`,
                      }}
                    />
                  </div>

                  <div className="inv-health-legend">
                    <div>
                      <span className="dot healthy" />
                      <span>In Stock</span>
                      <strong>{stockHealth.healthy}</strong>
                    </div>

                    <div>
                      <span className="dot low" />
                      <span>Low Stock</span>
                      <strong>{stockHealth.low}</strong>
                    </div>

                    <div>
                      <span className="dot empty" />
                      <span>Out of Stock</span>
                      <strong>{stockHealth.empty}</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* INVENTORY VALUE BY CATEGORY */}
              <div className="inv-analytics-card">
                <SectionHeading
                  title="Inventory Value by Category"
                  subtitle="Estimated value based on stock quantity × unit price."
                />

                {categoryValues.length === 0 ? (
                  <div className="inv-chart-empty">
                    No inventory value data available.
                  </div>
                ) : (
                  <div className="inv-bar-chart">
                    {categoryValues.map((category, index) => {
                      const max = Math.max(
                        ...categoryValues.map((c) => c.value),
                        1,
                      );

                      return (
                        <div className="inv-bar-row" key={category.name}>
                          <div className="inv-bar-label">
                            <span>{category.name}</span>
                            <strong>{money(category.value)}</strong>
                          </div>

                          <div className="inv-bar-track">
                            <div
                              className={`inv-bar-fill color-${index % 5}`}
                              style={{
                                width: `${(category.value / max) * 100}%`,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* TOP PRODUCTS */}
              <div className="inv-analytics-card">
                <SectionHeading
                  title="Top 5 Inventory Items"
                  subtitle="Products ranked by estimated stock value."
                />

                {topItems.length === 0 ? (
                  <div className="inv-chart-empty">
                    No product data available.
                  </div>
                ) : (
                  <div className="inv-ranking-list">
                    {topItems.map((item, index) => {
                      const max = Math.max(...topItems.map((i) => i.value), 1);

                      return (
                        <div className="inv-ranking-row" key={item.item_id}>
                          <div className="inv-ranking-number">
                            {String(index + 1).padStart(2, "0")}
                          </div>

                          <div className="inv-ranking-info">
                            <div className="inv-ranking-heading">
                              <strong>{item.item_name}</strong>
                              <span>{item.item_code}</span>
                            </div>

                            <div className="inv-bar-track">
                              <div
                                className="inv-bar-fill color-0"
                                style={{
                                  width: `${(item.value / max) * 100}%`,
                                }}
                              />
                            </div>

                            <small>
                              {item.quantity} {item.unit}
                            </small>
                          </div>

                          <strong className="inv-ranking-value">
                            {money(item.value)}
                          </strong>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* WAREHOUSE SUMMARY */}
            <div className="inv-analytics-card">
              <SectionHeading
                title="Warehouse Summary"
                subtitle="Stock distribution and estimated value across active warehouses."
              />

              <div className="inv-warehouse-grid">
                {warehouseAnalytics.map((warehouse) => (
                  <div className="inv-warehouse-card" key={warehouse.id}>
                    <div className="inv-warehouse-top">
                      <div className="inv-warehouse-icon">
                        <i className="bi bi-building" />
                      </div>

                      <span className="inv-warehouse-status">Active</span>
                    </div>

                    <h4>{warehouse.name}</h4>

                    <div className="inv-warehouse-metrics">
                      <div>
                        <span>Stock Units</span>
                        <strong>
                          {warehouse.quantity.toLocaleString("en-IN")}
                        </strong>
                      </div>

                      <div>
                        <span>Stock Value</span>
                        <strong>{money(warehouse.value)}</strong>
                      </div>
                    </div>

                    <div className="inv-warehouse-footer">
                      <i className="bi bi-box-seam" />
                      {warehouse.itemCount} stock records
                    </div>
                  </div>
                ))}

                {warehouseAnalytics.length === 0 && (
                  <div className="inv-chart-empty">
                    No active warehouse data available.
                  </div>
                )}
              </div>
            </div>

            {/* STOCK MOVEMENT ANALYTICS */}
            <div className="inv-analytics-card">
              <SectionHeading
                title="Stock Movement Analytics"
                subtitle="Total recorded inward and outward stock movement quantities."
              />

              <div className="inv-movement-analytics">
                <div className="inv-movement-box incoming">
                  <div className="inv-movement-box-icon">
                    <i className="bi bi-arrow-down-left-circle" />
                  </div>

                  <span>Total Stock In</span>
                  <strong>
                    {movementAnalytics.inward.toLocaleString("en-IN")}
                  </strong>
                  <small>Units received</small>
                </div>

                <div className="inv-movement-box outgoing">
                  <div className="inv-movement-box-icon">
                    <i className="bi bi-arrow-up-right-circle" />
                  </div>

                  <span>Total Stock Out</span>
                  <strong>
                    {movementAnalytics.outward.toLocaleString("en-IN")}
                  </strong>
                  <small>Units issued</small>
                </div>

                <div className="inv-movement-box balance">
                  <div className="inv-movement-box-icon">
                    <i className="bi bi-arrow-left-right" />
                  </div>

                  <span>Net Movement</span>
                  <strong>
                    {(
                      movementAnalytics.inward - movementAnalytics.outward
                    ).toLocaleString("en-IN")}
                  </strong>
                  <small>Inward minus outward</small>
                </div>
              </div>

              <div className="inv-movement-comparison">
                <div className="inv-movement-comparison-label">
                  <span>Stock In</span>
                  <strong>{movementAnalytics.inward}</strong>
                </div>

                <div className="inv-comparison-track">
                  <div
                    className="inv-comparison-in"
                    style={{
                      width: `${
                        movementAnalytics.inward + movementAnalytics.outward
                          ? (movementAnalytics.inward /
                              (movementAnalytics.inward +
                                movementAnalytics.outward)) *
                            100
                          : 0
                      }%`,
                    }}
                  />
                </div>

                <div className="inv-movement-comparison-label">
                  <span>Stock Out</span>
                  <strong>{movementAnalytics.outward}</strong>
                </div>
              </div>
            </div>

            {/* RECENT ACTIVITY */}
            <div className="inv-analytics-card">
              <SectionHeading
                title="Recent Inventory Activity"
                subtitle="Latest transactions recorded in the inventory ledger."
              />

              <div className="inv-activity-list">
                {recentMovements.map((movement) => {
                  const inward =
                    getMovementCategory(movement.movement_type) === "Stock In";

                  return (
                    <div className="inv-activity-row" key={movement.id}>
                      <div
                        className={`inv-activity-icon ${
                          inward ? "in" : "out"
                        }`}>
                        <i
                          className={`bi ${
                            inward ? "bi-arrow-down-left" : "bi-arrow-up-right"
                          }`}
                        />
                      </div>

                      <div className="inv-activity-info">
                        <strong>{movement.item_name}</strong>
                        <small>
                          {movement.movement_number} · {movement.warehouse_name}
                        </small>
                      </div>

                      <div className="inv-activity-quantity">
                        <strong className={inward ? "inv-in" : "inv-out"}>
                          {inward ? "+" : "-"}
                          {movement.quantity}
                        </strong>

                        <small>
                          {movement.transaction_date
                            ? new Date(
                                movement.transaction_date,
                              ).toLocaleDateString("en-IN")
                            : "—"}
                        </small>
                      </div>
                    </div>
                  );
                })}

                {recentMovements.length === 0 && (
                  <div className="inv-chart-empty">
                    No inventory movements have been recorded yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================================================= */}
        {/* STOCK IN / STOCK OUT HISTORY */}
        {/* ================================================= */}

        {["in", "out"].includes(activeTab) && (
          <>
            <div className="inventory-toolbar">
              <div className="inventory-search">
                <i className="bi bi-search" />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search item or transaction..."
                />
              </div>

              <button
                className="inv-btn inv-btn-primary"
                onClick={() => openMovement(activeTab)}>
                <i className="bi bi-plus-lg" />
                New {activeTab === "in" ? "Stock In" : "Stock Out"}
              </button>
            </div>

            <div className="inventory-table-wrap">
              <SectionHeading
                title={
                  activeTab === "in"
                    ? "Stock In Transactions"
                    : "Stock Out Transactions"
                }
                subtitle="Recorded stock movements from your database."
              />

              <table className="inventory-table">
                <thead>
                  <tr>
                    <th>REFERENCE</th>
                    <th>DATE</th>
                    <th>ITEM</th>
                    <th>WAREHOUSE</th>
                    <th>TYPE</th>
                    <th>QUANTITY</th>
                    <th>REASON</th>
                  </tr>
                </thead>

                <tbody>
                  {movements
                    .filter((row) =>
                      activeTab === "in"
                        ? ["IN", "ADJUSTMENT_IN", "RETURN_IN"].includes(
                            row.movement_type,
                          )
                        : ["OUT", "ADJUSTMENT_OUT"].includes(row.movement_type),
                    )
                    .filter((row) =>
                      [
                        row.item_name,
                        row.item_code,
                        row.movement_number,
                        row.reason,
                      ]
                        .join(" ")
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                    )
                    .map((row) => (
                      <tr key={row.id}>
                        <td>
                          <strong>{row.movement_number}</strong>
                        </td>

                        <td>
                          {row.transaction_date
                            ? new Date(row.transaction_date).toLocaleDateString(
                                "en-IN",
                              )
                            : "—"}
                        </td>

                        <td>
                          <div className="inv-item-name">
                            <strong>{row.item_name}</strong>
                            <span>{row.item_code}</span>
                          </div>
                        </td>

                        <td>{row.warehouse_name}</td>
                        <td>{row.movement_type}</td>
                        <td>
                          <strong>{row.quantity}</strong>
                        </td>
                        <td>{row.reason || "—"}</td>
                      </tr>
                    ))}

                  {movements.filter((row) =>
                    activeTab === "in"
                      ? ["IN", "ADJUSTMENT_IN", "RETURN_IN"].includes(
                          row.movement_type,
                        )
                      : ["OUT", "ADJUSTMENT_OUT"].includes(row.movement_type),
                  ).length === 0 && (
                    <tr>
                      <td colSpan="7" className="inv-empty">
                        No stock movements found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* ================================================= */}
        {/* STOCK LEDGER */}
        {/* ================================================= */}

        {activeTab === "ledger" && (
          <>
            <div className="inventory-toolbar">
              <div className="inventory-search">
                <i className="bi bi-search" />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search transaction or item..."
                />
              </div>

              <select
                value={movementFilter}
                onChange={(event) => setMovementFilter(event.target.value)}>
                <option value="All">All Transactions</option>
                <option value="Stock In">Stock In</option>
                <option value="Stock Out">Stock Out</option>
                <option value="Transfer In">Transfer In</option>
                <option value="Transfer Out">Transfer Out</option>
              </select>
            </div>

            <div className="inventory-table-wrap">
              <SectionHeading
                title="Stock Movement Ledger"
                subtitle="Complete history of inventory transactions."
                right={`${filteredMovements.length} transactions`}
              />

              <table className="inventory-table">
                <thead>
                  <tr>
                    <th>DATE</th>
                    <th>REFERENCE</th>
                    <th>ITEM DETAILS</th>
                    <th>WAREHOUSE</th>
                    <th>TRANSACTION</th>
                    <th>INWARD</th>
                    <th>OUTWARD</th>
                    <th>REASON</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredMovements.map((row) => {
                    const inward = [
                      "IN",
                      "ADJUSTMENT_IN",
                      "TRANSFER_IN",
                      "RETURN_IN",
                    ].includes(row.movement_type);

                    return (
                      <tr key={row.id}>
                        <td>
                          {row.transaction_date
                            ? new Date(row.transaction_date).toLocaleDateString(
                                "en-IN",
                              )
                            : "—"}
                        </td>

                        <td>
                          <strong>{row.movement_number}</strong>
                        </td>

                        <td>
                          <div className="inv-item-name">
                            <strong>{row.item_name}</strong>
                            <span>{row.item_code}</span>
                          </div>
                        </td>

                        <td>{row.warehouse_name}</td>

                        <td>
                          <span
                            className={`inv-status ${
                              inward ? "stock-in" : "stock-out"
                            }`}>
                            {row.movement_type}
                          </span>
                        </td>

                        <td className="inv-in">
                          {inward ? row.quantity : "—"}
                        </td>

                        <td className="inv-out">
                          {!inward ? row.quantity : "—"}
                        </td>

                        <td>{row.reason || "—"}</td>
                      </tr>
                    );
                  })}

                  {filteredMovements.length === 0 && (
                    <tr>
                      <td colSpan="8" className="inv-empty">
                        No transactions found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* ================================================= */}
      {/* ADD / EDIT ITEM MODAL */}
      {/* ================================================= */}

      {modal === "item" && (
        <div
          className="inv-modal-overlay"
          onMouseDown={(event) =>
            event.target === event.currentTarget && closeModal()
          }>
          <div className="inv-modal">
            <div className="inv-modal-header">
              <div>
                <span className="inv-modal-icon">
                  <i className="bi bi-box-seam" />
                </span>

                <div>
                  <h2>
                    {editingItem ? "Edit Inventory Item" : "Add Inventory Item"}
                  </h2>

                  <p>Enter inventory item information.</p>
                </div>
              </div>

              <button className="inv-modal-close" onClick={closeModal}>
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <form onSubmit={saveItem}>
              <div className="inv-form-grid">
                <label>
                  Item Code <b>*</b>
                  <input
                    required
                    value={itemForm.item_code}
                    onChange={(event) =>
                      setItemForm({
                        ...itemForm,
                        item_code: event.target.value,
                      })
                    }
                    placeholder="Enter item code"
                  />
                </label>

                <label>
                  Item Name <b>*</b>
                  <input
                    required
                    value={itemForm.item_name}
                    onChange={(event) =>
                      setItemForm({
                        ...itemForm,
                        item_name: event.target.value,
                      })
                    }
                    placeholder="Enter item name"
                  />
                </label>

                <label>
                  Category
                  <input
                    value={itemForm.category}
                    onChange={(event) =>
                      setItemForm({
                        ...itemForm,
                        category: event.target.value,
                      })
                    }
                    placeholder="Enter category"
                  />
                </label>

                <label>
                  Unit of Measure <b>*</b>
                  <select
                    required
                    value={itemForm.unit}
                    onChange={(event) =>
                      setItemForm({
                        ...itemForm,
                        unit: event.target.value,
                      })
                    }>
                    {["Piece", "Nos", "Box", "Pack", "Kg", "Litre", "Ream"].map(
                      (unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ),
                    )}
                  </select>
                </label>

                <label>
                  Unit Price (₹) <b>*</b>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={itemForm.unit_price}
                    onChange={(event) =>
                      setItemForm({
                        ...itemForm,
                        unit_price: event.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Minimum Stock <b>*</b>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={itemForm.minimum_stock}
                    onChange={(event) =>
                      setItemForm({
                        ...itemForm,
                        minimum_stock: event.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Reorder Level <b>*</b>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={itemForm.reorder_level}
                    onChange={(event) =>
                      setItemForm({
                        ...itemForm,
                        reorder_level: event.target.value,
                      })
                    }
                  />
                </label>

                {!editingItem && (
                  <>
                    <label>
                      Opening Quantity
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={itemForm.opening_quantity}
                        onChange={(event) =>
                          setItemForm({
                            ...itemForm,
                            opening_quantity: event.target.value,
                          })
                        }
                      />
                    </label>

                    <label>
                      Opening Warehouse
                      <select
                        value={itemForm.warehouse_id}
                        onChange={(event) =>
                          setItemForm({
                            ...itemForm,
                            warehouse_id: event.target.value,
                          })
                        }>
                        <option value="">Select Warehouse</option>

                        {warehouses.map((warehouse) => (
                          <option key={warehouse.id} value={warehouse.id}>
                            {warehouse.warehouse_name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}

                <label className="full">
                  Description
                  <textarea
                    rows="3"
                    value={itemForm.description}
                    onChange={(event) =>
                      setItemForm({
                        ...itemForm,
                        description: event.target.value,
                      })
                    }
                    placeholder="Enter item description"
                  />
                </label>
              </div>

              <div className="inv-modal-footer">
                <button
                  type="button"
                  className="inv-btn inv-btn-light"
                  onClick={closeModal}
                  disabled={saving}>
                  Cancel
                </button>

                <button
                  type="submit"
                  className="inv-btn inv-btn-primary"
                  disabled={saving}>
                  {saving
                    ? "Saving..."
                    : editingItem
                      ? "Save Changes"
                      : "Add Item"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* STOCK IN / OUT MODAL */}
      {/* ================================================= */}

      {["in", "out"].includes(modal) && (
        <div
          className="inv-modal-overlay"
          onMouseDown={(event) =>
            event.target === event.currentTarget && closeModal()
          }>
          <div className="inv-modal inv-modal-small">
            <div className="inv-modal-header">
              <div>
                <span className="inv-modal-icon">
                  <i
                    className={`bi ${
                      modal === "in"
                        ? "bi-box-arrow-in-down"
                        : "bi-box-arrow-up"
                    }`}
                  />
                </span>

                <div>
                  <h2>{movementTitle}</h2>
                  <p>Record an inventory movement.</p>
                </div>
              </div>

              <button className="inv-modal-close" onClick={closeModal}>
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <form onSubmit={submitMovement}>
              <div className="inv-form-grid">
                <label className="full">
                  Select Item <b>*</b>
                  <select
                    required
                    value={movementForm.item_id}
                    onChange={(event) =>
                      setMovementForm({
                        ...movementForm,
                        item_id: event.target.value,
                      })
                    }>
                    <option value="">Choose inventory item</option>

                    {items
                      .filter((item) => item.item_status === "Active")
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.item_code} - {item.item_name}
                        </option>
                      ))}
                  </select>
                </label>

                <label className="full">
                  Warehouse <b>*</b>
                  <select
                    required
                    value={movementForm.warehouse_id}
                    onChange={(event) =>
                      setMovementForm({
                        ...movementForm,
                        warehouse_id: event.target.value,
                      })
                    }>
                    <option value="">Select warehouse</option>

                    {warehouses.map((warehouse) => (
                      <option key={warehouse.id} value={warehouse.id}>
                        {warehouse.warehouse_name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Quantity <b>*</b>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={movementForm.quantity}
                    onChange={(event) =>
                      setMovementForm({
                        ...movementForm,
                        quantity: event.target.value,
                      })
                    }
                    placeholder="Enter quantity"
                  />
                </label>

                <label>
                  Date
                  <input
                    type="date"
                    value={movementForm.date}
                    onChange={(event) =>
                      setMovementForm({
                        ...movementForm,
                        date: event.target.value,
                      })
                    }
                  />
                </label>

                <label className="full">
                  Reason <b>*</b>
                  <input
                    required
                    value={movementForm.reason}
                    onChange={(event) =>
                      setMovementForm({
                        ...movementForm,
                        reason: event.target.value,
                      })
                    }
                    placeholder={
                      modal === "in"
                        ? "Purchase receipt, return, etc."
                        : "Issue, dispatch, consumption, etc."
                    }
                  />
                </label>

                <label className="full">
                  Remarks
                  <textarea
                    rows="3"
                    value={movementForm.remarks}
                    onChange={(event) =>
                      setMovementForm({
                        ...movementForm,
                        remarks: event.target.value,
                      })
                    }
                    placeholder="Optional remarks"
                  />
                </label>
              </div>

              <div className="inv-modal-footer">
                <button
                  type="button"
                  className="inv-btn inv-btn-light"
                  onClick={closeModal}
                  disabled={saving}>
                  Cancel
                </button>

                <button
                  type="submit"
                  className="inv-btn inv-btn-primary"
                  disabled={saving}>
                  {saving ? "Processing..." : `Confirm ${movementTitle}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* DELETE CONFIRMATION */}
      {/* ================================================= */}

      {modal === "delete" && selectedItem && (
        <div className="inv-modal-overlay">
          <div className="inv-confirm-modal">
            <span className="inv-delete-icon">
              <i className="bi bi-trash3" />
            </span>

            <h2>Delete Inventory Item?</h2>

            <p>
              Are you sure you want to delete{" "}
              <strong>{selectedItem.item_name}</strong>? Items with existing
              stock or movement history may not be deletable.
            </p>

            <div className="inv-modal-footer centered">
              <button
                className="inv-btn inv-btn-light"
                onClick={closeModal}
                disabled={saving}>
                Cancel
              </button>

              <button
                className="inv-btn inv-btn-danger"
                onClick={deleteItem}
                disabled={saving}>
                {saving ? "Deleting..." : "Yes, Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* NOTIFICATION */}
      {/* ================================================= */}

      {alert && (
        <div className={`inv-toast ${alert.type}`}>
          <i
            className={`bi ${
              alert.type === "success"
                ? "bi-check-circle-fill"
                : "bi-exclamation-circle-fill"
            }`}
          />

          <span>{alert.message}</span>

          <button onClick={() => setAlert(null)}>
            <i className="bi bi-x" />
          </button>
        </div>
      )}
    </div>
  );
}


