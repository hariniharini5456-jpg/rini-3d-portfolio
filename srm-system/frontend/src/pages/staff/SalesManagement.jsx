import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "./SalesManagement.css";

const API_BASE_URL = import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com";

const ORDERS_KEY = "procureflow_sales_orders";
const INVOICES_KEY = "procureflow_sales_invoices";

const readStorage = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return [];
  }
};

const getArray = (response) => {
  if (Array.isArray(response)) return response;

  const candidates = [
    response?.items,
    response?.stock,
    response?.rows,
    response?.data,
    response?.data?.items,
    response?.data?.stock,
  ];

  return candidates.find(Array.isArray) || [];
};
// Inventory item ID
const getProductId = (product) => product?.id;

const getProductName = (product) =>
  product?.category_name ||
  product?.category ||
  product?.item_name ||
  "Unnamed Product";

const getProductCode = (product) => product?.item_code || "";

const getProductPrice = (product) => Number(product?.unit_price || 0);

const getStockForProduct = (product, stockRows) => {
  const productId = Number(product?.id);

  const matchingRows = stockRows.filter(
    (row) => Number(row?.item_id) === productId,
  );

  return matchingRows.reduce(
    (total, row) =>
      total + Number(row?.available_quantity ?? row?.quantity ?? 0),
    0,
  );
};

const formatCurrency = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const createId = (prefix) =>
  `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

function SalesManagement() {
  const location = useLocation();

  const activePage = location.pathname.includes("/invoices")
    ? "invoices"
    : location.pathname.includes("/history")
      ? "history"
      : "orders";

  const [products, setProducts] = useState([]);
  const [stockRows, setStockRows] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [inventoryError, setInventoryError] = useState("");

  const [orders, setOrders] = useState(() => readStorage(ORDERS_KEY));
  const [invoices, setInvoices] = useState(() => readStorage(INVOICES_KEY));

  const [showOrderForm, setShowOrderForm] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [editingOrderId, setEditingOrderId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [form, setForm] = useState({
    customer_name: "",
    customer_phone: "",
    customer_email: "",
    customer_address: "",
    order_date: new Date().toISOString().slice(0, 10),
    tax_percent: 18,
    notes: "",
    items: [
      {
        product_id: "",
        quantity: 1,
        unit_price: 0,
      },
    ],
  });

  useEffect(() => {
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem(INVOICES_KEY, JSON.stringify(invoices));
  }, [invoices]);

  useEffect(() => {
    const loadInventory = async () => {
      setLoadingProducts(true);
      setInventoryError("");

      try {
        const token =
          sessionStorage.getItem("procureflow_token") ||
          localStorage.getItem("procureflow_token") ||
          localStorage.getItem("token") ||
          "";

        const headers = token ? { Authorization: `Bearer ${token}` } : {};

        const [itemsResponse, stockResponse] = await Promise.all([
          fetch(`${API_BASE_URL}/api/inventory/items`, { headers }),
          fetch(`${API_BASE_URL}/api/inventory/stock`, { headers }),
        ]);

        if (!itemsResponse.ok) {
          throw new Error("Unable to load Inventory products.");
        }

        if (!stockResponse.ok) {
          throw new Error("Unable to load Inventory stock.");
        }

        const itemsData = await itemsResponse.json();
        const stockData = await stockResponse.json();

        const inventoryItems = Array.isArray(itemsData.items)
          ? itemsData.items
          : [];

        const inventoryStock = Array.isArray(stockData.stock)
          ? stockData.stock
          : [];

        console.log("========== SALES INVENTORY DEBUG ==========");

        console.table(
          inventoryItems.map((item) => ({
            id: item.id,
            item_name: item.item_name,
            item_code: item.item_code,
            category: item.category,
            category_name: item.category_name,
            unit_price: item.unit_price,
          })),
        );

        console.table(
          inventoryStock.map((stock) => ({
            item_id: stock.item_id,
            quantity: stock.quantity,
            available_quantity: stock.available_quantity,
          })),
        );

        console.log("Raw inventory items response:", itemsData);
        console.log("Raw stock response:", stockData);

        console.log("========================================");

        setProducts(
          inventoryItems.filter(
            (item) => item.item_status === "Active" || !item.item_status,
          ),
        );

        setStockRows(inventoryStock);
      } catch (error) {
        console.error("Sales Inventory Loading Error:", error);

        setInventoryError(
          error.message || "Could not load Inventory products.",
        );

        setProducts([]);
        setStockRows([]);
      } finally {
        setLoadingProducts(false);
      }
    };

    loadInventory();
  }, []);

  const inventoryProducts = useMemo(
    () =>
      products.map((product) => ({
        ...product,
        salesProductId: getProductId(product),
        salesProductName: getProductName(product),
        salesProductCode: getProductCode(product),
        salesPrice: getProductPrice(product),
        availableStock: getStockForProduct(product, stockRows),
      })),
    [products, stockRows],
  );

  const totalSales = orders
    .filter((order) => order.status !== "Cancelled")
    .reduce((total, order) => total + Number(order.grand_total || 0), 0);

  const pendingOrders = orders.filter(
    (order) => order.status === "Pending",
  ).length;

  const completedOrders = orders.filter(
    (order) => order.status === "Completed",
  ).length;

  const updateForm = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  const updateOrderItem = (index, field, value) => {
    setForm((previous) => {
      const updatedItems = [...previous.items];
      updatedItems[index] = {
        ...updatedItems[index],
        [field]: value,
      };

      if (field === "product_id") {
        const product = inventoryProducts.find(
          (item) => String(item.salesProductId) === String(value),
        );

        updatedItems[index].unit_price = product?.salesPrice || 0;
      }

      return { ...previous, items: updatedItems };
    });
  };

  const addOrderItem = () => {
    setForm((previous) => ({
      ...previous,
      items: [
        ...previous.items,
        { product_id: "", quantity: 1, unit_price: 0 },
      ],
    }));
  };

  const removeOrderItem = (index) => {
    setForm((previous) => ({
      ...previous,
      items: previous.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const calculateTotals = (items, taxPercent) => {
    const subtotal = items.reduce(
      (total, item) =>
        total + Number(item.quantity || 0) * Number(item.unit_price || 0),
      0,
    );

    const taxAmount = (subtotal * Number(taxPercent || 0)) / 100;

    return {
      subtotal,
      tax_amount: taxAmount,
      grand_total: subtotal + taxAmount,
    };
  };

  const resetForm = () => {
    setForm({
      customer_name: "",
      customer_phone: "",
      customer_email: "",
      customer_address: "",
      order_date: new Date().toISOString().slice(0, 10),
      tax_percent: 18,
      notes: "",
      items: [{ product_id: "", quantity: 1, unit_price: 0 }],
    });

    setEditingOrderId(null);
    setShowOrderForm(false);
  };

  const openNewOrderForm = () => {
    setEditingOrderId(null);
    setForm({
      customer_name: "",
      customer_phone: "",
      customer_email: "",
      customer_address: "",
      order_date: new Date().toISOString().slice(0, 10),
      tax_percent: 18,
      notes: "",
      items: [{ product_id: "", quantity: 1, unit_price: 0 }],
    });
    setShowOrderForm(true);
  };

  const editOrder = (order) => {
    if (order.status !== "Pending") {
      alert("Only pending orders can be edited.");
      return;
    }

    setEditingOrderId(order.id);

    setForm({
      customer_name: order.customer_name,
      customer_phone: order.customer_phone || "",
      customer_email: order.customer_email || "",
      customer_address: order.customer_address || "",
      order_date: order.order_date,
      tax_percent: order.tax_percent ?? 18,
      notes: order.notes || "",
      items: order.items.map((item) => ({
        product_id: item.product_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
      })),
    });

    setShowOrderForm(true);
  };

  const saveOrder = (event) => {
    event.preventDefault();

    if (!form.customer_name.trim()) {
      alert("Please enter the customer name.");
      return;
    }

    if (!form.items.length) {
      alert("Please add at least one product.");
      return;
    }

    const preparedItems = [];

    for (const item of form.items) {
      if (!item.product_id) {
        alert("Please select a product for every order row.");
        return;
      }

      const product = inventoryProducts.find(
        (entry) => String(entry.salesProductId) === String(item.product_id),
      );

      if (!product) {
        alert("A selected product could not be found in Inventory.");
        return;
      }

      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unit_price);

      if (!Number.isFinite(quantity) || quantity <= 0) {
        alert("Product quantity must be greater than zero.");
        return;
      }

      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        alert("Please enter a valid selling price.");
        return;
      }

      const alreadyOrdered = form.items
        .filter((row) => String(row.product_id) === String(item.product_id))
        .reduce((sum, row) => sum + Number(row.quantity || 0), 0);

      const existingOrder = orders.find((order) => order.id === editingOrderId);

      const otherPendingReserved = orders
        .filter(
          (order) =>
            order.id !== editingOrderId &&
            ["Pending", "Confirmed"].includes(order.status),
        )
        .reduce((sum, order) => {
          return (
            sum +
            order.items
              .filter(
                (orderItem) =>
                  String(orderItem.product_id) === String(item.product_id),
              )
              .reduce(
                (itemSum, orderItem) =>
                  itemSum + Number(orderItem.quantity || 0),
                0,
              )
          );
        }, 0);

      const availableForThisOrder = Math.max(
        0,
        product.availableStock - otherPendingReserved,
      );

      if (alreadyOrdered > availableForThisOrder) {
        alert(
          `Insufficient stock for ${product.salesProductName}. Available stock for this order: ${availableForThisOrder}.`,
        );
        return;
      }

      preparedItems.push({
        product_id: product.salesProductId,
        product_name: product.salesProductName,
        product_code: product.salesProductCode,
        quantity,
        unit_price: unitPrice,
        line_total: quantity * unitPrice,
      });
    }

    const totals = calculateTotals(preparedItems, form.tax_percent);

    const existing = orders.find((order) => order.id === editingOrderId);

    const orderData = {
      id: editingOrderId || createId("SO"),
      order_number:
        existing?.order_number ||
        `SO-${new Date().getFullYear()}-${String(orders.length + 1).padStart(
          4,
          "0",
        )}`,
      customer_name: form.customer_name.trim(),
      customer_phone: form.customer_phone.trim(),
      customer_email: form.customer_email.trim(),
      customer_address: form.customer_address.trim(),
      order_date: form.order_date,
      tax_percent: Number(form.tax_percent),
      notes: form.notes.trim(),
      items: preparedItems,
      ...totals,
      status: existing?.status || "Pending",
      created_at: existing?.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (editingOrderId) {
      setOrders((previous) =>
        previous.map((order) =>
          order.id === editingOrderId ? orderData : order,
        ),
      );
      alert("Sales order updated successfully.");
    } else {
      setOrders((previous) => [orderData, ...previous]);
      alert("Sales order created successfully.");
    }

    resetForm();
  };

  const updateOrderStatus = (order, newStatus) => {
    setOrders((previous) =>
      previous.map((item) =>
        item.id === order.id
          ? { ...item, status: newStatus, updated_at: new Date().toISOString() }
          : item,
      ),
    );
  };

  const deleteOrder = (order) => {
    if (order.status !== "Pending") {
      alert("Only pending orders can be deleted.");
      return;
    }

    if (!window.confirm(`Delete order ${order.order_number}?`)) return;

    setOrders((previous) => previous.filter((item) => item.id !== order.id));
  };

  const generateInvoice = (order) => {
    if (!["Confirmed", "Dispatched", "Completed"].includes(order.status)) {
      alert("Confirm the sales order before generating an invoice.");
      return;
    }

    const existingInvoice = invoices.find(
      (invoice) => invoice.order_id === order.id,
    );

    if (existingInvoice) {
      setSelectedInvoice(existingInvoice);
      return;
    }

    const invoice = {
      id: createId("INV"),
      invoice_number: `INV-${new Date().getFullYear()}-${String(
        invoices.length + 1,
      ).padStart(4, "0")}`,
      order_id: order.id,
      order_number: order.order_number,
      invoice_date: new Date().toISOString().slice(0, 10),
      customer_name: order.customer_name,
      customer_phone: order.customer_phone,
      customer_email: order.customer_email,
      customer_address: order.customer_address,
      items: order.items,
      subtotal: order.subtotal,
      tax_percent: order.tax_percent,
      tax_amount: order.tax_amount,
      grand_total: order.grand_total,
      status: "Generated",
      created_at: new Date().toISOString(),
    };

    setInvoices((previous) => [invoice, ...previous]);
    setSelectedInvoice(invoice);
    alert("Invoice generated successfully.");
  };

  const filteredOrders = orders.filter((order) => {
    const matchesSearch = [
      order.order_number,
      order.customer_name,
      order.customer_phone,
    ]
      .join(" ")
      .toLowerCase()
      .includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === "All" || order.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const filteredInvoices = invoices.filter((invoice) =>
    [
      invoice.invoice_number,
      invoice.order_number,
      invoice.customer_name,
      invoice.customer_phone,
    ]
      .join(" ")
      .toLowerCase()
      .includes(searchTerm.toLowerCase()),
  );

  const printInvoice = () => {
    window.print();
  };

  const renderInvoice = (invoice) => (
    <div className="sales-invoice-paper" id="sales-invoice-print">
      <div className="invoice-top">
        <div>
          <h2>ProcureFlow</h2>
          <p>Sales Invoice</p>
        </div>
        <div className="invoice-number">
          <strong>{invoice.invoice_number}</strong>
          <span>Invoice Date: {invoice.invoice_date}</span>
          <span>Order: {invoice.order_number}</span>
        </div>
      </div>

      <div className="invoice-divider" />

      <div className="invoice-parties">
        <div>
          <h4>Bill To</h4>
          <strong>{invoice.customer_name}</strong>
          <p>{invoice.customer_address || "Address not provided"}</p>
          <p>{invoice.customer_phone || "Phone not provided"}</p>
          <p>{invoice.customer_email || "Email not provided"}</p>
        </div>
        <div>
          <h4>Invoice Details</h4>
          <p>Invoice: {invoice.invoice_number}</p>
          <p>Order Reference: {invoice.order_number}</p>
          <p>Date: {invoice.invoice_date}</p>
          <p>Status: {invoice.status}</p>
        </div>
      </div>

      <table className="invoice-items-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Product</th>
            <th>Code</th>
            <th>Qty</th>
            <th>Unit Price</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((item, index) => (
            <tr key={`${item.product_id}-${index}`}>
              <td>{index + 1}</td>
              <td>{item.product_name}</td>
              <td>{item.product_code || "-"}</td>
              <td>{item.quantity}</td>
              <td>{formatCurrency(item.unit_price)}</td>
              <td>{formatCurrency(item.line_total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="invoice-total-area">
        <div>
          <span>Subtotal</span>
          <strong>{formatCurrency(invoice.subtotal)}</strong>
        </div>
        <div>
          <span>GST ({invoice.tax_percent}%)</span>
          <strong>{formatCurrency(invoice.tax_amount)}</strong>
        </div>
        <div className="invoice-grand-total">
          <span>Grand Total</span>
          <strong>{formatCurrency(invoice.grand_total)}</strong>
        </div>
      </div>

      <div className="invoice-footer">
        <strong>Thank you for your business!</strong>
        <p>This is a computer-generated invoice.</p>
      </div>
    </div>
  );

  return (
    <div className="sales-page">
      <div className="sales-header">
        <div>
          <span className="sales-eyebrow">SALES MANAGEMENT</span>
          <h1>
            {activePage === "orders"
              ? "Sales Orders"
              : activePage === "invoices"
                ? "Sales Invoices"
                : "Sales History"}
          </h1>
          <p>Manage customer orders, invoices and sales transactions.</p>
        </div>

        {activePage === "orders" && (
          <button className="sales-primary-btn" onClick={openNewOrderForm}>
            + Create Sales Order
          </button>
        )}
      </div>

      <div className="sales-tabs">
        <Link
          to="/staff/sales/orders"
          className={activePage === "orders" ? "active" : ""}>
          Sales Orders
        </Link>
        <Link
          to="/staff/sales/invoices"
          className={activePage === "invoices" ? "active" : ""}>
          Sales Invoices
        </Link>
        <Link
          to="/staff/sales/history"
          className={activePage === "history" ? "active" : ""}>
          Sales History
        </Link>
      </div>

      <div className="sales-summary-grid">
        <div className="sales-summary-card">
          <span>Total Orders</span>
          <strong>{orders.length}</strong>
          <small>All sales orders</small>
        </div>
        <div className="sales-summary-card">
          <span>Pending Orders</span>
          <strong>{pendingOrders}</strong>
          <small>Awaiting confirmation</small>
        </div>
        <div className="sales-summary-card">
          <span>Completed Orders</span>
          <strong>{completedOrders}</strong>
          <small>Successfully completed</small>
        </div>
        <div className="sales-summary-card">
          <span>Total Sales Value</span>
          <strong>{formatCurrency(totalSales)}</strong>
          <small>Excluding cancelled orders</small>
        </div>
      </div>

      {activePage === "orders" && (
        <>
          {inventoryError && (
            <div className="sales-alert error">
              {inventoryError} Check that your backend is running and the
              inventory API routes are available.
            </div>
          )}

          <div className="sales-toolbar">
            <input
              type="text"
              placeholder="Search order number or customer..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Dispatched">Dispatched</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          <div className="sales-table-card">
            <div className="sales-table-heading">
              <div>
                <h3>Sales Orders List</h3>
                <p>Orders created using products from Inventory</p>
              </div>
              <span>{filteredOrders.length} records</span>
            </div>

            <div className="sales-table-wrap">
              <table className="sales-table">
                <thead>
                  <tr>
                    <th>Order No.</th>
                    <th>Order Date</th>
                    <th>Customer</th>
                    <th>Items</th>
                    <th>Total Amount</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="sales-empty">
                        No sales orders found.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((order) => (
                      <tr key={order.id}>
                        <td>
                          <strong>{order.order_number}</strong>
                        </td>
                        <td>{order.order_date}</td>
                        <td>
                          <strong>{order.customer_name}</strong>
                          <small>{order.customer_phone}</small>
                        </td>
                        <td>{order.items.length}</td>
                        <td>{formatCurrency(order.grand_total)}</td>
                        <td>
                          <span
                            className={`sales-status ${order.status.toLowerCase()}`}>
                            {order.status}
                          </span>
                        </td>
                        <td>
                          <div className="sales-actions">
                            <button
                              className="sales-action view"
                              onClick={() => setSelectedOrder(order)}>
                              View
                            </button>

                            {order.status === "Pending" && (
                              <>
                                <button
                                  className="sales-action edit"
                                  onClick={() => editOrder(order)}>
                                  Edit
                                </button>
                                <button
                                  className="sales-action confirm"
                                  onClick={() =>
                                    updateOrderStatus(order, "Confirmed")
                                  }>
                                  Confirm
                                </button>
                                <button
                                  className="sales-action delete"
                                  onClick={() => deleteOrder(order)}>
                                  Delete
                                </button>
                              </>
                            )}

                            {order.status === "Confirmed" && (
                              <>
                                <button
                                  className="sales-action invoice"
                                  onClick={() => generateInvoice(order)}>
                                  Invoice
                                </button>
                                <button
                                  className="sales-action confirm"
                                  onClick={() =>
                                    updateOrderStatus(order, "Dispatched")
                                  }>
                                  Dispatch
                                </button>
                                <button
                                  className="sales-action cancel"
                                  onClick={() =>
                                    updateOrderStatus(order, "Cancelled")
                                  }>
                                  Cancel
                                </button>
                              </>
                            )}

                            {order.status === "Dispatched" && (
                              <>
                                <button
                                  className="sales-action invoice"
                                  onClick={() => generateInvoice(order)}>
                                  Invoice
                                </button>
                                <button
                                  className="sales-action confirm"
                                  onClick={() =>
                                    updateOrderStatus(order, "Completed")
                                  }>
                                  Complete
                                </button>
                              </>
                            )}

                            {order.status === "Completed" && (
                              <button
                                className="sales-action invoice"
                                onClick={() => generateInvoice(order)}>
                                Invoice
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {activePage === "invoices" && (
        <div className="sales-table-card">
          <div className="sales-toolbar invoice-toolbar">
            <input
              type="text"
              placeholder="Search invoice or customer..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </div>

          <div className="sales-table-heading">
            <div>
              <h3>Sales Invoices</h3>
              <p>Invoices generated from confirmed sales orders</p>
            </div>
            <span>{filteredInvoices.length} invoices</span>
          </div>

          <div className="sales-table-wrap">
            <table className="sales-table">
              <thead>
                <tr>
                  <th>Invoice No.</th>
                  <th>Order No.</th>
                  <th>Invoice Date</th>
                  <th>Customer</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="sales-empty">
                      No invoices generated yet. Confirm a sales order and use
                      its Invoice action to generate one.
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td>
                        <strong>{invoice.invoice_number}</strong>
                      </td>
                      <td>{invoice.order_number}</td>
                      <td>{invoice.invoice_date}</td>
                      <td>{invoice.customer_name}</td>
                      <td>{formatCurrency(invoice.grand_total)}</td>
                      <td>
                        <span className="sales-status completed">
                          {invoice.status}
                        </span>
                      </td>
                      <td>
                        <button
                          className="sales-action view"
                          onClick={() => setSelectedInvoice(invoice)}>
                          View / Print
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activePage === "history" && (
        <div className="sales-table-card">
          <div className="sales-toolbar">
            <input
              type="text"
              placeholder="Search sales history..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </div>

          <div className="sales-table-heading">
            <div>
              <h3>Sales History</h3>
              <p>Complete record of sales orders and their current status</p>
            </div>
            <span>{filteredOrders.length} records</span>
          </div>

          <div className="sales-table-wrap">
            <table className="sales-table">
              <thead>
                <tr>
                  <th>Order No.</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Products</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Invoice</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="sales-empty">
                      No sales history available.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => {
                    const invoice = invoices.find(
                      (item) => item.order_id === order.id,
                    );

                    return (
                      <tr key={order.id}>
                        <td>
                          <strong>{order.order_number}</strong>
                        </td>
                        <td>{order.order_date}</td>
                        <td>{order.customer_name}</td>
                        <td>{order.items.length}</td>
                        <td>{formatCurrency(order.grand_total)}</td>
                        <td>
                          <span
                            className={`sales-status ${order.status.toLowerCase()}`}>
                            {order.status}
                          </span>
                        </td>
                        <td>
                          {invoice ? (
                            <button
                              className="sales-action invoice"
                              onClick={() => setSelectedInvoice(invoice)}>
                              {invoice.invoice_number}
                            </button>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td>
                          <button
                            className="sales-action view"
                            onClick={() => setSelectedOrder(order)}>
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showOrderForm && (
        <div className="sales-modal-overlay">
          <div className="sales-modal sales-order-modal">
            <div className="sales-modal-header">
              <div>
                <span className="sales-eyebrow">SALES MANAGEMENT</span>
                <h2>
                  {editingOrderId ? "Edit Sales Order" : "Create Sales Order"}
                </h2>
              </div>
              <button className="sales-close" onClick={resetForm}>
                ×
              </button>
            </div>

            <form onSubmit={saveOrder}>
              <h3 className="sales-form-section-title">Customer Details</h3>

              <div className="sales-form-grid">
                <label>
                  Customer Name *
                  <input
                    value={form.customer_name}
                    onChange={(event) =>
                      updateForm("customer_name", event.target.value)
                    }
                    placeholder="Enter customer name"
                    required
                  />
                </label>

                <label>
                  Phone Number
                  <input
                    value={form.customer_phone}
                    onChange={(event) =>
                      updateForm("customer_phone", event.target.value)
                    }
                    placeholder="Enter phone number"
                  />
                </label>

                <label>
                  Email Address
                  <input
                    type="email"
                    value={form.customer_email}
                    onChange={(event) =>
                      updateForm("customer_email", event.target.value)
                    }
                    placeholder="Enter email address"
                  />
                </label>

                <label>
                  Order Date *
                  <input
                    type="date"
                    value={form.order_date}
                    onChange={(event) =>
                      updateForm("order_date", event.target.value)
                    }
                    required
                  />
                </label>

                <label className="full-width">
                  Customer Address
                  <textarea
                    value={form.customer_address}
                    onChange={(event) =>
                      updateForm("customer_address", event.target.value)
                    }
                    placeholder="Enter customer address"
                    rows="2"
                  />
                </label>
              </div>

              <div className="sales-product-heading">
                <div>
                  <h3 className="sales-form-section-title">Order Products</h3>
                  <p>Select products already available in Inventory.</p>
                </div>
                <button
                  type="button"
                  className="sales-secondary-btn"
                  onClick={addOrderItem}>
                  + Add Product
                </button>
              </div>

              {loadingProducts ? (
                <div className="sales-alert">Loading inventory products...</div>
              ) : inventoryProducts.length === 0 ? (
                <div className="sales-alert error">
                  No inventory products were returned. Add products in Inventory
                  before creating a sales order.
                </div>
              ) : (
                <div className="sales-order-items">
                  {form.items.map((item, index) => {
                    const product = inventoryProducts.find(
                      (entry) =>
                        String(entry.salesProductId) ===
                        String(item.product_id),
                    );

                    return (
                      <div className="sales-order-item" key={index}>
                        <label className="product-select">
                          Inventory Product *
                          <select
                            value={item.product_id}
                            onChange={(event) =>
                              updateOrderItem(
                                index,
                                "product_id",
                                event.target.value,
                              )
                            }
                            required>
                            <option value="">Select Inventory Product</option>

                            {inventoryProducts.map((entry) => (
                              <option
                                key={entry.salesProductId}
                                value={entry.salesProductId}>
                                {entry.salesProductCode
                                  ? `${entry.salesProductCode} - `
                                  : ""}
                                {entry.salesProductName}
                                {" | Available: "}
                                {entry.availableStock}
                              </option>
                            ))}
                          </select>
                          {product && (
                            <small>
                              Available Stock: {product.availableStock}
                            </small>
                          )}
                        </label>
                        <label>
                          Quantity *
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(event) =>
                              updateOrderItem(
                                index,
                                "quantity",
                                event.target.value,
                              )
                            }
                            required
                          />
                        </label>

                        <label>
                          Unit Price (₹)
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.unit_price}
                            onChange={(event) =>
                              updateOrderItem(
                                index,
                                "unit_price",
                                event.target.value,
                              )
                            }
                            required
                          />
                        </label>

                        <div className="sales-line-total">
                          <span>Line Total</span>
                          <strong>
                            {formatCurrency(
                              Number(item.quantity || 0) *
                                Number(item.unit_price || 0),
                            )}
                          </strong>
                        </div>

                        {form.items.length > 1 && (
                          <button
                            type="button"
                            className="sales-remove-item"
                            onClick={() => removeOrderItem(index)}>
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="sales-form-bottom">
                <label>
                  GST (%)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={form.tax_percent}
                    onChange={(event) =>
                      updateForm("tax_percent", event.target.value)
                    }
                  />
                </label>

                <label>
                  Notes
                  <textarea
                    value={form.notes}
                    onChange={(event) =>
                      updateForm("notes", event.target.value)
                    }
                    placeholder="Optional order notes"
                    rows="2"
                  />
                </label>
              </div>

              <div className="sales-form-total">
                {(() => {
                  const totals = calculateTotals(form.items, form.tax_percent);

                  return (
                    <>
                      <div>
                        <span>Subtotal</span>
                        <strong>{formatCurrency(totals.subtotal)}</strong>
                      </div>
                      <div>
                        <span>GST</span>
                        <strong>{formatCurrency(totals.tax_amount)}</strong>
                      </div>
                      <div className="grand">
                        <span>Grand Total</span>
                        <strong>{formatCurrency(totals.grand_total)}</strong>
                      </div>
                    </>
                  );
                })()}
              </div>

              <div className="sales-modal-footer">
                <button
                  type="button"
                  className="sales-secondary-btn"
                  onClick={resetForm}>
                  Cancel
                </button>
                <button type="submit" className="sales-primary-btn">
                  {editingOrderId ? "Update Order" : "Save Sales Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedOrder && (
        <div className="sales-modal-overlay">
          <div className="sales-modal">
            <div className="sales-modal-header">
              <div>
                <span className="sales-eyebrow">ORDER DETAILS</span>
                <h2>{selectedOrder.order_number}</h2>
              </div>
              <button
                className="sales-close"
                onClick={() => setSelectedOrder(null)}>
                ×
              </button>
            </div>

            <div className="sales-detail-grid">
              <div>
                <span>Customer</span>
                <strong>{selectedOrder.customer_name}</strong>
              </div>
              <div>
                <span>Phone</span>
                <strong>{selectedOrder.customer_phone || "-"}</strong>
              </div>
              <div>
                <span>Order Date</span>
                <strong>{selectedOrder.order_date}</strong>
              </div>
              <div>
                <span>Status</span>
                <strong>{selectedOrder.status}</strong>
              </div>
            </div>

            <div className="sales-table-wrap">
              <table className="sales-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Qty</th>
                    <th>Unit Price</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items.map((item, index) => (
                    <tr key={index}>
                      <td>{item.product_name}</td>
                      <td>{item.quantity}</td>
                      <td>{formatCurrency(item.unit_price)}</td>
                      <td>{formatCurrency(item.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="sales-detail-total">
              <p>Subtotal: {formatCurrency(selectedOrder.subtotal)}</p>
              <p>GST: {formatCurrency(selectedOrder.tax_amount)}</p>
              <strong>
                Grand Total: {formatCurrency(selectedOrder.grand_total)}
              </strong>
            </div>

            <div className="sales-modal-footer">
              <button
                className="sales-secondary-btn"
                onClick={() => setSelectedOrder(null)}>
                Close
              </button>
              {["Confirmed", "Dispatched", "Completed"].includes(
                selectedOrder.status,
              ) && (
                <button
                  className="sales-primary-btn"
                  onClick={() => {
                    generateInvoice(selectedOrder);
                    setSelectedOrder(null);
                  }}>
                  Generate Invoice
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {selectedInvoice && (
        <div className="sales-modal-overlay invoice-overlay">
          <div className="sales-modal invoice-modal">
            <div className="sales-modal-header no-print">
              <div>
                <span className="sales-eyebrow">INVOICE PREVIEW</span>
                <h2>{selectedInvoice.invoice_number}</h2>
              </div>
              <button
                className="sales-close"
                onClick={() => setSelectedInvoice(null)}>
                ×
              </button>
            </div>

            {renderInvoice(selectedInvoice)}

            <div className="sales-modal-footer no-print">
              <button
                className="sales-secondary-btn"
                onClick={() => setSelectedInvoice(null)}>
                Close
              </button>
              <button className="sales-primary-btn" onClick={printInvoice}>
                Print Invoice
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SalesManagement;


