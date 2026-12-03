import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import dayjs from "dayjs";
import {
  Pencil,
  Ban,
  FileText,
  FileSpreadsheet,
  MinusCircle,
  X,
  AlertCircle,
  Info,
} from "lucide-react";
import TopHeader from "@/components/TopHeader";
import IconSidebar from "@/components/IconSidebar";
import SelectField from "@/components/fields/SelectField";
import DateField from "@/components/fields/DateField";
import SearchableSelect from "@/components/fields/SearchableSelect";
import ComboBoxField from "@/components/fields/ComboBoxField";
import { ITEM_STATUSES, itemStatusClass } from "@/pages/ProcurementItems";
import { useAuth } from "@/context/AuthContext";
import { formatID, parseNumeric, currencyPrefix, computeTotals, lineAmount, urgencyFromDueDate } from "@/lib/format";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const DEFAULT_VAT = "11";
const DEFAULT_WHT = "2";

let lineKeyCounter = 1000;
const newKey = () => `edit-line-${lineKeyCounter++}`;

const urgencyClass = (level) => {
  const l = (level || "").toLowerCase();
  if (l === "low") return "urgency-badge low";
  if (l === "medium") return "urgency-badge medium";
  if (l === "high") return "urgency-badge high";
  if (l === "critical") return "urgency-badge critical";
  return "urgency-badge";
};

const formFromInvoice = (inv) => ({
  requestDate: inv.request_date || "",
  dueDate: inv.due_date || "",
  clientName: inv.client_name || "",
  department: inv.department || inv.organization || "",
  referenceNo: inv.reference_no || "",
  detailProject: inv.detail_project || "",
  requester: inv.requester || "",
  termOfPayment: inv.term_of_payment || "",
  currency: inv.currency || "IDR - Indonesian Rupiah",
});

const linesFromInvoice = (inv) =>
  (inv.line_items || []).map((li) => ({
    key: newKey(),
    itemId: li.item_id || "",
    product: li.product || "",
    description: li.description || "",
    qty: String(li.qty ?? ""),
    unit: li.unit || "Pcs",
    unitPrice: li.unit_price || 0,
    includeVat: Number(li.vat_percent) > 0,
    vat: Number(li.vat_percent) > 0 ? String(li.vat_percent) : "",
    includeWht: Number(li.wht_percent) > 0,
    wht: Number(li.wht_percent) > 0 ? String(li.wht_percent) : "",
  }));

const PRDetail = () => {
  const { prCode } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isRegularUser = user?.role === "User";

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [master, setMaster] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [lines, setLines] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [exporting, setExporting] = useState(null); // "pdf" | "excel" | null

  // Status pengadaan per barang
  const [statusModalItem, setStatusModalItem] = useState(null);
  const [statusValue, setStatusValue] = useState("");
  const [deliveredQtyInput, setDeliveredQtyInput] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);

  const isAdmin = user?.role === "Admin";

  const openStatusModal = (item) => {
    setStatusModalItem(item);
    setStatusValue(item.item_status || "Baru");
    setDeliveredQtyInput("");
    setPoDateInput(item.po_date || "");
    setInvNo("");
    setInvDate("");
    setInvAmount("");
    setConfirmDeleteInvoiceId(null);
  };

  // --- Invoice & PO per barang ---
  const [poDateInput, setPoDateInput] = useState("");
  const [savingPoDate, setSavingPoDate] = useState(false);
  const [invNo, setInvNo] = useState("");
  const [invDate, setInvDate] = useState("");
  const [invAmount, setInvAmount] = useState("");
  const [savingInvoice, setSavingInvoice] = useState(false);
  const [confirmDeleteInvoiceId, setConfirmDeleteInvoiceId] = useState(null);

  const refreshModalItem = (data) => {
    setInvoice(data);
    if (statusModalItem) {
      const fresh = (data.line_items || []).find((l) => l.item_id === statusModalItem.item_id);
      if (fresh) setStatusModalItem(fresh);
    }
  };

  const handleSavePoDate = async () => {
    if (!statusModalItem) return;
    setSavingPoDate(true);
    try {
      const res = await axios.put(
        `${API}/purchase-invoices/${prCode}/items/${statusModalItem.item_id}/po-date`,
        { po_date: poDateInput }
      );
      refreshModalItem(res.data);
      toast.success(poDateInput ? "Tanggal terbit PO disimpan" : "Tanggal terbit PO dikosongkan");
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to save PO date");
    } finally {
      setSavingPoDate(false);
    }
  };

  const handleAddInvoice = async () => {
    if (!statusModalItem) return;
    if (!invNo.trim() || !invDate || !Number(invAmount)) {
      toast.error("Lengkapi no. invoice, tanggal terima, dan nominal");
      return;
    }
    setSavingInvoice(true);
    try {
      const res = await axios.post(
        `${API}/purchase-invoices/${prCode}/items/${statusModalItem.item_id}/invoices`,
        { invoice_no: invNo.trim(), invoice_date: invDate, amount: Number(invAmount) }
      );
      refreshModalItem(res.data);
      setInvNo("");
      setInvDate("");
      setInvAmount("");
      toast.success("Invoice dicatat — muncul di Payment List");
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to add invoice");
    } finally {
      setSavingInvoice(false);
    }
  };

  const handleDeleteInvoice = async (entry) => {
    if (confirmDeleteInvoiceId !== entry.invoice_id) {
      setConfirmDeleteInvoiceId(entry.invoice_id);
      return;
    }
    try {
      const res = await axios.delete(
        `${API}/purchase-invoices/${prCode}/items/${statusModalItem.item_id}/invoices/${entry.invoice_id}`
      );
      refreshModalItem(res.data);
      setConfirmDeleteInvoiceId(null);
      toast.success(`Invoice ${entry.invoice_no} dihapus`);
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to delete invoice");
    }
  };

  const handleSaveItemStatus = async () => {
    if (!statusModalItem) return;
    if (statusValue === "Partially Delivered") {
      const q = Number(deliveredQtyInput);
      if (!q || q <= 0) {
        toast.error("Masukkan quantity yang sudah di-deliver");
        return;
      }
    }
    setSavingStatus(true);
    try {
      const res = await axios.put(
        `${API}/purchase-invoices/${prCode}/items/${statusModalItem.item_id}/status`,
        {
          status: statusValue,
          delivered_qty: statusValue === "Partially Delivered" ? Number(deliveredQtyInput) : 0,
        }
      );
      setInvoice(res.data);
      toast.success(`Status "${statusModalItem.product}" diperbarui ke ${statusValue}`);
      setStatusModalItem(null);
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to update status");
    } finally {
      setSavingStatus(false);
    }
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await axios.get(`${API}/purchase-invoices/${prCode}`);
        setInvoice(res.data);
      } catch (e) {
        if (e?.response?.status === 404) {
          setNotFound(true);
        } else {
          console.error("Failed to load purchase request", e);
          toast.error("Failed to load purchase request. Please refresh the page.");
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [prCode]);

  useEffect(() => {
    const loadMaster = async () => {
      try {
        const res = await axios.get(`${API}/master-data`);
        setMaster(res.data);
      } catch (e) {
        console.error("Failed to load master data", e);
      }
    };
    loadMaster();
  }, []);

  const isCancelled = invoice?.status === "Cancelled";
  const prefix = editing
    ? currencyPrefix(form?.currency)
    : invoice
      ? currencyPrefix(invoice.currency)
      : "Rp";

  const fmtDate = (d) => (d ? dayjs(d).format("D MMM YYYY") : "-");

  const activeProducts = useMemo(
    () => (master?.products || []).filter((p) => (p.status || "Active") === "Active"),
    [master]
  );

  // ---------------- Edit-mode handlers ----------------

  const startEdit = () => {
    const f = formFromInvoice(invoice);
    // Department terkunci untuk non-Admin: selalu mengikuti department pendaftaran
    if (isRegularUser) f.department = user?.department || "";
    setForm(f);
    setLines(linesFromInvoice(invoice));
    setErrors({});
    setEditing(true);
  };

  const discardEdit = () => {
    setEditing(false);
    setForm(null);
    setLines([]);
    setErrors({});
    toast.info("Changes discarded");
  };

  const setField = useCallback((field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  }, []);

  const updateLine = useCallback((key, field, value) => {
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, [field]: value } : l)));
  }, []);

  const removeLine = useCallback((key) => {
    setLines((ls) => ls.filter((l) => l.key !== key));
  }, []);

  const addProduct = useCallback((product) => {
    setLines((ls) => {
      const allVat = ls.length > 0 && ls.every((l) => l.includeVat);
      const allWht = ls.length > 0 && ls.every((l) => l.includeWht);
      return [
        ...ls,
        {
          key: newKey(),
          product: product.name,
          description: "",
          qty: "1",
          unit: product.unit || "Pcs",
          unitPrice: product.unit_price || 0,
          includeVat: allVat,
          vat: allVat ? DEFAULT_VAT : "",
          includeWht: allWht,
          wht: allWht ? DEFAULT_WHT : "",
        },
      ];
    });
  }, []);

  const handleProductChange = useCallback(
    (key, productName) => {
      const product = master?.products?.find((p) => p.name === productName);
      setLines((ls) =>
        ls.map((l) =>
          l.key === key
            ? {
                ...l,
                product: productName,
                unitPrice: product ? product.unit_price : l.unitPrice,
                unit: product?.unit || l.unit,
              }
            : l
        )
      );
    },
    [master]
  );

  const handlePercentChange = useCallback((key, field, raw) => {
    let cleaned = String(raw).replace(/[^\d.]/g, "");
    const parts = cleaned.split(".");
    if (parts.length > 2) cleaned = `${parts[0]}.${parts.slice(1).join("")}`;
    if (cleaned !== "" && Number(cleaned) > 100) cleaned = "100";
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, [field]: cleaned } : l)));
  }, []);

  const toggleLineVat = useCallback((key, checked) => {
    setLines((ls) =>
      ls.map((l) =>
        l.key === key
          ? { ...l, includeVat: checked, vat: checked ? l.vat || DEFAULT_VAT : "" }
          : l
      )
    );
  }, []);

  const toggleLineWht = useCallback((key, checked) => {
    setLines((ls) =>
      ls.map((l) =>
        l.key === key
          ? { ...l, includeWht: checked, wht: checked ? l.wht || DEFAULT_WHT : "" }
          : l
      )
    );
  }, []);

  const allVatChecked = lines.length > 0 && lines.every((l) => l.includeVat);
  const allWhtChecked = lines.length > 0 && lines.every((l) => l.includeWht);

  const handleGlobalVat = useCallback((checked) => {
    setLines((ls) =>
      ls.map((l) => ({ ...l, includeVat: checked, vat: checked ? l.vat || DEFAULT_VAT : "" }))
    );
  }, []);

  const handleGlobalWht = useCallback((checked) => {
    setLines((ls) =>
      ls.map((l) => ({ ...l, includeWht: checked, wht: checked ? l.wht || DEFAULT_WHT : "" }))
    );
  }, []);

  const totals = useMemo(() => computeTotals(lines), [lines]);

  // Level of Urgency otomatis dari Due Date (mode edit)
  const editUrgency = urgencyFromDueDate(form?.dueDate);

  const validate = () => {
    const errs = {};
    if (!form.dueDate) errs.dueDate = "Due date is required";
    if (lines.length === 0) errs.lines = "Add at least one product";
    lines.forEach((l) => {
      if (!Number(l.qty) || Number(l.qty) <= 0) errs[`qty-${l.key}`] = "Qty must be > 0";
    });
    return errs;
  };

  const handleSaveEdit = async () => {
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      toast.error("Please complete the required fields before saving");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        request_date: form.requestDate,
        due_date: form.dueDate,
        client_name: form.clientName,
        department: form.department,
        reference_no: form.referenceNo,
        detail_project: form.detailProject,
        requester: form.requester,
        level_of_urgency: editUrgency,
        term_of_payment: form.termOfPayment,
        currency: form.currency,
        price_include_vat: allVatChecked,
        price_include_wht: allWhtChecked,
        line_items: lines.map((l) => ({
          item_id: l.itemId || "",
          product: l.product,
          description: l.description,
          qty: Number(l.qty) || 0,
          unit: l.unit,
          unit_price: Number(l.unitPrice) || 0,
          vat_percent: l.includeVat ? Number(l.vat) || 0 : 0,
          wht_percent: l.includeWht ? Number(l.wht) || 0 : 0,
        })),
      };
      const res = await axios.put(`${API}/purchase-invoices/${prCode}`, payload);
      setInvoice(res.data);
      setEditing(false);
      setForm(null);
      setLines([]);
      toast.success(`Purchase request ${prCode} updated successfully`);
      // Refresh master data agar project yang diketik manual langsung muncul di dropdown
      try {
        const m = await axios.get(`${API}/master-data`);
        setMaster(m.data);
      } catch (err) {
        console.error("Failed to refresh master data", err);
      }
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to update purchase request");
    } finally {
      setSaving(false);
    }
  };

  // ---------------- Cancel PR ----------------

  const handleConfirmCancel = async () => {
    setCancelling(true);
    try {
      const res = await axios.post(`${API}/purchase-invoices/${prCode}/cancel`);
      setInvoice(res.data);
      setShowCancelModal(false);
      toast.success(`Purchase request ${prCode} has been cancelled`);
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to cancel purchase request");
    } finally {
      setCancelling(false);
    }
  };

  // ---------------- Export PDF / Excel ----------------

  const handleExport = async (kind) => {
    setExporting(kind);
    try {
      const res = await axios.get(`${API}/purchase-invoices/${prCode}/${kind}`, {
        responseType: "blob",
      });
      const ext = kind === "pdf" ? "pdf" : "xlsx";
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${prCode}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`${kind === "pdf" ? "PDF" : "Excel"} downloaded: ${prCode}.${ext}`);
    } catch (e) {
      let msg = `Failed to export ${kind === "pdf" ? "PDF" : "Excel"}`;
      if (e?.response?.data instanceof Blob) {
        try {
          const text = await e.response.data.text();
          const parsed = JSON.parse(text);
          if (typeof parsed.detail === "string") msg = parsed.detail;
        } catch {
          // keep default message
        }
      }
      toast.error(msg);
    } finally {
      setExporting(null);
    }
  };

  // ---------------- Render ----------------

  return (
    <div className="app-shell">
      <TopHeader />
      <div className="body-wrap">
        <IconSidebar />
        <main className="main-area">
          <div className="content-card">
            <a
              className="breadcrumb-link"
              href="#submitted"
              onClick={(e) => {
                e.preventDefault();
                navigate("/submitted");
              }}
              data-testid="breadcrumb-link"
            >
              Submitted PR
            </a>

            {loading ? (
              <div className="detail-loading" data-testid="detail-loading">
                Loading purchase request...
              </div>
            ) : notFound ? (
              <div className="detail-loading" data-testid="detail-not-found">
                Purchase request not found.{" "}
                <button type="button" className="link-btn" onClick={() => navigate("/submitted")}>
                  Back to Submitted PR
                </button>
              </div>
            ) : (
              <>
                <div className="detail-title-row">
                  <h1 className="page-title detail-title" data-testid="pr-detail-title">
                    {invoice.pr_code}
                  </h1>
                  <span
                    className={`status-badge${isCancelled ? " cancelled" : ""}`}
                    data-testid="pr-status-badge"
                  >
                    {invoice.status || "Submitted"}
                  </span>
                  {invoice.level_of_urgency && (
                    <span
                      className={urgencyClass(invoice.level_of_urgency)}
                      data-testid="pr-detail-urgency"
                    >
                      {invoice.level_of_urgency}
                    </span>
                  )}

                  {!editing && (
                    <div className="pr-actions" data-testid="pr-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-with-icon"
                        onClick={() => handleExport("pdf")}
                        disabled={isCancelled || exporting !== null}
                        title={
                          isCancelled
                            ? "Cancelled purchase request cannot be exported"
                            : "Download as PDF"
                        }
                        data-testid="export-pdf-btn"
                      >
                        <FileText size={16} strokeWidth={1.8} />
                        {exporting === "pdf" ? "Exporting..." : "Export PDF"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-with-icon"
                        onClick={() => handleExport("excel")}
                        disabled={isCancelled || exporting !== null}
                        title={
                          isCancelled
                            ? "Cancelled purchase request cannot be exported"
                            : "Download as Excel"
                        }
                        data-testid="export-excel-btn"
                      >
                        <FileSpreadsheet size={16} strokeWidth={1.8} />
                        {exporting === "excel" ? "Exporting..." : "Export Excel"}
                      </button>
                      {!isCancelled && (
                        <>
                          <button
                            type="button"
                            className="btn btn-secondary btn-with-icon"
                            onClick={startEdit}
                            data-testid="edit-pr-btn"
                          >
                            <Pencil size={15} strokeWidth={1.8} />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-with-icon"
                            onClick={() => setShowCancelModal(true)}
                            data-testid="cancel-pr-btn"
                          >
                            <Ban size={15} strokeWidth={1.8} />
                            Cancel PR
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {isCancelled && (
                  <div className="cancelled-banner" data-testid="cancelled-banner">
                    <AlertCircle size={17} strokeWidth={1.9} />
                    <span>
                      This purchase request was cancelled
                      {invoice.cancelled_at
                        ? ` on ${dayjs(invoice.cancelled_at).format("D MMM YYYY, HH:mm")}`
                        : ""}
                      . It can no longer be edited or exported.
                    </span>
                  </div>
                )}

                {editing ? (
                  /* ---------------- EDIT MODE ---------------- */
                  <div className="detail-card" data-testid="pr-edit-form">
                    <div className="detail-section-head">
                      <h2 className="detail-section-title">Edit request information</h2>
                    </div>

                    <div className="form-grid">
                      <div className="field">
                        <label className="field-label">PR Code</label>
                        <input
                          type="text"
                          className="input-box input-disabled"
                          value={invoice.pr_code}
                          disabled
                          data-testid="edit-pr-code-input"
                        />
                      </div>
                      <div className="field">
                        <label className="field-label">Request Date</label>
                        <input
                          type="text"
                          className="input-box input-disabled"
                          value={form.requestDate ? dayjs(form.requestDate).format("D MMM YYYY") : "-"}
                          disabled
                          data-testid="edit-request-date-input"
                        />
                        <span className="field-hint">Request date cannot be changed</span>
                      </div>
                      <div className="field">
                        <label className="field-label">Client Name</label>
                        <ComboBoxField
                          value={form.clientName}
                          options={master?.clients || []}
                          onChange={(v) => setField("clientName", v)}
                          placeholder="Select or type a client"
                          testId="edit-client-select"
                        />
                        <span className="field-hint">Pick from the list or type a new client name</span>
                      </div>
                      <div className="field">
                        <label className="field-label">Department</label>
                        {isRegularUser ? (
                          <>
                            <input
                              type="text"
                              className="input-box input-disabled"
                              value={form.department || "-"}
                              disabled
                              data-testid="edit-department-select"
                            />
                            <span className="field-hint">Follows your registered department</span>
                          </>
                        ) : (
                          <SelectField
                            value={form.department}
                            options={master?.departments || []}
                            onChange={(v) => setField("department", v)}
                            placeholder="Select department"
                            testId="edit-department-select"
                          />
                        )}
                      </div>

                      <div className="field">
                        <label className="field-label">Notes</label>
                        <input
                          type="text"
                          className="input-box"
                          placeholder="Any message or request from the requestor (optional)"
                          value={form.referenceNo}
                          onChange={(e) => setField("referenceNo", e.target.value)}
                          data-testid="edit-reference-no-input"
                        />
                      </div>
                      <div className="field">
                        <label className="field-label">
                          Due date<span className="req">*</span>
                        </label>
                        <DateField
                          value={form.dueDate}
                          onChange={(v) => setField("dueDate", v)}
                          testId="edit-due-date-input"
                          error={errors.dueDate}
                        />
                        {errors.dueDate && <span className="field-error">{errors.dueDate}</span>}
                      </div>
                      <div className="field">
                        <label className="field-label">Detail Project</label>
                        <ComboBoxField
                          value={form.detailProject}
                          options={master?.projects || []}
                          onChange={(v) => setField("detailProject", v)}
                          placeholder="Select or type a project"
                          testId="edit-detail-project-select"
                        />
                        <span className="field-hint">Pick from the list or type a new project name</span>
                      </div>
                      <div className="field">
                        <label className="field-label">Requestor</label>
                        <input
                          type="text"
                          className="input-box input-disabled"
                          value={form.requester || "-"}
                          disabled
                          data-testid="edit-requester-select"
                        />
                        <span className="field-hint">Auto-filled from the registered name</span>
                      </div>

                      <div className="field">
                        <label className="field-label">
                          Level of Urgency
                          <span className="info-tooltip-wrap">
                            <Info size={14} strokeWidth={1.8} className="info-icon" />
                            <span className="info-tooltip" role="tooltip">
                              Calculated automatically from today to the Due date and updates daily:
                              0–7 days = Critical, 8–14 = High, 15–21 = Medium, 22+ = Low.
                            </span>
                          </span>
                        </label>
                        <div
                          className="input-box input-disabled urgency-display"
                          data-testid="edit-urgency-display"
                        >
                          {editUrgency ? (
                            <span className={urgencyClass(editUrgency)}>{editUrgency}</span>
                          ) : (
                            <span className="urgency-placeholder">Set Due date first</span>
                          )}
                        </div>
                        <span className="field-hint">Automatically set from Due date</span>
                      </div>
                      <div className="field">
                        <label className="field-label">Term of payment</label>
                        <SelectField
                          value={form.termOfPayment}
                          options={master?.terms || []}
                          onChange={(v) => setField("termOfPayment", v)}
                          placeholder="Select term"
                          testId="edit-term-select"
                        />
                      </div>
                      <div className="field-spacer" />
                      <div className="field-spacer" />

                      <div className="field currency-field">
                        <label className="field-label">Currency</label>
                        <SelectField
                          value={form.currency}
                          options={master?.currencies || []}
                          onChange={(v) => setField("currency", v)}
                          placeholder="Select currency"
                          testId="edit-currency-select"
                        />
                      </div>
                    </div>

                    <div className="tax-toggle-row">
                      <label className="checkbox-wrap" data-testid="edit-include-vat-label">
                        <input
                          type="checkbox"
                          className="checkbox-input"
                          checked={allVatChecked}
                          onChange={(e) => handleGlobalVat(e.target.checked)}
                          data-testid="edit-include-vat-checkbox"
                        />
                        <span className="checkbox-box" />
                        <span className="checkbox-label">Price Include VAT</span>
                      </label>
                      <label className="checkbox-wrap" data-testid="edit-include-wht-label">
                        <input
                          type="checkbox"
                          className="checkbox-input"
                          checked={allWhtChecked}
                          onChange={(e) => handleGlobalWht(e.target.checked)}
                          data-testid="edit-include-wht-checkbox"
                        />
                        <span className="checkbox-box" />
                        <span className="checkbox-label">Price Include WHT</span>
                      </label>
                    </div>

                    <div className="line-table" data-testid="edit-line-items-table">
                      <div className="line-table-header">
                        <div className="th">Product</div>
                        <div className="th">Description</div>
                        <div className="th">Qty</div>
                        <div className="th">Unit</div>
                        <div className="th">Unit price</div>
                        <div className="th">VAT</div>
                        <div className="th">WHT</div>
                        <div className="th th-amount">Amount</div>
                        <div className="th" />
                      </div>

                      {lines.map((line, i) => (
                        <div className="line-table-row" key={line.key} data-testid={`edit-line-row-${i}`}>
                          <div className="td">
                            <SelectField
                              value={line.product}
                              options={activeProducts.map((p) => p.name)}
                              onChange={(v) => handleProductChange(line.key, v)}
                              placeholder="Select product"
                              testId={`edit-product-select-${i}`}
                            />
                          </div>
                          <div className="td">
                            <input
                              type="text"
                              className="input-box"
                              value={line.description}
                              placeholder="Description"
                              onChange={(e) => updateLine(line.key, "description", e.target.value)}
                              data-testid={`edit-description-input-${i}`}
                            />
                          </div>
                          <div className="td">
                            <input
                              type="text"
                              inputMode="numeric"
                              className={`input-box qty-input${errors[`qty-${line.key}`] ? " input-error" : ""}`}
                              value={line.qty}
                              onChange={(e) =>
                                updateLine(line.key, "qty", e.target.value.replace(/[^\d]/g, ""))
                              }
                              data-testid={`edit-qty-input-${i}`}
                            />
                          </div>
                          <div className="td">
                            <SelectField
                              value={line.unit}
                              options={master?.units || []}
                              onChange={(v) => updateLine(line.key, "unit", v)}
                              placeholder="Unit"
                              testId={`edit-unit-select-${i}`}
                            />
                          </div>
                          <div className="td">
                            <div className="prefix-group">
                              <span className="prefix-box">{prefix}</span>
                              <input
                                type="text"
                                inputMode="numeric"
                                className="input-box prefix-input"
                                value={formatID(line.unitPrice)}
                                onChange={(e) =>
                                  updateLine(line.key, "unitPrice", parseNumeric(e.target.value))
                                }
                                data-testid={`edit-unit-price-input-${i}`}
                              />
                            </div>
                          </div>
                          <div className="td">
                            <div className="pct-cell">
                              <input
                                type="checkbox"
                                className="line-check"
                                checked={line.includeVat}
                                onChange={(e) => toggleLineVat(line.key, e.target.checked)}
                                title="Include VAT for this item"
                                data-testid={`edit-include-vat-${i}`}
                              />
                              <div className="suffix-group">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  className="input-box suffix-input"
                                  value={line.vat}
                                  disabled={!line.includeVat}
                                  onChange={(e) => handlePercentChange(line.key, "vat", e.target.value)}
                                  data-testid={`edit-vat-input-${i}`}
                                />
                                <span className="suffix-box">%</span>
                              </div>
                            </div>
                          </div>
                          <div className="td">
                            <div className="pct-cell">
                              <input
                                type="checkbox"
                                className="line-check"
                                checked={line.includeWht}
                                onChange={(e) => toggleLineWht(line.key, e.target.checked)}
                                title="Include WHT for this item"
                                data-testid={`edit-include-wht-${i}`}
                              />
                              <div className="suffix-group">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  className="input-box suffix-input"
                                  value={line.wht}
                                  disabled={!line.includeWht}
                                  onChange={(e) => handlePercentChange(line.key, "wht", e.target.value)}
                                  data-testid={`edit-wht-input-${i}`}
                                />
                                <span className="suffix-box">%</span>
                              </div>
                            </div>
                          </div>
                          <div className="td">
                            <div className="prefix-group amount-group">
                              <span className="prefix-box">{prefix}</span>
                              <input
                                type="text"
                                className="input-box prefix-input amount-input"
                                value={formatID(lineAmount(line))}
                                readOnly
                                data-testid={`edit-amount-display-${i}`}
                              />
                            </div>
                          </div>
                          <div className="td td-remove">
                            <button
                              type="button"
                              className="remove-btn"
                              onClick={() => removeLine(line.key)}
                              data-testid={`edit-remove-line-${i}`}
                              aria-label="Remove line"
                            >
                              <MinusCircle size={20} strokeWidth={1.6} />
                            </button>
                          </div>
                        </div>
                      ))}

                      <div className="line-table-row search-row">
                        <div className="td">
                          <SearchableSelect
                            products={activeProducts}
                            onSelect={addProduct}
                            placeholder="Search product"
                            testId="edit-search-product-input"
                          />
                        </div>
                      </div>
                      {errors.lines && <div className="field-error table-error">{errors.lines}</div>}
                    </div>

                    <div className="invoice-summary">
                      <div className="summary-box" data-testid="edit-summary">
                        <div className="summary-row">
                          <span className="summary-label">Subtotal</span>
                          <span className="summary-value" data-testid="edit-subtotal-value">
                            {prefix} {formatID(Math.round(totals.subtotal))}
                          </span>
                        </div>
                        <div className="summary-row">
                          <span className="summary-label">Total VAT</span>
                          <span className="summary-value" data-testid="edit-vat-total-value">
                            {prefix} {formatID(Math.round(totals.vatTotal))}
                          </span>
                        </div>
                        <div className="summary-row">
                          <span className="summary-label">Total WHT</span>
                          <span className="summary-value" data-testid="edit-wht-total-value">
                            -{prefix} {formatID(Math.round(totals.whtTotal))}
                          </span>
                        </div>
                        <div className="summary-row summary-total">
                          <span className="summary-label">Total</span>
                          <span className="summary-value" data-testid="edit-grand-total-value">
                            {prefix} {formatID(Math.round(totals.total))}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="form-actions">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={discardEdit}
                        disabled={saving}
                        data-testid="discard-edit-btn"
                      >
                        Discard
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={handleSaveEdit}
                        disabled={saving}
                        data-testid="save-edit-btn"
                      >
                        {saving ? "Saving..." : "Save Changes"}
                      </button>
                    </div>
                  </div>
                ) : (
                  /* ---------------- VIEW MODE ---------------- */
                  <div className="detail-card">
                    <div className="detail-section-head">
                      <h2 className="detail-section-title">Request information</h2>
                    </div>

                    <div className="prd-info-grid" data-testid="pr-info-grid">
                      <div className="info-row">
                        <div className="info-label">PR Code</div>
                        <div className="info-value" data-testid="prd-code">{invoice.pr_code}</div>
                      </div>
                      <div className="info-row">
                        <div className="info-label">Request Date</div>
                        <div className="info-value" data-testid="prd-request-date">
                          {fmtDate(invoice.request_date)}
                        </div>
                      </div>
                      <div className="info-row">
                        <div className="info-label">Due date</div>
                        <div className="info-value" data-testid="prd-due-date">
                          {fmtDate(invoice.due_date)}
                        </div>
                      </div>
                      <div className="info-row">
                        <div className="info-label">Client Name</div>
                        <div className="info-value" data-testid="prd-client">
                          {invoice.client_name || "-"}
                        </div>
                      </div>
                      <div className="info-row">
                        <div className="info-label">Department</div>
                        <div className="info-value" data-testid="prd-department">
                          {invoice.department || invoice.organization || "-"}
                        </div>
                      </div>
                      <div className="info-row">
                        <div className="info-label">Notes</div>
                        <div className="info-value">{invoice.reference_no || "-"}</div>
                      </div>
                      <div className="info-row">
                        <div className="info-label">Detail Project</div>
                        <div className="info-value" data-testid="prd-project">
                          {invoice.detail_project || "-"}
                        </div>
                      </div>
                      <div className="info-row">
                        <div className="info-label">Requestor</div>
                        <div className="info-value">{invoice.requester || "-"}</div>
                      </div>
                      <div className="info-row">
                        <div className="info-label">Level of Urgency</div>
                        <div className="info-value">
                          {invoice.level_of_urgency ? (
                            <span className={urgencyClass(invoice.level_of_urgency)}>
                              {invoice.level_of_urgency}
                            </span>
                          ) : (
                            "-"
                          )}
                        </div>
                      </div>
                      <div className="info-row">
                        <div className="info-label">Term of payment</div>
                        <div className="info-value">{invoice.term_of_payment || "-"}</div>
                      </div>
                      <div className="info-row">
                        <div className="info-label">Currency</div>
                        <div className="info-value">{invoice.currency || "-"}</div>
                      </div>
                      <div className="info-row">
                        <div className="info-label">Submitted at</div>
                        <div className="info-value" data-testid="prd-submitted-at">
                          {invoice.created_at
                            ? dayjs(invoice.created_at).format("D MMM YYYY, HH:mm")
                            : "-"}
                        </div>
                      </div>
                      {invoice.updated_at && (
                        <div className="info-row">
                          <div className="info-label">Last updated</div>
                          <div className="info-value" data-testid="prd-updated-at">
                            {dayjs(invoice.updated_at).format("D MMM YYYY, HH:mm")}
                          </div>
                        </div>
                      )}
                    </div>

                    <h2 className="detail-section-title items-title">Products</h2>
                    <div className="prd-table" data-testid="prd-items-table">
                      <div className="prd-table-header">
                        <div className="th">Product</div>
                        <div className="th">Description</div>
                        <div className="th">Qty</div>
                        <div className="th">Unit</div>
                        <div className="th th-right">Unit price</div>
                        <div className="th th-right">VAT</div>
                        <div className="th th-right">WHT</div>
                        <div className="th th-right">Amount</div>
                        <div className="th">Status</div>
                      </div>
                      {(invoice.line_items || []).map((li, i) => (
                        <div className="prd-table-row" key={li.item_id || i} data-testid={`prd-item-${i}`}>
                          <div className="td sku-name">{li.product}</div>
                          <div className="td">{li.description || "-"}</div>
                          <div className="td">{formatID(li.qty)}</div>
                          <div className="td">{li.unit || "-"}</div>
                          <div className="td td-right">
                            {prefix} {formatID(Math.round(li.unit_price))}
                          </div>
                          <div className="td td-right">
                            {li.vat_percent ? `${formatID(li.vat_percent)}%` : "-"}
                          </div>
                          <div className="td td-right">
                            {li.wht_percent ? `${formatID(li.wht_percent)}%` : "-"}
                          </div>
                          <div className="td td-right sku-price">
                            {prefix} {formatID(Math.round(li.amount || 0))}
                          </div>
                          <div className="td item-status-cell" data-testid={`prd-item-status-${i}`}>
                            <button
                              type="button"
                              className={`item-status-trigger${
                                isAdmin && invoice.status !== "Cancelled" ? " editable" : ""
                              }`}
                              onClick={() => openStatusModal(li)}
                              title={
                                isAdmin && invoice.status !== "Cancelled"
                                  ? "Update status pengadaan"
                                  : "Lihat history status"
                              }
                              data-testid={`prd-item-status-btn-${i}`}
                            >
                              <span className={itemStatusClass(li.item_status || "Baru")}>
                                {li.item_status || "Baru"}
                              </span>
                            </button>
                            {(li.delivered_qty || 0) > 0 && (
                              <span className="delivered-note" data-testid={`prd-item-delivered-${i}`}>
                                {formatID(li.delivered_qty)}/{formatID(li.qty)} delivered
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="invoice-summary">
                      <div className="summary-box" data-testid="prd-summary">
                        <div className="summary-row">
                          <span className="summary-label">Subtotal</span>
                          <span className="summary-value" data-testid="prd-subtotal">
                            {prefix} {formatID(Math.round(invoice.subtotal || 0))}
                          </span>
                        </div>
                        <div className="summary-row">
                          <span className="summary-label">Total VAT</span>
                          <span className="summary-value" data-testid="prd-vat-total">
                            {prefix} {formatID(Math.round(invoice.vat_total || 0))}
                          </span>
                        </div>
                        <div className="summary-row">
                          <span className="summary-label">Total WHT</span>
                          <span className="summary-value" data-testid="prd-wht-total">
                            -{prefix} {formatID(Math.round(invoice.wht_total || 0))}
                          </span>
                        </div>
                        <div className="summary-row summary-total">
                          <span className="summary-label">Total</span>
                          <span className="summary-value" data-testid="prd-grand-total">
                            {prefix} {formatID(Math.round(invoice.total || 0))}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* ---------------- Cancel confirmation modal ---------------- */}
      {showCancelModal && (
        <div className="modal-overlay" data-testid="cancel-confirm-modal">
          <div className="modal-box modal-small">
            <div className="modal-head">
              <h3 className="modal-title">Cancel Purchase Request</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowCancelModal(false)}
                aria-label="Close"
                data-testid="close-cancel-modal-btn"
              >
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <div className="modal-body">
              <p className="confirm-text" data-testid="cancel-confirm-text">
                Are you sure you want to cancel <strong>{invoice?.pr_code}</strong>? This action
                cannot be undone. A cancelled purchase request can no longer be edited or exported.
              </p>
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowCancelModal(false)}
                disabled={cancelling}
                data-testid="dismiss-cancel-btn"
              >
                Keep PR
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmCancel}
                disabled={cancelling}
                data-testid="confirm-cancel-btn"
              >
                {cancelling ? "Cancelling..." : "Yes, Cancel PR"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- Item status modal ---------------- */}
      {statusModalItem && (
        <div className="modal-overlay" data-testid="item-status-modal">
          <div className="modal-box modal-small">
            <div className="modal-head">
              <h3 className="modal-title">
                {isAdmin && invoice?.status !== "Cancelled" ? "Update Status Barang" : "Status Barang"}
              </h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setStatusModalItem(null)}
                aria-label="Close"
                data-testid="close-item-status-modal-btn"
              >
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <div className="modal-body">
              <div className="status-modal-product">
                <span className="status-modal-product-name">{statusModalItem.product}</span>
                <span className="status-modal-product-qty">
                  Qty: {formatID(statusModalItem.qty)} {statusModalItem.unit || ""}
                  {(statusModalItem.delivered_qty || 0) > 0 &&
                    ` — ${formatID(statusModalItem.delivered_qty)} delivered`}
                </span>
              </div>

              {isAdmin && invoice?.status !== "Cancelled" ? (
                <>
                  <div className="field cp-field">
                    <label className="field-label">Status</label>
                    <SelectField
                      value={statusValue}
                      options={ITEM_STATUSES}
                      onChange={setStatusValue}
                      placeholder="Select status"
                      testId="item-status-select"
                    />
                  </div>
                  {statusValue === "Partially Delivered" && (
                    <div className="field cp-field">
                      <label className="field-label">
                        Quantity delivered (pengiriman ini)<span className="req">*</span>
                      </label>
                      <input
                        type="number"
                        min="1"
                        className="input-box"
                        placeholder={`Max ${formatID(
                          (statusModalItem.qty || 0) - (statusModalItem.delivered_qty || 0)
                        )}`}
                        value={deliveredQtyInput}
                        onChange={(e) => setDeliveredQtyInput(e.target.value)}
                        data-testid="delivered-qty-input"
                      />
                      <span className="field-hint">
                        Dicatat dengan timestamp sebagai bukti history pengiriman
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <div className="field cp-field">
                  <label className="field-label">Status saat ini</label>
                  <span className={itemStatusClass(statusModalItem.item_status || "Baru")}>
                    {statusModalItem.item_status || "Baru"}
                  </span>
                </div>
              )}

              {/* ---- PO & Invoice vendor (basis grafik expense & Payment List) ---- */}
              <div className="status-history-block" data-testid="po-invoice-block">
                <div className="status-history-title">PO & Invoice Vendor</div>
                <div className="po-date-row">
                  <span className="po-date-label">Tanggal terbit PO</span>
                  {isAdmin && invoice?.status !== "Cancelled" ? (
                    <>
                      <input
                        type="date"
                        className="input-box input-compact"
                        value={poDateInput}
                        onChange={(e) => setPoDateInput(e.target.value)}
                        data-testid="po-date-input"
                      />
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={handleSavePoDate}
                        disabled={savingPoDate || poDateInput === (statusModalItem.po_date || "")}
                        data-testid="save-po-date-btn"
                      >
                        {savingPoDate ? "..." : "Simpan"}
                      </button>
                    </>
                  ) : (
                    <span className="po-date-value">
                      {statusModalItem.po_date
                        ? dayjs(statusModalItem.po_date).format("D MMM YYYY")
                        : "Belum terbit"}
                    </span>
                  )}
                </div>

                {(statusModalItem.invoices || []).length > 0 && (
                  <div className="invoice-entries" data-testid="invoice-entries">
                    {(statusModalItem.invoices || []).map((e) => (
                      <div className="invoice-entry-row" key={e.invoice_id}>
                        <span className="invoice-entry-no">{e.invoice_no}</span>
                        <span className="status-history-time">
                          {dayjs(e.invoice_date).format("D MMM YYYY")}
                        </span>
                        <span className="invoice-entry-amount">
                          Rp {formatID(Math.round(e.amount || 0))}
                        </span>
                        {e.payment_date ? (
                          <span className="payment-paid-badge static">
                            Paid {dayjs(e.payment_date).format("D MMM YYYY")}
                          </span>
                        ) : (
                          <span className="payment-unpaid-badge">Unpaid</span>
                        )}
                        {isAdmin && invoice?.status !== "Cancelled" && (
                          <button
                            type="button"
                            className="invoice-delete-btn"
                            onClick={() => handleDeleteInvoice(e)}
                            data-testid={`delete-invoice-${e.invoice_id}`}
                          >
                            {confirmDeleteInvoiceId === e.invoice_id ? "Yakin hapus?" : "Hapus"}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {isAdmin && invoice?.status !== "Cancelled" && (
                  <div className="invoice-add-row" data-testid="invoice-add-row">
                    <input
                      type="text"
                      className="input-box input-compact"
                      placeholder="No. invoice"
                      value={invNo}
                      onChange={(e) => setInvNo(e.target.value)}
                      data-testid="invoice-no-input"
                    />
                    <input
                      type="date"
                      className="input-box input-compact"
                      title="Tanggal terima invoice"
                      value={invDate}
                      onChange={(e) => setInvDate(e.target.value)}
                      data-testid="invoice-date-input"
                    />
                    <input
                      type="number"
                      min="1"
                      className="input-box input-compact"
                      placeholder="Nominal"
                      value={invAmount}
                      onChange={(e) => setInvAmount(e.target.value)}
                      data-testid="invoice-amount-input"
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
                      onClick={handleAddInvoice}
                      disabled={savingInvoice}
                      data-testid="add-invoice-btn"
                    >
                      {savingInvoice ? "..." : "Tambah"}
                    </button>
                  </div>
                )}
                {isAdmin && invoice?.status !== "Cancelled" && (
                  <span className="field-hint">
                    Satu barang bisa punya beberapa invoice (DP hingga pelunasan). Pembayaran
                    dicatat di halaman Payment List.
                  </span>
                )}
              </div>

              {(statusModalItem.delivery_log || []).length > 0 && (
                <div className="status-history-block" data-testid="delivery-history">
                  <div className="status-history-title">History Pengiriman</div>
                  {(statusModalItem.delivery_log || []).map((e, i) => (
                    <div className="status-history-row" key={i}>
                      <span className="status-history-qty">+{formatID(e.qty)}</span>
                      <span className="status-history-time">
                        {dayjs(e.timestamp).format("D MMM YYYY, HH:mm")}
                      </span>
                      <span className="status-history-by">oleh {e.by || "-"}</span>
                    </div>
                  ))}
                </div>
              )}

              {(statusModalItem.status_history || []).length > 0 && (
                <div className="status-history-block" data-testid="status-history">
                  <div className="status-history-title">History Status</div>
                  {[...(statusModalItem.status_history || [])].reverse().map((e, i) => (
                    <div className="status-history-row" key={i}>
                      <span className={itemStatusClass(e.status)}>{e.status}</span>
                      <span className="status-history-time">
                        {dayjs(e.timestamp).format("D MMM YYYY, HH:mm")}
                      </span>
                      <span className="status-history-by">oleh {e.by || "-"}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setStatusModalItem(null)}
                disabled={savingStatus}
                data-testid="cancel-item-status-btn"
              >
                Close
              </button>
              {isAdmin && invoice?.status !== "Cancelled" && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSaveItemStatus}
                  disabled={savingStatus}
                  data-testid="save-item-status-btn"
                >
                  {savingStatus ? "Saving..." : "Save Status"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PRDetail;
