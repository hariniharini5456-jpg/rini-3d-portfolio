import React, { useCallback, useEffect, useMemo, useState } from "react";
import "./TransactionHistory.css";

const API_URL = `${
  import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com"
}/api/transaction-history`;

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const getDateKey = (value) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value).slice(0, 10);
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function TransactionHistory() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [journalFilter, setJournalFilter] = useState("All");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [showDetails, setShowDetails] = useState(false);

  // Fetch real transactions from the backend.
  const loadTransactions = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(API_URL);

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }

      const result = await response.json();

      if (!result.success || !Array.isArray(result.data)) {
        throw new Error(
          result.message || "Invalid transaction history response.",
        );
      }

      const formattedTransactions = result.data.map((item) => ({
        ...item,
        debit: Number(item.debit) || 0,
        credit: Number(item.credit) || 0,
        balance: Number(item.balance) || 0,
        supplierId: item.supplierId,
        date: item.date,
        transactionId: item.transactionId || String(item.id),
        supplier: item.supplier || "Unknown Supplier",
        reference: item.reference || "—",
        type: item.type || "Transaction",
        journal: item.journal || "—",
        method: item.method || "—",
        status: item.status || "—",
        description: item.description || "—",
        createdBy: item.createdBy || "—",
      }));

      setTransactions(formattedTransactions);
    } catch (err) {
      console.error("Transaction History Error:", err);
      setError(err.message || "Unable to load transaction history.");
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  // Suppliers are generated from actual transaction records.
  const suppliers = useMemo(() => {
    const uniqueSuppliers = new Map();

    transactions.forEach((item) => {
      uniqueSuppliers.set(String(item.supplierId), item.supplier);
    });

    return [...uniqueSuppliers.entries()].sort((a, b) =>
      a[1].localeCompare(b[1]),
    );
  }, [transactions]);

  // Apply filters to the API data.
  const filteredTransactions = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return transactions
      .filter((item) => {
        const matchesSearch =
          String(item.transactionId).toLowerCase().includes(searchText) ||
          String(item.supplier).toLowerCase().includes(searchText) ||
          String(item.reference).toLowerCase().includes(searchText) ||
          String(item.description).toLowerCase().includes(searchText);

        const matchesSupplier =
          supplierFilter === "All" ||
          String(item.supplierId) === supplierFilter;

        const matchesType = typeFilter === "All" || item.type === typeFilter;

        const matchesJournal =
          journalFilter === "All" || item.journal === journalFilter;

        const itemDate = getDateKey(item.date);

        const matchesFrom = !fromDate || itemDate >= fromDate;
        const matchesTo = !toDate || itemDate <= toDate;

        return (
          matchesSearch &&
          matchesSupplier &&
          matchesType &&
          matchesJournal &&
          matchesFrom &&
          matchesTo
        );
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [
    transactions,
    search,
    supplierFilter,
    typeFilter,
    journalFilter,
    fromDate,
    toDate,
  ]);

  // Summary values are calculated from the filtered records.
  const totalDebit = filteredTransactions.reduce(
    (sum, item) => sum + item.debit,
    0,
  );

  const totalCredit = filteredTransactions.reduce(
    (sum, item) => sum + item.credit,
    0,
  );

  const closingBalance = totalCredit - totalDebit;

  const openDetails = (transaction) => {
    setSelectedTransaction(transaction);
    setShowDetails(true);
  };

  const resetFilters = () => {
    setSearch("");
    setSupplierFilter("All");
    setTypeFilter("All");
    setJournalFilter("All");
    setFromDate("");
    setToDate("");
  };

  const exportCSV = () => {
    if (filteredTransactions.length === 0) {
      alert("No transactions available to export.");
      return;
    }

    const headers = [
      "Date",
      "Transaction ID",
      "Supplier",
      "Supplier ID",
      "Reference",
      "Type",
      "Journal",
      "Debit",
      "Credit",
      "Balance",
      "Payment Method",
      "Status",
      "Description",
      "Created By",
    ];

    const rows = filteredTransactions.map((item) => [
      getDateKey(item.date),
      item.transactionId,
      item.supplier,
      item.supplierId,
      item.reference,
      item.type,
      item.journal,
      item.debit,
      item.credit,
      item.balance,
      item.method,
      item.status,
      item.description,
      item.createdBy,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(","),
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "ProcureFlow_Transaction_History.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="th-page">
      {/* Page Heading */}
      <div className="th-heading">
        <div>
          <div className="th-breadcrumb">
            Workspace <span>/</span> Accounts <span>/</span> Transaction History
          </div>

          <h1>Partner Ledger</h1>

          <p>
            Review supplier-wise financial transactions, debit, credit and
            outstanding balances.
          </p>
        </div>

        <div className="th-heading-actions">
          <button
            className="th-btn th-btn-light"
            onClick={handlePrint}
            disabled={loading || transactions.length === 0}>
            <span>▤</span> Print
          </button>

          <button
            className="th-btn th-btn-primary"
            onClick={exportCSV}
            disabled={loading || filteredTransactions.length === 0}>
            <span>⇩</span> Export CSV
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="th-summary-grid">
        <div className="th-summary-card">
          <div className="th-summary-top">
            <span>Total Suppliers</span>
            <div className="th-summary-icon blue">♙</div>
          </div>
          <h2>{new Set(filteredTransactions.map((t) => t.supplierId)).size}</h2>
          <small>Suppliers with filtered ledger entries</small>
        </div>

        <div className="th-summary-card">
          <div className="th-summary-top">
            <span>Total Debit</span>
            <div className="th-summary-icon orange">↗</div>
          </div>
          <h2>{money(totalDebit)}</h2>
          <small>Supplier payment entries</small>
        </div>

        <div className="th-summary-card">
          <div className="th-summary-top">
            <span>Total Credit</span>
            <div className="th-summary-icon green">↙</div>
          </div>
          <h2>{money(totalCredit)}</h2>
          <small>Verified supplier invoice entries</small>
        </div>

        <div className="th-summary-card">
          <div className="th-summary-top">
            <span>Net Balance</span>
            <div className="th-summary-icon purple">₹</div>
          </div>
          <h2>{money(closingBalance)}</h2>
          <small>Credit minus debit for filtered entries</small>
        </div>
      </div>

      {/* Ledger Panel */}
      <div className="th-ledger-panel">
        <div className="th-panel-heading">
          <div>
            <h2>Supplier Transactions</h2>
            <p>Detailed record of supplier account movements</p>
          </div>

          <span className="th-record-count">
            {loading ? "Loading..." : `${filteredTransactions.length} Records`}
          </span>
        </div>

        {/* Filters */}
        <div className="th-filter-area">
          <div className="th-search">
            <span>⌕</span>
            <input
              type="text"
              placeholder="Search transaction, supplier or reference..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="th-filter-grid">
            <div className="th-filter-field">
              <label>Supplier</label>
              <select
                value={supplierFilter}
                onChange={(e) => setSupplierFilter(e.target.value)}
                disabled={loading}>
                <option value="All">All Suppliers</option>

                {suppliers.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="th-filter-field">
              <label>Transaction Type</label>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                disabled={loading}>
                <option value="All">All Transactions</option>
                <option value="Supplier Invoice">Supplier Invoice</option>
                <option value="Supplier Payment">Supplier Payment</option>
              </select>
            </div>

            <div className="th-filter-field">
              <label>Journal</label>
              <select
                value={journalFilter}
                onChange={(e) => setJournalFilter(e.target.value)}
                disabled={loading}>
                <option value="All">All Journals</option>
                <option value="Purchase">Purchase</option>
                <option value="Bank">Bank</option>
                <option value="Cash">Cash</option>
              </select>
            </div>

            <div className="th-filter-field">
              <label>From Date</label>
              <input
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(e) => setFromDate(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="th-filter-field">
              <label>To Date</label>
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(e) => setToDate(e.target.value)}
                disabled={loading}
              />
            </div>

            <button
              className="th-reset-btn"
              onClick={resetFilters}
              disabled={loading}>
              ↻ Reset Filters
            </button>
          </div>
        </div>

        {/* Table Heading */}
        <div className="th-table-top">
          <div>
            <h3>Ledger Entries</h3>
            <span>All amounts are displayed in Indian Rupees (INR)</span>
          </div>

          <span className="th-live-label">
            <i></i> Ledger View
          </span>
        </div>

        {/* API Error */}
        {error && (
          <div className="th-empty">
            <strong>Unable to load transactions</strong>
            <p>{error}</p>
            <button onClick={loadTransactions}>Try Again</button>
          </div>
        )}

        {/* Ledger Table */}
        {!error && (
          <div className="th-table-wrap">
            <table className="th-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Transaction ID</th>
                  <th>Partner</th>
                  <th>Reference</th>
                  <th>Journal</th>
                  <th className="th-number">Debit</th>
                  <th className="th-number">Credit</th>
                  <th className="th-number">Balance</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="10" className="th-empty">
                      Loading transaction records...
                    </td>
                  </tr>
                ) : filteredTransactions.length > 0 ? (
                  filteredTransactions.map((item) => (
                    <tr key={item.id}>
                      <td className="th-date">{formatDate(item.date)}</td>

                      <td>
                        <span className="th-transaction-id">
                          {item.transactionId}
                        </span>
                      </td>

                      <td>
                        <div className="th-partner">
                          <div className="th-avatar">
                            {item.supplier.charAt(0).toUpperCase()}
                          </div>

                          <div>
                            <strong>{item.supplier}</strong>
                            <small>ID: {item.supplierId}</small>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span className="th-reference">{item.reference}</span>
                        <small className="th-type-label">{item.type}</small>
                      </td>

                      <td>
                        <span
                          className={`th-journal ${String(
                            item.journal,
                          ).toLowerCase()}`}>
                          {item.journal}
                        </span>
                      </td>

                      <td className="th-number th-debit">
                        {item.debit ? money(item.debit) : "—"}
                      </td>

                      <td className="th-number th-credit">
                        {item.credit ? money(item.credit) : "—"}
                      </td>

                      <td className="th-number th-balance">
                        {money(item.balance)}
                      </td>

                      <td>
                        <span
                          className={`th-status ${
                            item.status === "Completed" ||
                            item.status === "Verified"
                              ? "completed"
                              : "posted"
                          }`}>
                          {item.status}
                        </span>
                      </td>

                      <td>
                        <button
                          className="th-view-btn"
                          onClick={() => openDetails(item)}
                          title="View transaction details">
                          View ↗
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="10" className="th-empty">
                      <div className="th-empty-icon">⌕</div>
                      <strong>No transactions found</strong>
                      <p>
                        No matching records were returned from your database.
                        Try changing your search or filters.
                      </p>
                      <button onClick={resetFilters}>Clear Filters</button>
                    </td>
                  </tr>
                )}
              </tbody>

              {!loading && filteredTransactions.length > 0 && (
                <tfoot>
                  <tr>
                    <td colSpan="5">
                      <strong>Total for filtered entries</strong>
                    </td>

                    <td className="th-number th-debit">
                      <strong>{money(totalDebit)}</strong>
                    </td>

                    <td className="th-number th-credit">
                      <strong>{money(totalCredit)}</strong>
                    </td>

                    <td className="th-number th-balance">
                      <strong>{money(closingBalance)}</strong>
                    </td>

                    <td colSpan="2"></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}

        <div className="th-table-footer">
          <span>
            Showing <strong>{filteredTransactions.length}</strong> of{" "}
            <strong>{transactions.length}</strong> transactions
          </span>

          <span>Amounts shown in INR (₹)</span>
        </div>
      </div>

      {/* Transaction Details Modal */}
      {showDetails && selectedTransaction && (
        <div className="th-modal-overlay" onClick={() => setShowDetails(false)}>
          <div className="th-modal" onClick={(e) => e.stopPropagation()}>
            <div className="th-modal-header">
              <div>
                <span className="th-modal-eyebrow">TRANSACTION DETAILS</span>

                <h2>{selectedTransaction.transactionId}</h2>

                <p>Complete supplier ledger entry information</p>
              </div>

              <button
                className="th-modal-close"
                onClick={() => setShowDetails(false)}>
                ×
              </button>
            </div>

            <div className="th-modal-amount">
              <span>
                {selectedTransaction.type === "Supplier Invoice"
                  ? "Invoice Credit Amount"
                  : "Payment Debit Amount"}
              </span>

              <strong>
                {money(selectedTransaction.credit || selectedTransaction.debit)}
              </strong>

              <small>{selectedTransaction.status}</small>
            </div>

            <div className="th-detail-grid">
              <div>
                <label>Transaction Date</label>
                <strong>{formatDate(selectedTransaction.date)}</strong>
              </div>

              <div>
                <label>Supplier</label>
                <strong>{selectedTransaction.supplier}</strong>
              </div>

              <div>
                <label>Supplier ID</label>
                <strong>{selectedTransaction.supplierId}</strong>
              </div>

              <div>
                <label>Reference Number</label>
                <strong>{selectedTransaction.reference}</strong>
              </div>

              <div>
                <label>Transaction Type</label>
                <strong>{selectedTransaction.type}</strong>
              </div>

              <div>
                <label>Journal</label>
                <strong>{selectedTransaction.journal}</strong>
              </div>

              <div>
                <label>Payment Method</label>
                <strong>{selectedTransaction.method}</strong>
              </div>

              <div>
                <label>Created By</label>
                <strong>{selectedTransaction.createdBy}</strong>
              </div>

              <div>
                <label>Debit</label>
                <strong>{money(selectedTransaction.debit)}</strong>
              </div>

              <div>
                <label>Credit</label>
                <strong>{money(selectedTransaction.credit)}</strong>
              </div>

              <div>
                <label>Running Balance</label>
                <strong>{money(selectedTransaction.balance)}</strong>
              </div>

              <div>
                <label>Status</label>
                <strong>{selectedTransaction.status}</strong>
              </div>
            </div>

            <div className="th-description">
              <label>Description</label>
              <p>{selectedTransaction.description}</p>
            </div>

            <div className="th-modal-footer">
              <button
                className="th-btn th-btn-light"
                onClick={() => setShowDetails(false)}>
                Close
              </button>

              <button className="th-btn th-btn-primary" onClick={handlePrint}>
                Print Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TransactionHistory;


