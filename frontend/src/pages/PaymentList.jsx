import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import dayjs from "dayjs";
import { Search, X, CheckCircle2, Clock3 } from "lucide-react";
import TopHeader from "@/components/TopHeader";
import IconSidebar from "@/components/IconSidebar";
import { useAuth } from "@/context/AuthContext";
import { formatID, currencyPrefix } from "@/lib/format";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const FILTERS = ["All", "Unpaid", "Paid"];

const PaymentList = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === "Admin";

  const [rows, setRows] = useState(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [payModal, setPayModal] = useState(null); // row
  const [payDate, setPayDate] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const res = await axios.get(`${API}/payment-list`);
      setRows(res.data || []);
    } catch (e) {
      console.error("Failed to load payment list", e);
      toast.error("Failed to load payment list. Please refresh the page.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    if (!rows) return [];
    const q = query.toLowerCase();
    return rows.filter((r) => {
      if (filter === "Paid" && !r.payment_date) return false;
      if (filter === "Unpaid" && r.payment_date) return false;
      return (
        (r.pr_code || "").toLowerCase().includes(q) ||
        (r.product || "").toLowerCase().includes(q) ||
        (r.invoice_no || "").toLowerCase().includes(q) ||
        (r.requester || "").toLowerCase().includes(q)
      );
    });
  }, [rows, query, filter]);

  const totalUnpaid = useMemo(
    () => (rows || []).filter((r) => !r.payment_date).reduce((s, r) => s + (r.amount || 0), 0),
    [rows]
  );

  const openPayModal = (row) => {
    setPayModal(row);
    setPayDate(row.payment_date || dayjs().format("YYYY-MM-DD"));
  };

  const handleSavePayment = async (clear = false) => {
    if (!payModal) return;
    if (!clear && !payDate) {
      toast.error("Pilih tanggal pembayaran");
      return;
    }
    setSaving(true);
    try {
      await axios.put(
        `${API}/purchase-invoices/${payModal.pr_code}/items/${payModal.item_id}/invoices/${payModal.invoice_id}/payment`,
        { payment_date: clear ? "" : payDate }
      );
      toast.success(
        clear
          ? `Tanda bayar invoice ${payModal.invoice_no} dibatalkan`
          : `Pembayaran invoice ${payModal.invoice_no} dicatat`
      );
      setPayModal(null);
      await load();
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to save payment");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="app-shell">
      <TopHeader />
      <div className="body-wrap">
        <IconSidebar />
        <main className="main-area">
          <div className="content-card">
            <a className="breadcrumb-link" href="#activities" data-testid="breadcrumb-link">
              Activities
            </a>
            <h1 className="page-title" data-testid="page-title">
              Payment List
            </h1>
            <p className="page-subtitle">
              Semua PR yang sudah menerima invoice vendor — satu barang bisa memiliki lebih dari
              satu invoice (DP hingga pelunasan).
            </p>

            <div className="sku-toolbar">
              <div className="sku-search">
                <Search size={16} strokeWidth={1.8} className="sku-search-icon" />
                <input
                  type="text"
                  className="input-box sku-search-input"
                  placeholder="Search PR code, product, invoice no, requestor"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  data-testid="payment-search-input"
                />
              </div>
              <div className="payment-filter-group" data-testid="payment-filter-group">
                {FILTERS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={`payment-filter-btn${filter === f ? " active" : ""}`}
                    onClick={() => setFilter(f)}
                    data-testid={`payment-filter-${f.toLowerCase()}`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <span className="sku-count" data-testid="payment-count">
                {rows ? `${filtered.length} invoices` : "Loading..."}
              </span>
              {rows && totalUnpaid > 0 && (
                <span className="payment-unpaid-total" data-testid="payment-unpaid-total">
                  Unpaid: Rp {formatID(Math.round(totalUnpaid))}
                </span>
              )}
            </div>

            <div className="payment-table" data-testid="payment-table">
              <div className="payment-table-header">
                <div className="th">No.</div>
                <div className="th">PR Code</div>
                <div className="th">Product</div>
                <div className="th">Invoice</div>
                <div className="th">Invoice Date</div>
                <div className="th">PO Date</div>
                <div className="th th-right">Amount</div>
                <div className="th">Payment</div>
              </div>
              {rows === null ? (
                <div className="sku-empty">Loading...</div>
              ) : filtered.length === 0 ? (
                <div className="sku-empty" data-testid="payment-empty">
                  {query || filter !== "All"
                    ? "No invoices match the current filter"
                    : "Belum ada invoice yang diterima. Invoice dicatat Admin dari halaman detail PR (klik status barang)."}
                </div>
              ) : (
                filtered.map((r, i) => {
                  const prefix = currencyPrefix(r.currency);
                  return (
                    <div className="payment-table-row" key={r.invoice_id} data-testid={`payment-row-${i}`}>
                      <div className="td sku-index">{i + 1}</div>
                      <div className="td">
                        <button
                          type="button"
                          className="pr-code-badge pr-code-link"
                          onClick={() => navigate(`/submitted/${r.pr_code}`)}
                          data-testid={`payment-pr-link-${i}`}
                        >
                          {r.pr_code}
                        </button>
                      </div>
                      <div className="td sku-name">{r.product || "-"}</div>
                      <div className="td" data-testid={`payment-invoice-no-${i}`}>
                        {r.invoice_no}
                      </div>
                      <div className="td">
                        {r.invoice_date ? dayjs(r.invoice_date).format("D MMM YYYY") : "-"}
                      </div>
                      <div className="td">
                        {r.po_date ? dayjs(r.po_date).format("D MMM YYYY") : "-"}
                      </div>
                      <div className="td td-right sku-price">
                        {prefix} {formatID(Math.round(r.amount || 0))}
                      </div>
                      <div className="td payment-status-cell" data-testid={`payment-status-${i}`}>
                        {r.payment_date ? (
                          <button
                            type="button"
                            className="payment-paid-badge"
                            onClick={() => (isAdmin ? openPayModal(r) : null)}
                            title={isAdmin ? "Ubah/batalkan tanggal bayar" : undefined}
                            data-testid={`payment-paid-${i}`}
                          >
                            <CheckCircle2 size={13} strokeWidth={2} />
                            Paid {dayjs(r.payment_date).format("D MMM YYYY")}
                          </button>
                        ) : isAdmin ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-xs"
                            onClick={() => openPayModal(r)}
                            data-testid={`record-payment-${i}`}
                          >
                            Catat Bayar
                          </button>
                        ) : (
                          <span className="payment-unpaid-badge">
                            <Clock3 size={13} strokeWidth={2} />
                            Unpaid
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </main>
      </div>

      {payModal && (
        <div className="modal-overlay" data-testid="payment-modal">
          <div className="modal-box modal-small">
            <div className="modal-head">
              <h3 className="modal-title">Catat Pembayaran</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setPayModal(null)}
                aria-label="Close"
                data-testid="close-payment-modal-btn"
              >
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <div className="modal-body">
              <div className="status-modal-product">
                <span className="status-modal-product-name">
                  {payModal.invoice_no} — {payModal.product}
                </span>
                <span className="status-modal-product-qty">
                  {payModal.pr_code} · {currencyPrefix(payModal.currency)}{" "}
                  {formatID(Math.round(payModal.amount || 0))}
                </span>
              </div>
              <div className="field cp-field">
                <label className="field-label">
                  Tanggal pembayaran<span className="req">*</span>
                </label>
                <input
                  type="date"
                  className="input-box"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  data-testid="payment-date-input"
                />
                <span className="field-hint">
                  Menjadi dasar grafik expense basis Cash Flow
                </span>
              </div>
            </div>
            <div className="modal-foot">
              {payModal.payment_date && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => handleSavePayment(true)}
                  disabled={saving}
                  data-testid="clear-payment-btn"
                >
                  Batalkan Tanda Bayar
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setPayModal(null)}
                disabled={saving}
                data-testid="cancel-payment-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleSavePayment(false)}
                disabled={saving}
                data-testid="save-payment-btn"
              >
                {saving ? "Saving..." : "Simpan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentList;
