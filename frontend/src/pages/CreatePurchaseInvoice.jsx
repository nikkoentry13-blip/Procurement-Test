import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import dayjs from "dayjs";
import { Info, MinusCircle } from "lucide-react";
import TopHeader from "@/components/TopHeader";
import IconSidebar from "@/components/IconSidebar";
import SelectField from "@/components/fields/SelectField";
import DateField from "@/components/fields/DateField";
import SearchableSelect from "@/components/fields/SearchableSelect";
import ComboBoxField from "@/components/fields/ComboBoxField";
import { useAuth } from "@/context/AuthContext";
import {
  formatID,
  parseNumeric,
  currencyPrefix,
  computeTotals,
  lineAmount,
  urgencyFromDueDate,
} from "@/lib/format";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const DEFAULT_VAT = "11";
const DEFAULT_WHT = "2";

let lineKeyCounter = 100;
const newKey = () => `line-${lineKeyCounter++}`;

const urgencyClass = (level) => {
  const l = (level || "").toLowerCase();
  if (l === "low") return "urgency-badge low";
  if (l === "medium") return "urgency-badge medium";
  if (l === "high") return "urgency-badge high";
  if (l === "critical") return "urgency-badge critical";
  return "urgency-badge";
};

const initialForm = (department = "", requester = "") => ({
  requestDate: dayjs().format("YYYY-MM-DD"),
  dueDate: dayjs().add(30, "day").format("YYYY-MM-DD"),
  clientName: "PT Maju Bersama",
  department,
  referenceNo: "",
  detailProject: "Website Development",
  requester,
  termOfPayment: "Net 30",
  currency: "IDR - Indonesian Rupiah",
});

const initialLines = () => [
  {
    key: newKey(),
    product: "The Library-Go-Round",
    description: "Hampers for division",
    qty: "100",
    unit: "Pcs",
    unitPrice: 4800000,
    includeVat: true,
    vat: "11",
    includeWht: false,
    wht: "",
  },
  {
    key: newKey(),
    product: "Copper Page Nib Bookends",
    description: "Hampers for staff",
    qty: "50",
    unit: "Pcs",
    unitPrice: 320000,
    includeVat: false,
    vat: "",
    includeWht: true,
    wht: "5",
  },
];

const CreatePurchaseInvoice = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const userDepartment = user?.role === "User" ? user?.department || "" : "";
  const userFullName = user?.full_name || "";

  const [master, setMaster] = useState(null);
  const [form, setForm] = useState(() => initialForm(userDepartment, userFullName));
  const [lines, setLines] = useState(initialLines);
  const [savedTransactionNo, setSavedTransactionNo] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  const loadMaster = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/master-data`);
      setMaster(res.data);
    } catch (e) {
      console.error("Failed to load master data", e);
      toast.error("Failed to load master data. Please refresh the page.");
    }
  }, []);

  useEffect(() => {
    loadMaster();
  }, [loadMaster]);

  // Requestor selalu mengikuti nama user saat mendaftar (auto-filled, tidak bisa diganti)
  useEffect(() => {
    setForm((f) => ({ ...f, requester: userFullName }));
  }, [userFullName]);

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

  // -------- Per-item include toggles --------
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

  // -------- Global include toggles (apply to all items) --------
  const allVatChecked = lines.length > 0 && lines.every((l) => l.includeVat);
  const allWhtChecked = lines.length > 0 && lines.every((l) => l.includeWht);

  const handleGlobalVat = useCallback((checked) => {
    setLines((ls) =>
      ls.map((l) => ({
        ...l,
        includeVat: checked,
        vat: checked ? l.vat || DEFAULT_VAT : "",
      }))
    );
  }, []);

  const handleGlobalWht = useCallback((checked) => {
    setLines((ls) =>
      ls.map((l) => ({
        ...l,
        includeWht: checked,
        wht: checked ? l.wht || DEFAULT_WHT : "",
      }))
    );
  }, []);

  const totals = useMemo(() => computeTotals(lines), [lines]);

  const prefix = currencyPrefix(form.currency);

  // Level of Urgency otomatis dari Due Date
  const autoUrgency = urgencyFromDueDate(form.dueDate);

  // Only Active products can be selected in a purchase request
  const activeProducts = useMemo(
    () => (master?.products || []).filter((p) => (p.status || "Active") === "Active"),
    [master]
  );

  const validate = () => {
    const errs = {};
    if (!form.dueDate) errs.dueDate = "Due date is required";
    if (lines.length === 0) errs.lines = "Add at least one product";
    lines.forEach((l) => {
      if (!Number(l.qty) || Number(l.qty) <= 0) errs[`qty-${l.key}`] = "Qty must be > 0";
    });
    return errs;
  };

  const handleSubmit = async () => {
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      toast.error("Please complete the required fields before submitting");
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
        level_of_urgency: autoUrgency,
        term_of_payment: form.termOfPayment,
        currency: form.currency,
        price_include_vat: allVatChecked,
        price_include_wht: allWhtChecked,
        line_items: lines.map((l) => ({
          product: l.product,
          description: l.description,
          qty: Number(l.qty) || 0,
          unit: l.unit,
          unit_price: Number(l.unitPrice) || 0,
          vat_percent: l.includeVat ? Number(l.vat) || 0 : 0,
          wht_percent: l.includeWht ? Number(l.wht) || 0 : 0,
        })),
      };
      const res = await axios.post(`${API}/purchase-invoices`, payload);
      setSavedTransactionNo(res.data.pr_code);
      toast.success(`Purchase request ${res.data.pr_code} submitted successfully`);
      // Setelah submit, langsung kembali ke halaman Monitoring Proses Pengadaan
      navigate("/submitted");
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to submit purchase request");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setForm(initialForm(userDepartment, userFullName));
    setLines(initialLines());
    setSavedTransactionNo(null);
    setErrors({});
    toast.info("Form has been reset");
  };

  return (
    <div className="app-shell">
      <TopHeader />
      <div className="body-wrap">
        <IconSidebar />
        <main className="main-area">
          <div className="content-card">
            <a className="breadcrumb-link" href="#request" data-testid="breadcrumb-link">
              Purchase Request
            </a>
            <h1 className="page-title" data-testid="page-title">
              Create Purchase Request
            </h1>

            {/* ------------- Form grid ------------- */}
            <div className="form-grid">
              {/* Row 1 — kolom auto-fill */}
              <div className="field">
                <label className="field-label">
                  PR Code
                  <Info size={14} strokeWidth={1.8} className="info-icon" />
                </label>
                <input
                  type="text"
                  className="input-box input-disabled"
                  value={savedTransactionNo || "[Auto-Generated]"}
                  disabled
                  data-testid="pr-code-input"
                />
              </div>
              <div className="field">
                <label className="field-label">
                  Request Date
                  <Info size={14} strokeWidth={1.8} className="info-icon" />
                </label>
                <input
                  type="text"
                  className="input-box input-disabled"
                  value={dayjs(form.requestDate).format("D MMM YYYY")}
                  disabled
                  data-testid="request-date-input"
                />
                <span className="field-hint">Automatically set to today</span>
              </div>
              <div className="field">
                <label className="field-label">Requestor</label>
                <input
                  type="text"
                  className="input-box input-disabled"
                  value={form.requester || "-"}
                  disabled
                  data-testid="requester-select"
                />
                <span className="field-hint">Auto-filled from your registered name</span>
              </div>
              <div className="field">
                <label className="field-label">Department</label>
                {user?.role === "User" ? (
                  <>
                    <input
                      type="text"
                      className="input-box input-disabled"
                      value={form.department || "-"}
                      disabled
                      data-testid="department-select"
                    />
                    <span className="field-hint">Follows your registered department</span>
                  </>
                ) : (
                  <SelectField
                    value={form.department}
                    options={master?.departments || []}
                    onChange={(v) => setField("department", v)}
                    placeholder="Select department"
                    testId="department-select"
                  />
                )}
              </div>

              {/* Row 2 — due date + urgency otomatis, lalu client & project */}
              <div className="field">
                <label className="field-label">
                  Due date<span className="req">*</span>
                </label>
                <DateField
                  value={form.dueDate}
                  onChange={(v) => setField("dueDate", v)}
                  testId="due-date-input"
                  error={errors.dueDate}
                />
                {errors.dueDate && <span className="field-error">{errors.dueDate}</span>}
              </div>
              <div className="field">
                <label className="field-label">
                  Level of Urgency
                  <span className="info-tooltip-wrap" data-testid="urgency-info-wrap">
                    <Info size={14} strokeWidth={1.8} className="info-icon" />
                    <span className="info-tooltip" role="tooltip" data-testid="urgency-tooltip">
                      Calculated automatically from today to the Due date and updates daily:
                      0–7 days = Critical, 8–14 = High, 15–21 = Medium, 22+ = Low.
                    </span>
                  </span>
                </label>
                <div
                  className="input-box input-disabled urgency-display"
                  data-testid="urgency-display"
                >
                  {autoUrgency ? (
                    <span className={urgencyClass(autoUrgency)}>{autoUrgency}</span>
                  ) : (
                    <span className="urgency-placeholder">Set Due date first</span>
                  )}
                </div>
                <span className="field-hint">Automatically set from Due date</span>
              </div>
              <div className="field">
                <label className="field-label">Client Name</label>
                <ComboBoxField
                  value={form.clientName}
                  options={master?.clients || []}
                  onChange={(v) => setField("clientName", v)}
                  placeholder="Select or type a client"
                  testId="client-name-select"
                />
                <span className="field-hint">Pick from the list or type a new client name</span>
              </div>
              <div className="field">
                <label className="field-label">Detail Project</label>
                <ComboBoxField
                  value={form.detailProject}
                  options={master?.projects || []}
                  onChange={(v) => setField("detailProject", v)}
                  placeholder="Select or type a project"
                  testId="detail-project-select"
                />
                <span className="field-hint">Pick from the list or type a new project name</span>
              </div>

              {/* Row 3 — term, currency, dan Notes paling akhir */}
              <div className="field">
                <label className="field-label">Term of payment</label>
                <SelectField
                  value={form.termOfPayment}
                  options={master?.terms || []}
                  onChange={(v) => setField("termOfPayment", v)}
                  placeholder="Select term"
                  testId="term-select"
                />
              </div>
              <div className="field currency-field">
                <label className="field-label">Currency</label>
                <SelectField
                  value={form.currency}
                  options={master?.currencies || []}
                  onChange={(v) => setField("currency", v)}
                  placeholder="Select currency"
                  testId="currency-select"
                />
              </div>
              <div className="field notes-field">
                <label className="field-label">Notes</label>
                <input
                  type="text"
                  className="input-box"
                  placeholder="Any message or request from the requestor (optional)"
                  value={form.referenceNo}
                  onChange={(e) => setField("referenceNo", e.target.value)}
                  data-testid="reference-no-input"
                />
              </div>
            </div>

            {/* Global include toggles */}
            <div className="tax-toggle-row">
              <label className="checkbox-wrap" data-testid="price-include-vat-label">
                <input
                  type="checkbox"
                  className="checkbox-input"
                  checked={allVatChecked}
                  onChange={(e) => handleGlobalVat(e.target.checked)}
                  data-testid="price-include-vat-checkbox"
                />
                <span className="checkbox-box" />
                <span className="checkbox-label">Price Include VAT</span>
              </label>
              <label className="checkbox-wrap" data-testid="price-include-wht-label">
                <input
                  type="checkbox"
                  className="checkbox-input"
                  checked={allWhtChecked}
                  onChange={(e) => handleGlobalWht(e.target.checked)}
                  data-testid="price-include-wht-checkbox"
                />
                <span className="checkbox-box" />
                <span className="checkbox-label">Price Include WHT</span>
              </label>
            </div>

            {/* ------------- Product table ------------- */}
            <div className="line-table" data-testid="line-items-table">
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
                <div className="line-table-row" key={line.key} data-testid={`line-row-${i}`}>
                  <div className="td">
                    <SelectField
                      value={line.product}
                      options={activeProducts.map((p) => p.name)}
                      onChange={(v) => handleProductChange(line.key, v)}
                      placeholder="Select product"
                      testId={`product-select-${i}`}
                    />
                  </div>
                  <div className="td">
                    <input
                      type="text"
                      className="input-box"
                      value={line.description}
                      placeholder="Description"
                      onChange={(e) => updateLine(line.key, "description", e.target.value)}
                      data-testid={`description-input-${i}`}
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
                      data-testid={`qty-input-${i}`}
                    />
                  </div>
                  <div className="td">
                    <SelectField
                      value={line.unit}
                      options={master?.units || []}
                      onChange={(v) => updateLine(line.key, "unit", v)}
                      placeholder="Unit"
                      testId={`unit-select-${i}`}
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
                        data-testid={`unit-price-input-${i}`}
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
                        data-testid={`include-vat-${i}`}
                      />
                      <div className="suffix-group">
                        <input
                          type="text"
                          inputMode="decimal"
                          className="input-box suffix-input"
                          value={line.vat}
                          disabled={!line.includeVat}
                          onChange={(e) => handlePercentChange(line.key, "vat", e.target.value)}
                          data-testid={`vat-input-${i}`}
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
                        data-testid={`include-wht-${i}`}
                      />
                      <div className="suffix-group">
                        <input
                          type="text"
                          inputMode="decimal"
                          className="input-box suffix-input"
                          value={line.wht}
                          disabled={!line.includeWht}
                          onChange={(e) => handlePercentChange(line.key, "wht", e.target.value)}
                          data-testid={`wht-input-${i}`}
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
                        data-testid={`amount-display-${i}`}
                      />
                    </div>
                  </div>
                  <div className="td td-remove">
                    <button
                      type="button"
                      className="remove-btn"
                      onClick={() => removeLine(line.key)}
                      data-testid={`remove-line-${i}`}
                      aria-label="Remove line"
                    >
                      <MinusCircle size={20} strokeWidth={1.6} />
                    </button>
                  </div>
                </div>
              ))}

              {/* Search product row */}
              <div className="line-table-row search-row">
                <div className="td">
                  <SearchableSelect
                    products={activeProducts}
                    onSelect={addProduct}
                    placeholder="Search product"
                    testId="search-product-input"
                  />
                </div>
              </div>
              {errors.lines && <div className="field-error table-error">{errors.lines}</div>}
            </div>

            {/* ------------- Totals ------------- */}
            <div className="invoice-summary">
              <div className="summary-box" data-testid="invoice-summary">
                <div className="summary-row">
                  <span className="summary-label">Subtotal</span>
                  <span className="summary-value" data-testid="subtotal-value">
                    {prefix} {formatID(Math.round(totals.subtotal))}
                  </span>
                </div>
                <div className="summary-row">
                  <span className="summary-label">Total VAT</span>
                  <span className="summary-value" data-testid="vat-total-value">
                    {prefix} {formatID(Math.round(totals.vatTotal))}
                  </span>
                </div>
                <div className="summary-row">
                  <span className="summary-label">Total WHT</span>
                  <span className="summary-value" data-testid="wht-total-value">
                    -{prefix} {formatID(Math.round(totals.whtTotal))}
                  </span>
                </div>
                <div className="summary-row summary-total">
                  <span className="summary-label">Total</span>
                  <span className="summary-value" data-testid="grand-total-value">
                    {prefix} {formatID(Math.round(totals.total))}
                  </span>
                </div>
              </div>
            </div>

            {/* ------------- Actions ------------- */}
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCancel}
                data-testid="cancel-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSubmit}
                disabled={saving}
                data-testid="submit-btn"
              >
                {saving ? "Submitting..." : "Submit"}
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default CreatePurchaseInvoice;
