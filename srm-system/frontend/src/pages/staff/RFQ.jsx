import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Plus,
  X,
  Eye,
  Send,
  FileText,
  MessageSquare,
  CheckCircle2,
  Clock,
  GitCompareArrows,
  Handshake,
  AlertCircle,
  RotateCcw,
  RefreshCw,
  Building2,
  Mail,
  Phone,
  MapPin,
  History,
  IndianRupee,
  ClipboardList,
  Check,
  Ban,
  CalendarDays,
  ChevronRight,
  Activity,
} from "lucide-react";
import "./RFQ.css";

const API = import.meta.env.VITE_API_URL || "https://srm-system-tldk.onrender.com";

const emptyForm = {
  requisitionId: "",
  title: "",
  description: "",
  deadline: "",
  requiredDeliveryDate: "",
  termsConditions: "",
  supplierIds: [],
};

const stages = [
  { name: "Send to Suppliers", icon: Send },
  { name: "Collect Quotes", icon: MessageSquare },
  { name: "Compare", icon: GitCompareArrows },
  { name: "Negotiate", icon: Handshake },
  { name: "Approval", icon: CheckCircle2 },
  { name: "Purchase Order", icon: ClipboardList },
];

const dateOptions = [
  { label: "All Records", value: "all" },
  { label: "Today", value: "today" },
  { label: "Yesterday", value: "yesterday" },
  { label: "Last 7 Days", value: "week" },
  { label: "This Month", value: "month" },
  { label: "Custom Date", value: "custom" },
];

const statusOptions = [
  "Draft",
  "Sent to Suppliers",
  "Collecting Quotes",
  "Quotes Received",
  "Under Comparison",
  "Under Negotiation",
  "Pending Approval",
  "Approved",
  "Rejected",
  "Awarded",
  "Closed",
  "Cancelled",
];

const emptyDetails = {
  rfq: null,
  items: [],
  suppliers: [],
  quotations: [],
  activity: [],
  approval: null,
  purchaseOrder: null,
};

const dateText = (value) => {
  if (!value) return "—";
  const d = new Date(String(value).slice(0, 10) + "T00:00:00");
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("en-IN");
};

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const statusClass = (status = "") => {
  const value = String(status).toLowerCase();
  if (value.includes("reject")) return "rejected";
  if (value.includes("pending")) return "pending";
  if (value.includes("approv") || value.includes("award")) return "approved";
  if (value.includes("quote")) return "quotes";
  if (value.includes("negotiat")) return "negotiation";
  if (value.includes("sent") || value.includes("collect")) return "sent";
  if (value.includes("closed") || value.includes("complete"))
    return "completed";
  return "draft";
};

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.success === false) {
    throw new Error(data.message || `Request failed (${response.status})`);
  }

  return data;
}

function normalizeDetails(data) {
  return {
    rfq: data.rfq || null,
    items: data.items || [],
    suppliers: data.suppliers || [],
    quotations: data.quotations || [],
    activity: data.activity || [],
    approval: data.approval || null,
    purchaseOrder: data.purchaseOrder || null,
  };
}

function RFQ() {
  const [rfqs, setRfqs] = useState([]);
  const [requisitions, setRequisitions] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [lastNegotiationId, setLastNegotiationId] = useState(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [period, setPeriod] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [activeStage, setActiveStage] = useState(0);
  const [stageRecords, setStageRecords] = useState([]);
  const [stageLoading, setStageLoading] = useState(false);

  const [modal, setModal] = useState("");
  const [selected, setSelected] = useState(null);
  const [details, setDetails] = useState(emptyDetails);
  const [supplierDetails, setSupplierDetails] = useState(null);

  const [form, setForm] = useState(emptyForm);
  const [quotationForm, setQuotationForm] = useState({
    rfqSupplierId: "",
    quotationNumber: "",
    quotationDate: "",
    validUntil: "",
    deliveryDays: "",
    warrantyPeriod: "",
    paymentTerms: "",
    remarks: "",
    items: [],
  });

  const [negotiationForm, setNegotiationForm] = useState({
    quotationId: "",
    revisedAmount: "",
    remarks: "",
    status: "In Progress",
  });

  const [recommendationForm, setRecommendationForm] = useState({
    quotationId: "",
    reason: "",
  });

  const [approvalForm, setApprovalForm] = useState({
    approvalId: "",
    approvalStatus: "Approved",
    remarks: "",
  });

  const [historyRecords, setHistoryRecords] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");

  const showNotice = (message, type = "success") => {
    setNotice({ message, type });
  };

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  // ------------------------------------------
  // LOAD RFQ DIRECTORY
  // ------------------------------------------

  const loadRFQs = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({ period });

      if (period === "custom") {
        if (!startDate || !endDate) {
          setRfqs([]);
          setLoading(false);
          return;
        }

        if (startDate > endDate) {
          setError("Start date cannot be after end date.");
          setRfqs([]);
          setLoading(false);
          return;
        }

        params.set("startDate", startDate);
        params.set("endDate", endDate);
      }

      if (statusFilter !== "All") {
        params.set("status", statusFilter);
      }

      if (search.trim()) {
        params.set("search", search.trim());
      }

      const data = await apiRequest(`/api/rfqs?${params.toString()}`);
      setRfqs(data.rfqs || []);
    } catch (err) {
      setError(err.message);
      setRfqs([]);
    } finally {
      setLoading(false);
    }
  }, [period, startDate, endDate, statusFilter, search]);

  useEffect(() => {
    loadRFQs();
  }, [loadRFQs]);

  // ------------------------------------------
  // LOAD APPROVED REQUISITIONS AND SUPPLIERS
  // ------------------------------------------

  const loadCreateData = useCallback(async () => {
    try {
      const [prData, supplierData] = await Promise.all([
        apiRequest("/api/rfqs/approved-requisitions"),
        apiRequest("/api/suppliers"),
      ]);

      setRequisitions(prData.requisitions || []);

      setSuppliers(
        (supplierData.suppliers || []).filter(
          (supplier) =>
            String(supplier.status || "").toLowerCase() === "active",
        ),
      );
    } catch (err) {
      showNotice(err.message, "error");
    }
  }, []);

  useEffect(() => {
    loadCreateData();
  }, [loadCreateData]);

  // ------------------------------------------
  // SUMMARY COUNTS
  // ------------------------------------------

  const totalRFQs = rfqs.length;

  const sentCount = rfqs.filter((r) =>
    [
      "Sent to Suppliers",
      "Collecting Quotes",
      "Quotes Received",
      "Under Comparison",
      "Under Negotiation",
      "Pending Approval",
      "Approved",
      "Awarded",
      "Closed",
    ].includes(r.status),
  ).length;

  const waitingCount = rfqs.reduce(
    (sum, r) => sum + Number(r.awaiting_responses || 0),
    0,
  );

  const totalQuotes = rfqs.reduce(
    (sum, r) => sum + Number(r.quotes_received || 0),
    0,
  );

  // ------------------------------------------
  // LOAD DETAIL FOR ONE RFQ
  // ------------------------------------------

  const fetchRFQDetails = async (rfqId) => {
    const data = await apiRequest(`/api/rfqs/${rfqId}`);
    return normalizeDetails(data);
  };

  const openDetails = async (rfq, stage = 0) => {
    setSelected(rfq);
    setActiveStage(stage);
    setModal("details");
    setDetailLoading(true);
    setDetails(emptyDetails);

    try {
      const result = await fetchRFQDetails(rfq.id);
      setDetails(result);

      if (result.approval) {
        setApprovalForm({
          approvalId: String(result.approval.id || ""),
          approvalStatus: "Approved",
          remarks: "",
        });
      }
    } catch (err) {
      showNotice(err.message, "error");
    } finally {
      setDetailLoading(false);
    }
  };

  const refreshDetails = async () => {
    if (!selected) return;

    try {
      const result = await fetchRFQDetails(selected.id);
      setDetails(result);
      await loadRFQs();
    } catch (err) {
      showNotice(err.message, "error");
    }
  };

  const closeModal = () => {
    setModal("");
    setSelected(null);
    setSupplierDetails(null);
    setError("");
  };

  // ------------------------------------------
  // LOAD DATA FOR WORKFLOW STAGE PANELS
  // ------------------------------------------

  const loadStageRecords = useCallback(async () => {
    if (!rfqs.length) {
      setStageRecords([]);
      return;
    }

    setStageLoading(true);

    try {
      const results = await Promise.all(
        rfqs.map(async (rfq) => {
          try {
            const record = await fetchRFQDetails(rfq.id);
            return { ...record, rfq: record.rfq || rfq };
          } catch {
            return null;
          }
        }),
      );

      setStageRecords(results.filter(Boolean));
    } catch (err) {
      showNotice(err.message, "error");
    } finally {
      setStageLoading(false);
    }
  }, [rfqs]);

  useEffect(() => {
    loadStageRecords();
  }, [loadStageRecords]);

  const stageMatches = (record, index) => {
    const status = String(record.rfq?.status || "").toLowerCase();

    if (index === 0) {
      return record.suppliers.length > 0 && !["draft"].includes(status);
    }

    if (index === 1) {
      return record.quotations.length > 0;
    }

    if (index === 2) {
      return record.quotations.length >= 2;
    }

    if (index === 3) {
      return record.activity.some((item) =>
        String(item.action || "")
          .toLowerCase()
          .includes("negotiat"),
      );
    }

    if (index === 4) {
      return Boolean(record.approval);
    }

    if (index === 5) {
      return Boolean(record.purchaseOrder);
    }

    return false;
  };

  const openWorkflowStage = (index) => {
    setActiveStage(index);
    setShowHistory(false);
    setSelected(null);
    setModal("");
  };

  // ------------------------------------------
  // CREATE RFQ
  // ------------------------------------------

  const openCreate = async () => {
    await loadCreateData();
    setForm(emptyForm);
    setModal("create");
  };

  const toggleSupplier = (id) => {
    setForm((previous) => ({
      ...previous,
      supplierIds: previous.supplierIds.includes(id)
        ? previous.supplierIds.filter((item) => item !== id)
        : [...previous.supplierIds, id],
    }));
  };

  const createRFQ = async (event) => {
    event.preventDefault();

    if (!form.requisitionId || !form.title.trim() || !form.deadline) {
      showNotice("Complete all required RFQ fields.", "error");
      return;
    }

    if (form.supplierIds.length < 2) {
      showNotice("Select at least two active suppliers.", "error");
      return;
    }

    if (
      form.requiredDeliveryDate &&
      form.requiredDeliveryDate < form.deadline
    ) {
      showNotice(
        "Delivery date should not be before the quotation deadline.",
        "error",
      );
      return;
    }

    setSaving(true);

    try {
      const result = await apiRequest("/api/rfqs", {
        method: "POST",
        body: JSON.stringify({
          requisitionId: Number(form.requisitionId),
          title: form.title,
          description: form.description,
          deadline: form.deadline,
          requiredDeliveryDate: form.requiredDeliveryDate || null,
          termsConditions: form.termsConditions,
          supplierIds: form.supplierIds.map(Number),
          createdBy: "Administrator",
        }),
      });

      showNotice(`${result.rfqNumber} created successfully.`);
      closeModal();
      await loadRFQs();
      await loadCreateData();
    } catch (err) {
      showNotice(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  // ------------------------------------------
  // SEND RFQ
  // ------------------------------------------

  const sendRFQ = async () => {
    if (!selected) return;

    setSaving(true);

    try {
      await apiRequest(`/api/rfqs/${selected.id}/send`, {
        method: "POST",
        body: JSON.stringify({ performedBy: "Administrator" }),
      });

      showNotice("RFQ invitations marked as sent.");
      await refreshDetails();
    } catch (err) {
      showNotice(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  // ------------------------------------------
  // SUPPLIER DETAILS
  // ------------------------------------------

  const openSupplier = async (supplierId) => {
    try {
      const data = await apiRequest(`/api/suppliers/${supplierId}`);
      setSupplierDetails(data.supplier);
      setModal("supplier");
    } catch (err) {
      showNotice(err.message, "error");
    }
  };

  // ------------------------------------------
  // QUOTATIONS
  // ------------------------------------------

  const openQuotationForm = () => {
    const items = details.items.map((item) => ({
      rfqItemId: item.id,
      quantity: Number(item.quantity),
      unitPrice: "",
      discountAmount: 0,
      taxRate: 0,
    }));

    setQuotationForm({
      rfqSupplierId: "",
      quotationNumber: "",
      quotationDate: new Date().toISOString().slice(0, 10),
      validUntil: "",
      deliveryDays: "",
      warrantyPeriod: "",
      paymentTerms: "",
      remarks: "",
      items,
    });

    setModal("quotation");
  };

  const saveQuotation = async (event) => {
    event.preventDefault();

    if (!selected || !quotationForm.rfqSupplierId) {
      showNotice("Select the supplier invitation.", "error");
      return;
    }

    if (
      quotationForm.items.some(
        (item) => item.unitPrice === "" || Number(item.unitPrice) < 0,
      )
    ) {
      showNotice("Enter a valid unit price for every item.", "error");
      return;
    }

    setSaving(true);

    try {
      await apiRequest(`/api/rfqs/${selected.id}/quotations`, {
        method: "POST",
        body: JSON.stringify({
          ...quotationForm,
          rfqSupplierId: Number(quotationForm.rfqSupplierId),
          items: quotationForm.items.map((item) => ({
            ...item,
            unitPrice: Number(item.unitPrice),
            quantity: Number(item.quantity),
            rfqItemId: Number(item.rfqItemId),
          })),
        }),
      });

      showNotice("Quotation saved successfully.");
      await refreshDetails();
      setModal("details");
      setActiveStage(1);
    } catch (err) {
      showNotice(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  // ------------------------------------------
  // NEGOTIATION
  // ------------------------------------------

  const saveNegotiation = async (event) => {
    event.preventDefault();

    if (
      !selected ||
      !negotiationForm.quotationId ||
      negotiationForm.revisedAmount === ""
    ) {
      showNotice("Select a quotation and enter the revised amount.", "error");
      return;
    }

    setSaving(true);

    try {
      const result = await apiRequest(`/api/rfqs/${selected.id}/negotiations`, {
        method: "POST",
        body: JSON.stringify({
          ...negotiationForm,
          quotationId: Number(negotiationForm.quotationId),
          revisedAmount: Number(negotiationForm.revisedAmount),
          negotiatedBy: "Administrator",
        }),
      });

      setLastNegotiationId(result.negotiationId || result.id);

      showNotice("Negotiation round saved.");

      showNotice("Negotiation round saved.");
      await refreshDetails();
      setModal("details");
      setActiveStage(3);
    } catch (err) {
      showNotice(err.message, "error");
    } finally {
      setSaving(false);
    }
  };
  // PREVIEW NEGOTIATION PDF
  const previewNegotiationPDF = () => {
    if (!selected || !lastNegotiationId) {
      showNotice("Save a negotiation first.", "error");
      return;
    }

    window.open(
      `${API}/api/rfqs/${selected.id}/negotiations/${lastNegotiationId}/pdf`,
      "_blank",
    );
  };

  // DOWNLOAD NEGOTIATION PDF
  const downloadNegotiationPDF = () => {
    if (!selected || !lastNegotiationId) {
      showNotice("Save a negotiation first.", "error");
      return;
    }

    window.open(
      `${API}/api/rfqs/${selected.id}/negotiations/${lastNegotiationId}/pdf?download=1`,
      "_blank",
    );
  };

  // SEND NEGOTIATION PDF BY EMAIL
  const sendNegotiationEmail = async () => {
    if (!selected || !lastNegotiationId) {
      showNotice("Save a negotiation first.", "error");
      return;
    }

    try {
      setSaving(true);

      const result = await apiRequest(
        `/api/rfqs/${selected.id}/negotiations/${lastNegotiationId}/email`,
        {
          method: "POST",
        },
      );

      showNotice(result.message || "Negotiation PDF sent successfully.");
    } catch (err) {
      showNotice(err.message || "Email sending failed.", "error");
    } finally {
      setSaving(false);
    }
  };
  // ------------------------------------------
  // RECOMMENDATION
  // ------------------------------------------

  const submitRecommendation = async (event) => {
    event.preventDefault();

    if (
      !selected ||
      !recommendationForm.quotationId ||
      !recommendationForm.reason.trim()
    ) {
      showNotice(
        "Select a quotation and enter the recommendation reason.",
        "error",
      );
      return;
    }

    setSaving(true);

    try {
      await apiRequest(`/api/rfqs/${selected.id}/recommendation`, {
        method: "POST",
        body: JSON.stringify({
          ...recommendationForm,
          quotationId: Number(recommendationForm.quotationId),
          submittedBy: "Administrator",
        }),
      });

      showNotice("Recommendation submitted for approval.");
      await refreshDetails();
      setModal("details");
      setActiveStage(4);
    } catch (err) {
      showNotice(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  // ------------------------------------------
  // APPROVAL DECISION
  // ------------------------------------------

  const updateApproval = async (event) => {
    event.preventDefault();

    if (!selected || !approvalForm.approvalId) {
      showNotice("No pending approval record was found.", "error");
      return;
    }

    setSaving(true);

    try {
      await apiRequest(`/api/rfqs/${selected.id}/approval`, {
        method: "PATCH",
        body: JSON.stringify({
          ...approvalForm,
          approvalId: Number(approvalForm.approvalId),
          approvedBy: "Administrator",
        }),
      });

      showNotice("Approval decision saved.");
      await refreshDetails();
      setModal("details");
      setActiveStage(4);
    } catch (err) {
      showNotice(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // GENERATE PURCHASE ORDER
  // ==========================================

  const generatePurchaseOrder = async () => {
    if (!details.approval?.id) {
      showNotice("Approval record not found.", "error");
      return;
    }

    if (details.approval.approval_status !== "Approved") {
      showNotice("Supplier recommendation must be approved first.", "error");
      return;
    }

    setSaving(true);

    try {
      const result = await apiRequest(
        `/api/purchase-orders/from-approved-rfq/${details.approval.id}`,
        {
          method: "POST",
          body: JSON.stringify({}),
        },
      );

      showNotice(result.message || "Purchase Order generated successfully.");

      await refreshDetails();
      setActiveStage(5);
    } catch (err) {
      showNotice(err.message, "error");
    } finally {
      setSaving(false);
    }
  };
  // ------------------------------------------
  // HISTORY
  // ------------------------------------------

  const openHistory = async () => {
    setHistoryLoading(true);
    setShowHistory(true);
    setModal("");

    try {
      const data = await apiRequest("/api/rfqs/history?period=all");
      setHistoryRecords(data.history || []);
    } catch (err) {
      showNotice(err.message, "error");
      setHistoryRecords([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setPeriod("all");
    setStartDate("");
    setEndDate("");
  };

  const filteredRFQs = useMemo(() => rfqs, [rfqs]);

  // ------------------------------------------
  // WORKFLOW RECORDS FOR THE SELECTED STAGE
  // ------------------------------------------

  const visibleStageRecords = stageRecords.filter((record) =>
    stageMatches(record, activeStage),
  );

  // ------------------------------------------
  // RENDER
  // ------------------------------------------

  return (
    <div className="rfq-page">
      {/* HEADER */}
      <motion.header
        className="rfq-header"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}>
        <div className="rfq-brand">
          <div className="rfq-brand-mark">RFQ</div>
          <div>
            <h1>RFQ Management</h1>
            <p>Manage supplier quotation requests and sourcing activities.</p>
          </div>
        </div>

        <div className="rfq-header-actions">
          <button className="rfq-history-btn" onClick={openHistory}>
            <History size={17} /> History
          </button>

          <button className="rfq-create-btn" onClick={openCreate}>
            <Plus size={18} /> Create New RFQ
          </button>
        </div>
      </motion.header>

      {/* WORKFLOW */}
      <section className="rfq-workflow-panel">
        <div className="rfq-workflow-heading">
          <div>
            <span className="rfq-eyebrow">PROCUREMENT PROCESS</span>
            <h2>RFQ Workflow</h2>
          </div>
          <span className="rfq-workflow-caption">
            Select a stage to explore its latest activity
          </span>
        </div>

        <div className="rfq-workflow">
          {stages.map((stage, index) => {
            const Icon = stage.icon;
            const active = activeStage === index;

            return (
              <React.Fragment key={stage.name}>
                <button
                  type="button"
                  className={`rfq-stage ${active ? "selected" : ""}`}
                  onClick={() => openWorkflowStage(index)}
                  title={`View ${stage.name}`}>
                  <span
                    className={`rfq-stage-circle ${active ? "active" : ""}`}>
                    <Icon size={17} />
                  </span>
                  <span>{stage.name}</span>
                </button>

                {index !== stages.length - 1 && (
                  <div className="rfq-stage-line" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </section>

      {/* STAGE ACTIVITY PANEL */}
      <section className="rfq-stage-dashboard">
        <div className="rfq-stage-dashboard-heading">
          <div>
            <span className="rfq-eyebrow">LIVE WORKFLOW ACTIVITY</span>
            <h2>{stages[activeStage].name}</h2>
            <p>Recent records associated with this procurement stage.</p>
          </div>

          <button
            className="rfq-reset-btn"
            onClick={loadStageRecords}
            disabled={stageLoading}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>

        {stageLoading ? (
          <div className="rfq-empty">
            <RefreshCw size={24} className="rfq-spin" />
            <p>Loading workflow activity...</p>
          </div>
        ) : visibleStageRecords.length === 0 ? (
          <div className="rfq-empty">
            <Activity size={30} />
            <h3>No records at this stage</h3>
            <p>
              Records will appear here when RFQs reach this procurement stage.
            </p>
          </div>
        ) : (
          <div className="rfq-stage-record-list">
            {visibleStageRecords.map((record) => {
              const rfq = record.rfq;
              const approval = record.approval;
              const po = record.purchaseOrder;

              return (
                <article className="rfq-stage-record" key={rfq.id}>
                  <div className="rfq-stage-record-main">
                    <div className="rfq-record-topline">
                      <strong>{rfq.rfq_number}</strong>
                      <span
                        className={`rfq-status-badge ${statusClass(rfq.status)}`}>
                        {rfq.status}
                      </span>
                    </div>

                    <h4>{rfq.rfq_title}</h4>

                    <div className="rfq-record-meta">
                      <span>RFQ Date: {dateText(rfq.rfq_date)}</span>
                      <span>Deadline: {dateText(rfq.submission_deadline)}</span>
                    </div>

                    {activeStage === 0 && (
                      <p>
                        {record.suppliers.length} supplier invitations recorded
                      </p>
                    )}

                    {activeStage === 1 && (
                      <p>
                        {record.quotations.length} supplier quotations received
                      </p>
                    )}

                    {activeStage === 2 && (
                      <p>
                        {record.quotations.length} quotations available for
                        comparison
                      </p>
                    )}

                    {activeStage === 3 && (
                      <p>
                        {
                          record.activity.filter((a) =>
                            String(a.action).toLowerCase().includes("negotiat"),
                          ).length
                        }{" "}
                        negotiation activities recorded
                      </p>
                    )}

                    {activeStage === 4 && approval && (
                      <p>
                        Recommended supplier:{" "}
                        <strong>{approval.supplier_name || "—"}</strong>
                        {" · "}
                        {money(approval.quotation_total)}
                      </p>
                    )}

                    {activeStage === 5 && po && (
                      <p>
                        PO: {po.po_number || po.id}
                        {" · "}
                        {po.supplier_name || "Supplier not available"}
                      </p>
                    )}
                  </div>

                  <div className="rfq-stage-record-actions">
                    {activeStage === 4 && approval && (
                      <span
                        className={`rfq-status-badge ${statusClass(approval.approval_status)}`}>
                        {approval.approval_status || "Submitted"}
                      </span>
                    )}

                    {activeStage === 5 && po && (
                      <span className="rfq-approved-tag">
                        <CheckCircle2 size={14} /> Approved
                      </span>
                    )}

                    <button
                      className="rfq-view-btn"
                      onClick={() => openDetails(rfq, activeStage)}>
                      <Eye size={15} /> View Details
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* SUMMARY CARDS */}
      <section className="rfq-summary">
        {[
          {
            label: "Total RFQs",
            value: totalRFQs,
            icon: FileText,
            color: "blue",
          },
          {
            label: "Sent to Suppliers",
            value: sentCount,
            icon: Send,
            color: "green",
          },
          {
            label: "Awaiting Responses",
            value: waitingCount,
            icon: Clock,
            color: "amber",
          },
          {
            label: "Quotes Received",
            value: totalQuotes,
            icon: MessageSquare,
            color: "purple",
          },
        ].map((card, index) => {
          const Icon = card.icon;

          return (
            <motion.div
              className="rfq-summary-card"
              key={card.label}
              animate={{ y: [0, -4, 0] }}
              transition={{ duration: 4 + index * 0.2, repeat: Infinity }}>
              <span className={`rfq-summary-icon ${card.color}`}>
                <Icon />
              </span>
              <div>
                <small>{card.label}</small>
                <h3>{card.value}</h3>
              </div>
            </motion.div>
          );
        })}
      </section>

      {/* DIRECTORY */}
      <section className="rfq-directory">
        <div className="rfq-directory-heading">
          <div>
            <h2>RFQ Directory</h2>
            <p>Track quotation requests, suppliers and sourcing progress.</p>
          </div>
          <span className="rfq-record-count">
            {filteredRFQs.length} Records
          </span>
        </div>

        <div className="rfq-toolbar">
          <div className="rfq-search">
            <Search size={18} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search RFQ, title, PR number..."
            />
            {search && (
              <button onClick={() => setSearch("")}>
                <X size={15} />
              </button>
            )}
          </div>

          <select
            className="rfq-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Statuses</option>
            {statusOptions.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <button className="rfq-reset-btn" onClick={resetFilters}>
            <RotateCcw size={15} /> Reset
          </button>

          <button className="rfq-reset-btn" onClick={loadRFQs}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>

        {/* SINGLE DATE FILTER BAR */}
        <div className="rfq-date-filter">
          {dateOptions.map((option) => (
            <button
              key={option.value}
              className={period === option.value ? "active" : ""}
              onClick={() => setPeriod(option.value)}>
              {option.label}
            </button>
          ))}

          {period === "custom" && (
            <div className="rfq-custom-dates">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <span>to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
              <button onClick={loadRFQs}>Apply</button>
            </div>
          )}
        </div>

        {error && (
          <div className="rfq-form-error">
            <AlertCircle size={16} /> {error}
          </div>
        )}

        <div className="rfq-table-wrap">
          <table className="rfq-table">
            <thead>
              <tr>
                <th>RFQ ID</th>
                <th>RFQ Title</th>
                <th>PR Number</th>
                <th>Status</th>
                <th>Suppliers</th>
                <th>Quotes</th>
                <th>Deadline</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredRFQs.map((rfq, index) => (
                <motion.tr
                  key={rfq.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.02 }}>
                  <td className="rfq-id-cell">{rfq.rfq_number}</td>

                  <td>
                    <div className="rfq-category-cell">
                      <span className="rfq-category-icon">
                        <FileText size={16} />
                      </span>
                      <span>{rfq.rfq_title}</span>
                    </div>
                  </td>

                  <td>{rfq.pr_number || "—"}</td>

                  <td>
                    <span
                      className={`rfq-status-badge ${statusClass(rfq.status)}`}>
                      {rfq.status}
                    </span>
                  </td>

                  <td>{rfq.suppliers_invited || 0}</td>

                  <td>
                    <span className="rfq-quotes-number">
                      {rfq.quotes_received || 0}
                    </span>
                    <span className="rfq-quotes-total">
                      {" "}
                      / {rfq.suppliers_invited || 0}
                    </span>
                  </td>

                  <td>{dateText(rfq.submission_deadline)}</td>

                  <td>
                    <div className="rfq-row-actions">
                      <button
                        title="View RFQ details"
                        onClick={() => openDetails(rfq)}>
                        <Eye size={15} />
                      </button>
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>

          {loading && (
            <div className="rfq-empty">
              <RefreshCw size={25} className="rfq-spin" />
              <p>Loading RFQ records...</p>
            </div>
          )}

          {!loading && filteredRFQs.length === 0 && (
            <div className="rfq-empty">
              <FileText size={35} />
              <h3>No RFQs found</h3>
              <p>Create an RFQ from an approved purchase requisition.</p>
              <button onClick={openCreate}>Create New RFQ</button>
            </div>
          )}
        </div>
      </section>

      {/* HISTORY PANEL */}
      <AnimatePresence>
        {showHistory && (
          <motion.section
            className="rfq-history-panel"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}>
            <div className="rfq-stage-dashboard-heading">
              <div>
                <span className="rfq-eyebrow">PROCUREMENT AUDIT TRAIL</span>
                <h2>Complete RFQ History</h2>
                <p>Recorded activities across RFQ operations.</p>
              </div>

              <button
                className="rfq-reset-btn"
                onClick={() => setShowHistory(false)}>
                <X size={15} /> Close
              </button>
            </div>

            {historyLoading ? (
              <div className="rfq-empty">Loading history...</div>
            ) : historyRecords.length === 0 ? (
              <div className="rfq-empty">
                <History size={30} />
                <h3>No history records</h3>
                <p>Recorded RFQ activities will appear here.</p>
              </div>
            ) : (
              <div className="rfq-history-list">
                {historyRecords.map((item) => (
                  <div className="rfq-activity-row" key={item.id}>
                    <span className="rfq-activity-dot" />
                    <div>
                      <strong>{item.action}</strong>
                      <p>{item.description}</p>
                      <small>
                        {item.rfq_number} · {item.performed_by} ·{" "}
                        {new Date(item.created_at).toLocaleString("en-IN")}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* NOTIFICATION */}
      <AnimatePresence>
        {notice && (
          <motion.div
            className={`rfq-toast ${notice.type === "error" ? "error" : ""}`}
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}>
            {notice.type === "error" ? (
              <AlertCircle size={18} />
            ) : (
              <CheckCircle2 size={18} />
            )}
            <span>{notice.message}</span>
            <button onClick={() => setNotice(null)}>
              <X size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODALS */}
      <AnimatePresence>
        {modal && (
          <motion.div
            className="rfq-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}>
            <motion.div
              className="rfq-modal"
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.96 }}>
              <div className="rfq-modal-header">
                <div>
                  <span>PROCUREMENT / RFQ MANAGEMENT</span>
                  <h2>
                    {modal === "create"
                      ? "Create New RFQ"
                      : modal === "supplier"
                        ? "Supplier Details"
                        : modal === "quotation"
                          ? "Record Supplier Quotation"
                          : "RFQ Process Details"}
                  </h2>
                </div>
                <button onClick={closeModal}>
                  <X />
                </button>
              </div>

              {/* CREATE RFQ FORM */}
              {modal === "create" && (
                <form onSubmit={createRFQ}>
                  <div className="rfq-form-grid">
                    <label className="rfq-form-full">
                      Approved Purchase Requisition *
                      <select
                        value={form.requisitionId}
                        onChange={(e) => {
                          const pr = requisitions.find(
                            (item) => String(item.id) === e.target.value,
                          );

                          setForm((prev) => ({
                            ...prev,
                            requisitionId: e.target.value,
                            title: pr?.items?.[0]?.item_name || "",
                            description: pr?.purpose || "",
                          }));
                        }}
                        required>
                        <option value="">Select approved PR</option>
                        {requisitions.map((pr) => (
                          <option key={pr.id} value={pr.id}>
                            {pr.pr_number} — {pr.department} — {pr.requested_by}
                          </option>
                        ))}
                      </select>
                      {requisitions.length === 0 && (
                        <small>
                          No eligible approved requisitions were returned by the
                          server.
                        </small>
                      )}
                    </label>

                    {form.requisitionId && (
                      <div className="rfq-form-full rfq-pr-preview">
                        <strong>Items from selected PR</strong>
                        {requisitions
                          .find((pr) => String(pr.id) === form.requisitionId)
                          ?.items?.map((item) => (
                            <div key={item.id}>
                              {item.item_name} — {item.quantity} {item.unit}
                            </div>
                          ))}
                      </div>
                    )}

                    <label className="rfq-form-full">
                      RFQ Title *
                      <input
                        value={form.title}
                        onChange={(e) =>
                          setForm({ ...form, title: e.target.value })
                        }
                        placeholder="Enter RFQ title"
                        required
                      />
                    </label>

                    <label className="rfq-form-full">
                      Description
                      <textarea
                        rows="3"
                        value={form.description}
                        onChange={(e) =>
                          setForm({ ...form, description: e.target.value })
                        }
                        placeholder="Describe the purchasing requirements"
                      />
                    </label>

                    <label>
                      Quotation Deadline *
                      <input
                        type="date"
                        min={new Date().toISOString().slice(0, 10)}
                        value={form.deadline}
                        onChange={(e) =>
                          setForm({ ...form, deadline: e.target.value })
                        }
                        required
                      />
                    </label>

                    <label>
                      Required Delivery Date
                      <input
                        type="date"
                        value={form.requiredDeliveryDate}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            requiredDeliveryDate: e.target.value,
                          })
                        }
                      />
                    </label>

                    <label className="rfq-form-full">
                      Select Active Suppliers *{" "}
                      <small>(Choose at least two)</small>
                      <div className="rfq-supplier-options">
                        {suppliers.map((supplier) => (
                          <label
                            className="rfq-supplier-option"
                            key={supplier.id}>
                            <input
                              type="checkbox"
                              checked={form.supplierIds.includes(supplier.id)}
                              onChange={() => toggleSupplier(supplier.id)}
                            />
                            <span>
                              <strong>{supplier.supplier_code}</strong> —{" "}
                              {supplier.supplier_name}
                            </span>
                          </label>
                        ))}
                      </div>
                    </label>

                    <label className="rfq-form-full">
                      Terms and Conditions
                      <textarea
                        rows="3"
                        value={form.termsConditions}
                        onChange={(e) =>
                          setForm({ ...form, termsConditions: e.target.value })
                        }
                      />
                    </label>
                  </div>

                  <div className="rfq-modal-actions">
                    <button type="button" onClick={closeModal}>
                      Cancel
                    </button>
                    <button
                      className="rfq-modal-primary"
                      type="submit"
                      disabled={saving}>
                      {saving ? "Creating..." : "Create RFQ"}
                    </button>
                  </div>
                </form>
              )}

              {/* SUPPLIER DETAILS */}
              {modal === "supplier" && supplierDetails && (
                <div className="rfq-process-content">
                  <h3>
                    <Building2 size={18} /> Supplier Information
                  </h3>
                  <div className="rfq-detail-grid">
                    <div>
                      <small>Supplier Name</small>
                      <strong>{supplierDetails.supplier_name || "—"}</strong>
                    </div>
                    <div>
                      <small>Supplier Code</small>
                      <strong>{supplierDetails.supplier_code || "—"}</strong>
                    </div>
                    <div>
                      <small>Company</small>
                      <strong>{supplierDetails.company_name || "—"}</strong>
                    </div>
                    <div>
                      <small>Contact Person</small>
                      <strong>{supplierDetails.contact_person || "—"}</strong>
                    </div>
                    <div>
                      <small>Email</small>
                      <strong>
                        <Mail size={14} /> {supplierDetails.email || "—"}
                      </strong>
                    </div>
                    <div>
                      <small>Phone</small>
                      <strong>
                        <Phone size={14} /> {supplierDetails.phone || "—"}
                      </strong>
                    </div>
                    <div>
                      <small>Address</small>
                      <strong>
                        <MapPin size={14} /> {supplierDetails.address || "—"}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {/* QUOTATION FORM */}
              {modal === "quotation" && selected && (
                <form onSubmit={saveQuotation}>
                  <div className="rfq-form-grid">
                    <label className="rfq-form-full">
                      Supplier Invitation *
                      <select
                        value={quotationForm.rfqSupplierId}
                        onChange={(e) =>
                          setQuotationForm({
                            ...quotationForm,
                            rfqSupplierId: e.target.value,
                          })
                        }
                        required>
                        <option value="">Select invited supplier</option>
                        {details.suppliers.map((supplier) => (
                          <option key={supplier.id} value={supplier.id}>
                            {supplier.supplier_code} — {supplier.supplier_name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Quotation Number
                      <input
                        value={quotationForm.quotationNumber}
                        onChange={(e) =>
                          setQuotationForm({
                            ...quotationForm,
                            quotationNumber: e.target.value,
                          })
                        }
                      />
                    </label>

                    <label>
                      Quotation Date
                      <input
                        type="date"
                        value={quotationForm.quotationDate}
                        onChange={(e) =>
                          setQuotationForm({
                            ...quotationForm,
                            quotationDate: e.target.value,
                          })
                        }
                      />
                    </label>

                    <label>
                      Valid Until
                      <input
                        type="date"
                        value={quotationForm.validUntil}
                        onChange={(e) =>
                          setQuotationForm({
                            ...quotationForm,
                            validUntil: e.target.value,
                          })
                        }
                      />
                    </label>

                    <label>
                      Delivery Days
                      <input
                        type="number"
                        min="0"
                        value={quotationForm.deliveryDays}
                        onChange={(e) =>
                          setQuotationForm({
                            ...quotationForm,
                            deliveryDays: e.target.value,
                          })
                        }
                      />
                    </label>

                    <label>
                      Warranty Period
                      <input
                        value={quotationForm.warrantyPeriod}
                        onChange={(e) =>
                          setQuotationForm({
                            ...quotationForm,
                            warrantyPeriod: e.target.value,
                          })
                        }
                      />
                    </label>

                    <label>
                      Payment Terms
                      <input
                        value={quotationForm.paymentTerms}
                        onChange={(e) =>
                          setQuotationForm({
                            ...quotationForm,
                            paymentTerms: e.target.value,
                          })
                        }
                      />
                    </label>

                    <div className="rfq-form-full">
                      <h4>Quotation Item Prices</h4>
                      {quotationForm.items.map((item, index) => {
                        const rfqItem = details.items.find(
                          (row) => Number(row.id) === Number(item.rfqItemId),
                        );

                        return (
                          <div className="rfq-quote-item" key={item.rfqItemId}>
                            <strong>{rfqItem?.item_name || "RFQ Item"}</strong>
                            <small>
                              Quantity: {item.quantity} {rfqItem?.unit || ""}
                            </small>
                            <label>
                              Unit Price *
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.unitPrice}
                                onChange={(e) =>
                                  setQuotationForm((prev) => ({
                                    ...prev,
                                    items: prev.items.map((row, i) =>
                                      i === index
                                        ? { ...row, unitPrice: e.target.value }
                                        : row,
                                    ),
                                  }))
                                }
                                required
                              />
                            </label>
                          </div>
                        );
                      })}
                    </div>

                    <label className="rfq-form-full">
                      Remarks
                      <textarea
                        value={quotationForm.remarks}
                        onChange={(e) =>
                          setQuotationForm({
                            ...quotationForm,
                            remarks: e.target.value,
                          })
                        }
                      />
                    </label>
                  </div>

                  <div className="rfq-modal-actions">
                    <button type="button" onClick={() => setModal("details")}>
                      Cancel
                    </button>
                    <button
                      className="rfq-modal-primary"
                      type="submit"
                      disabled={saving}>
                      {saving ? "Saving..." : "Save Quotation"}
                    </button>
                  </div>
                </form>
              )}

              {/* RFQ DETAILS */}
              {modal === "details" && (
                <div className="rfq-details-body">
                  {detailLoading ? (
                    <div className="rfq-empty">
                      <RefreshCw size={25} className="rfq-spin" />
                      <p>Loading RFQ details...</p>
                    </div>
                  ) : (
                    <>
                      <div className="rfq-detail-summary">
                        <div>
                          <small>RFQ Number</small>
                          <strong>
                            {details.rfq?.rfq_number || selected?.rfq_number}
                          </strong>
                        </div>
                        <div>
                          <small>RFQ Status</small>
                          <span
                            className={`rfq-status-badge ${statusClass(details.rfq?.status)}`}>
                            {details.rfq?.status || "—"}
                          </span>
                        </div>
                        <div>
                          <small>Quotation Deadline</small>
                          <strong>
                            {dateText(details.rfq?.submission_deadline)}
                          </strong>
                        </div>
                      </div>

                      <div className="rfq-modal-stage-tabs">
                        {stages.map((stage, index) => {
                          const Icon = stage.icon;
                          return (
                            <button
                              key={stage.name}
                              className={activeStage === index ? "active" : ""}
                              onClick={() => setActiveStage(index)}>
                              <Icon size={15} />
                              {stage.name}
                            </button>
                          );
                        })}
                      </div>

                      {/* SEND TO SUPPLIERS */}
                      {activeStage === 0 && (
                        <div className="rfq-process-content">
                          <h3>
                            <Send size={17} /> Supplier Invitations
                          </h3>
                          <p>
                            Suppliers invited to submit quotations for this RFQ.
                          </p>

                          {details.suppliers.map((supplier) => (
                            <div className="rfq-process-row" key={supplier.id}>
                              <div>
                                <strong>{supplier.supplier_name}</strong>
                                <small>
                                  {supplier.supplier_code} ·{" "}
                                  {supplier.email || "No email"}
                                </small>
                              </div>
                              <div className="rfq-row-actions">
                                <span
                                  className={`rfq-status-badge ${statusClass(supplier.invitation_status)}`}>
                                  {supplier.invitation_status}
                                </span>
                                <button
                                  onClick={() =>
                                    openSupplier(supplier.supplier_id)
                                  }>
                                  <Eye size={14} />
                                </button>
                              </div>
                            </div>
                          ))}

                          <button
                            className="rfq-modal-primary"
                            onClick={sendRFQ}
                            disabled={
                              saving || details.rfq?.status !== "Draft"
                            }>
                            <Send size={15} />
                            {saving ? "Sending..." : "Mark RFQ as Sent"}
                          </button>
                        </div>
                      )}

                      {/* COLLECT QUOTES */}
                      {activeStage === 1 && (
                        <div className="rfq-process-content">
                          <div className="rfq-section-title-row">
                            <div>
                              <h3>
                                <MessageSquare size={17} /> Supplier Quotations
                              </h3>
                              <p>
                                Record and review supplier quotation responses.
                              </p>
                            </div>
                            <button
                              className="rfq-modal-primary"
                              onClick={openQuotationForm}
                              disabled={!details.items.length}>
                              <Plus size={15} /> Add Quotation
                            </button>
                          </div>

                          {details.quotations.length === 0 ? (
                            <div className="rfq-empty">
                              <MessageSquare size={28} />
                              <p>No supplier quotations received yet.</p>
                            </div>
                          ) : (
                            <div className="rfq-table-wrap">
                              <table className="rfq-table">
                                <thead>
                                  <tr>
                                    <th>Supplier</th>
                                    <th>Quotation</th>
                                    <th>Total</th>
                                    <th>Delivery</th>
                                    <th>Valid Until</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {details.quotations.map((quote) => (
                                    <tr key={quote.id}>
                                      <td>{quote.supplier_name}</td>
                                      <td>{quote.quotation_number || "—"}</td>
                                      <td>{money(quote.grand_total)}</td>
                                      <td>
                                        {quote.delivery_days
                                          ? `${quote.delivery_days} days`
                                          : "—"}
                                      </td>
                                      <td>{dateText(quote.valid_until)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}

                      {/* COMPARE */}
                      {activeStage === 2 && (
                        <div className="rfq-process-content">
                          <h3>
                            <GitCompareArrows size={17} /> Quotation Comparison
                          </h3>
                          <p>
                            Compare supplier quotations, price and delivery
                            terms.
                          </p>

                          {details.quotations.length < 2 ? (
                            <div className="rfq-empty">
                              <GitCompareArrows size={28} />
                              <p>
                                At least two quotations are required for
                                comparison.
                              </p>
                            </div>
                          ) : (
                            <div className="rfq-table-wrap">
                              <table className="rfq-table">
                                <thead>
                                  <tr>
                                    <th>Supplier</th>
                                    <th>Quotation No.</th>
                                    <th>Grand Total</th>
                                    <th>Delivery Days</th>
                                    <th>Valid Until</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {[...details.quotations]
                                    .sort(
                                      (a, b) =>
                                        Number(a.grand_total || 0) -
                                        Number(b.grand_total || 0),
                                    )
                                    .map((quote, index) => (
                                      <tr key={quote.id}>
                                        <td>{quote.supplier_name}</td>
                                        <td>{quote.quotation_number || "—"}</td>
                                        <td>
                                          <strong>
                                            {money(quote.grand_total)}
                                          </strong>
                                          {index === 0 && (
                                            <span className="rfq-best-price">
                                              {" "}
                                              Lowest
                                            </span>
                                          )}
                                        </td>
                                        <td>{quote.delivery_days || "—"}</td>
                                        <td>{dateText(quote.valid_until)}</td>
                                      </tr>
                                    ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}

                      {/* NEGOTIATE */}
                      {activeStage === 3 && (
                        <div className="rfq-process-content">
                          <h3>
                            <Handshake size={17} /> Negotiation
                          </h3>
                          <p>
                            Record supplier revised offers and negotiation
                            rounds.
                          </p>

                          <form
                            onSubmit={saveNegotiation}
                            className="rfq-inline-form">
                            <label>
                              Quotation
                              <select
                                value={negotiationForm.quotationId}
                                onChange={(e) =>
                                  setNegotiationForm({
                                    ...negotiationForm,
                                    quotationId: e.target.value,
                                  })
                                }
                                required>
                                <option value="">Select quotation</option>
                                {details.quotations.map((q) => (
                                  <option key={q.id} value={q.id}>
                                    {q.supplier_name} — {money(q.grand_total)}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label>
                              Revised Amount
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={negotiationForm.revisedAmount}
                                onChange={(e) =>
                                  setNegotiationForm({
                                    ...negotiationForm,
                                    revisedAmount: e.target.value,
                                  })
                                }
                                required
                              />
                            </label>

                            <label>
                              Negotiation Status
                              <select
                                value={negotiationForm.status}
                                onChange={(e) =>
                                  setNegotiationForm({
                                    ...negotiationForm,
                                    status: e.target.value,
                                  })
                                }>
                                <option>In Progress</option>
                                <option>Offer Received</option>
                                <option>Accepted</option>
                                <option>Rejected</option>
                              </select>
                            </label>

                            <label className="rfq-form-full">
                              Remarks
                              <textarea
                                value={negotiationForm.remarks}
                                onChange={(e) =>
                                  setNegotiationForm({
                                    ...negotiationForm,
                                    remarks: e.target.value,
                                  })
                                }
                              />
                            </label>

                            <button
                              className="rfq-modal-primary"
                              type="submit"
                              disabled={saving}>
                              Save Negotiation
                            </button>
                            {lastNegotiationId && (
                              <div className="rfq-negotiation-document-actions">
                                <button
                                  type="button"
                                  onClick={previewNegotiationPDF}>
                                  <Eye size={15} />
                                  Preview PDF
                                </button>

                                <button
                                  type="button"
                                  onClick={downloadNegotiationPDF}>
                                  <FileText size={15} />
                                  Download PDF
                                </button>

                                <button
                                  type="button"
                                  onClick={sendNegotiationEmail}
                                  disabled={saving}>
                                  <Mail size={15} />
                                  {saving ? "Sending..." : "Email Supplier"}
                                </button>
                              </div>
                            )}
                          </form>

                          <h4>Recorded Negotiation Activity</h4>
                          {details.activity
                            .filter((a) =>
                              String(a.action || "")
                                .toLowerCase()
                                .includes("negotiat"),
                            )
                            .map((activity) => (
                              <div
                                className="rfq-activity-row"
                                key={activity.id}>
                                <span className="rfq-activity-dot" />
                                <div>
                                  <strong>{activity.action}</strong>
                                  <p>{activity.description}</p>
                                  <small>
                                    {activity.performed_by} ·{" "}
                                    {new Date(
                                      activity.created_at,
                                    ).toLocaleString("en-IN")}
                                  </small>
                                </div>
                              </div>
                            ))}
                        </div>
                      )}

                      {/* APPROVAL */}
                      {activeStage === 4 && (
                        <div className="rfq-process-content">
                          <h3>
                            <CheckCircle2 size={17} /> Supplier Recommendation &
                            Approval
                          </h3>

                          {details.approval ? (
                            <div className="rfq-approval-card">
                              <div className="rfq-section-title-row">
                                <div>
                                  <h4>Submitted Recommendation</h4>
                                  <p>
                                    {details.approval.recommendation_reason ||
                                      "No reason recorded."}
                                  </p>
                                </div>
                                <span
                                  className={`rfq-status-badge ${statusClass(details.approval.approval_status)}`}>
                                  {details.approval.approval_status ||
                                    "Pending"}
                                </span>
                              </div>

                              <div className="rfq-detail-grid">
                                <div>
                                  <small>Recommended Supplier</small>
                                  <strong>
                                    {details.approval.supplier_name || "—"}
                                  </strong>
                                </div>
                                <div>
                                  <small>Supplier Code</small>
                                  <strong>
                                    {details.approval.supplier_code || "—"}
                                  </strong>
                                </div>
                                <div>
                                  <small>Quotation Number</small>
                                  <strong>
                                    {details.approval.quotation_number || "—"}
                                  </strong>
                                </div>
                                <div>
                                  <small>Quotation Amount</small>
                                  <strong>
                                    {money(details.approval.quotation_total)}
                                  </strong>
                                </div>
                                <div>
                                  <small>Submitted By</small>
                                  <strong>
                                    {details.approval.submitted_by || "—"}
                                  </strong>
                                </div>
                                <div>
                                  <small>Submitted At</small>
                                  <strong>
                                    {details.approval.submitted_at
                                      ? new Date(
                                          details.approval.submitted_at,
                                        ).toLocaleString("en-IN")
                                      : "—"}
                                  </strong>
                                </div>
                                <div>
                                  <small>Approved By</small>
                                  <strong>
                                    {details.approval.approved_by || "—"}
                                  </strong>
                                </div>
                                <div>
                                  <small>Approval Remarks</small>
                                  <strong>
                                    {details.approval.approval_remarks || "—"}
                                  </strong>
                                </div>
                              </div>

                              {details.approval.approval_status ===
                                "Pending" && (
                                <form
                                  onSubmit={updateApproval}
                                  className="rfq-inline-form">
                                  <input
                                    type="hidden"
                                    value={approvalForm.approvalId}
                                  />

                                  <label>
                                    Decision
                                    <select
                                      value={approvalForm.approvalStatus}
                                      onChange={(e) =>
                                        setApprovalForm({
                                          ...approvalForm,
                                          approvalStatus: e.target.value,
                                          approvalId: String(
                                            details.approval.id,
                                          ),
                                        })
                                      }>
                                      <option value="Approved">Approve</option>
                                      <option value="Rejected">Reject</option>
                                    </select>
                                  </label>

                                  <label>
                                    Remarks
                                    <textarea
                                      value={approvalForm.remarks}
                                      onChange={(e) =>
                                        setApprovalForm({
                                          ...approvalForm,
                                          remarks: e.target.value,
                                          approvalId: String(
                                            details.approval.id,
                                          ),
                                        })
                                      }
                                    />
                                  </label>

                                  <button
                                    className="rfq-modal-primary"
                                    type="submit"
                                    disabled={saving}
                                    onClick={() =>
                                      setApprovalForm((prev) => ({
                                        ...prev,
                                        approvalId: String(details.approval.id),
                                      }))
                                    }>
                                    {saving ? "Saving..." : "Submit Decision"}
                                  </button>
                                </form>
                              )}
                            </div>
                          ) : (
                            <>
                              <div className="rfq-empty">
                                <Clock size={28} />
                                <h3>No recommendation submitted</h3>
                                <p>
                                  Compare supplier quotations and submit a
                                  recommendation first.
                                </p>
                              </div>

                              <form
                                onSubmit={submitRecommendation}
                                className="rfq-inline-form">
                                <label>
                                  Recommended Quotation
                                  <select
                                    value={recommendationForm.quotationId}
                                    onChange={(e) =>
                                      setRecommendationForm({
                                        ...recommendationForm,
                                        quotationId: e.target.value,
                                      })
                                    }
                                    required>
                                    <option value="">Select quotation</option>
                                    {details.quotations.map((q) => (
                                      <option key={q.id} value={q.id}>
                                        {q.supplier_name} —{" "}
                                        {money(q.grand_total)}
                                      </option>
                                    ))}
                                  </select>
                                </label>

                                <label>
                                  Recommendation Reason
                                  <textarea
                                    value={recommendationForm.reason}
                                    onChange={(e) =>
                                      setRecommendationForm({
                                        ...recommendationForm,
                                        reason: e.target.value,
                                      })
                                    }
                                    required
                                  />
                                </label>

                                <button
                                  className="rfq-modal-primary"
                                  type="submit"
                                  disabled={
                                    saving || details.quotations.length === 0
                                  }>
                                  Submit for Approval
                                </button>
                              </form>
                            </>
                          )}
                        </div>
                      )}

                      {/* PURCHASE ORDER */}
                      {/* PURCHASE ORDER */}
                      {activeStage === 5 && (
                        <div className="rfq-process-content">
                          <h3>
                            <ClipboardList size={17} /> Final Purchase Order
                          </h3>

                          {details.purchaseOrder ? (
                            <>
                              <span className="rfq-approved-tag">
                                <CheckCircle2 size={15} /> PO Generated
                              </span>

                              <div className="rfq-detail-grid">
                                <div>
                                  <small>PO Number</small>
                                  <strong>
                                    {details.purchaseOrder.po_number ||
                                      details.purchaseOrder.id}
                                  </strong>
                                </div>

                                <div>
                                  <small>Supplier</small>
                                  <strong>
                                    {details.purchaseOrder.supplier_name || "—"}
                                  </strong>
                                </div>

                                <div>
                                  <small>Order Amount</small>
                                  <strong>
                                    {money(details.purchaseOrder.grand_total)}
                                  </strong>
                                </div>

                                <div>
                                  <small>PO Status</small>
                                  <strong>
                                    {details.purchaseOrder.order_status ||
                                      "Draft"}
                                  </strong>
                                </div>

                                <div>
                                  <small>Order Date</small>
                                  <strong>
                                    {dateText(details.purchaseOrder.order_date)}
                                  </strong>
                                </div>

                                <div>
                                  <small>Expected Delivery</small>
                                  <strong>
                                    {dateText(
                                      details.purchaseOrder
                                        .expected_delivery_date,
                                    )}
                                  </strong>
                                </div>
                              </div>

                              <h4>Purchase Order Items</h4>

                              <div className="rfq-table-wrap">
                                <table className="rfq-table">
                                  <thead>
                                    <tr>
                                      <th>Product</th>
                                      <th>Quantity</th>
                                      <th>Unit</th>
                                      <th>Unit Price</th>
                                      <th>Total</th>
                                    </tr>
                                  </thead>

                                  <tbody>
                                    {(details.purchaseOrder.items || []).map(
                                      (item) => (
                                        <tr key={item.id}>
                                          <td>{item.item_name}</td>
                                          <td>{item.quantity}</td>
                                          <td>{item.unit || "—"}</td>
                                          <td>{money(item.unit_price)}</td>
                                          <td>{money(item.total_price)}</td>
                                        </tr>
                                      ),
                                    )}
                                  </tbody>
                                </table>
                              </div>
                            </>
                          ) : (
                            <div className="rfq-empty">
                              <ClipboardList size={30} />

                              <h3>Purchase Order Not Generated</h3>

                              {details.approval ? (
                                <>
                                  <p>
                                    Supplier recommendation status:{" "}
                                    <strong>
                                      {details.approval.approval_status}
                                    </strong>
                                  </p>

                                  {details.approval.approval_status ===
                                  "Approved" ? (
                                    <button
                                      className="rfq-modal-primary"
                                      onClick={generatePurchaseOrder}
                                      disabled={saving}>
                                      <ClipboardList size={16} />
                                      {saving
                                        ? "Generating PO..."
                                        : "Generate Purchase Order"}
                                    </button>
                                  ) : (
                                    <p>
                                      Purchase Order generation is available
                                      only after administrator approval.
                                    </p>
                                  )}
                                </>
                              ) : (
                                <p>
                                  Submit a supplier recommendation and complete
                                  administrator approval before generating a
                                  Purchase Order.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                      {/* COMPLETE RFQ ACTIVITY */}
                      <div className="rfq-process-content">
                        <h3>
                          <History size={17} /> RFQ Activity History
                        </h3>

                        {details.activity.length === 0 ? (
                          <p>No activity recorded yet.</p>
                        ) : (
                          details.activity.map((activity) => (
                            <div className="rfq-activity-row" key={activity.id}>
                              <span className="rfq-activity-dot" />
                              <div>
                                <strong>{activity.action}</strong>
                                <p>{activity.description}</p>
                                <small>
                                  {activity.performed_by} ·{" "}
                                  {new Date(activity.created_at).toLocaleString(
                                    "en-IN",
                                  )}
                                </small>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </>
                  )}

                  <div className="rfq-modal-actions">
                    <button onClick={closeModal}>Close</button>
                    <button onClick={refreshDetails}>
                      <RefreshCw size={15} /> Refresh Details
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default RFQ;


