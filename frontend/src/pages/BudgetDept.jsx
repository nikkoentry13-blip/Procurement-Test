import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Pencil, X } from "lucide-react";
import TopHeader from "@/components/TopHeader";
import IconSidebar from "@/components/IconSidebar";
import { formatID, parseNumeric } from "@/lib/format";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const BudgetDept = () => {
  const [rows, setRows] = useState(null);
  const [editTarget, setEditTarget] = useState(null); // {department, budget}
  const [amount, setAmount] = useState(0);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const res = await axios.get(`${API}/budgets`);
      setRows(res.data || []);
    } catch (e) {
      console.error("Failed to load budgets", e);
      toast.error("Failed to load budgets. Please refresh the page.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openEdit = (row) => {
    setEditTarget(row);
    setAmount(row.budget || 0);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await axios.put(`${API}/budgets`, {
        department: editTarget.department,
        amount: Number(amount) || 0,
      });
      toast.success(`Budget ${editTarget.department} disimpan`);
      setEditTarget(null);
      await load();
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to save budget");
    } finally {
      setSaving(false);
    }
  };

  const usagePct = (row) => {
    if (!row.budget || row.budget <= 0) return 0;
    return Math.min(100, (row.used / row.budget) * 100);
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
              Budget per Dept
            </h1>
            <p className="page-sub" data-testid="budget-hint">
              Terpakai dihitung dari total Purchase Request berstatus Submitted per department.
            </p>

            <div className="budget-table" data-testid="budget-table">
              <div className="budget-table-header">
                <div className="th">No.</div>
                <div className="th">Department</div>
                <div className="th th-right">Budget</div>
                <div className="th th-right">Terpakai</div>
                <div className="th th-right">Sisa</div>
                <div className="th">Pemakaian</div>
                <div className="th" />
              </div>
              {rows === null ? (
                <div className="sku-empty">Loading budgets...</div>
              ) : (
                rows.map((row, i) => (
                  <div className="budget-table-row" key={row.department} data-testid={`budget-row-${i}`}>
                    <div className="sku-index">{i + 1}</div>
                    <div className="sku-name">{row.department}</div>
                    <div className="td-right" data-testid={`budget-amount-${i}`}>
                      Rp {formatID(Math.round(row.budget))}
                    </div>
                    <div className="td-right" data-testid={`budget-used-${i}`}>
                      Rp {formatID(Math.round(row.used))}
                    </div>
                    <div
                      className={`td-right${row.remaining < 0 ? " budget-over" : ""}`}
                      data-testid={`budget-remaining-${i}`}
                    >
                      Rp {formatID(Math.round(row.remaining))}
                    </div>
                    <div>
                      <div className="budget-track">
                        <div
                          className={`budget-fill${row.budget > 0 && row.used > row.budget ? " over" : ""}`}
                          style={{ width: `${usagePct(row)}%` }}
                        />
                      </div>
                    </div>
                    <div className="td-actions">
                      <button
                        type="button"
                        className="edit-btn"
                        onClick={() => openEdit(row)}
                        title="Set budget"
                        aria-label={`Set budget ${row.department}`}
                        data-testid={`edit-budget-${i}`}
                      >
                        <Pencil size={15} strokeWidth={1.8} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </main>
      </div>

      {editTarget && (
        <div className="modal-overlay" data-testid="budget-modal">
          <div className="modal-box modal-small">
            <div className="modal-head">
              <h3 className="modal-title">Set Budget — {editTarget.department}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setEditTarget(null)}
                aria-label="Close"
                data-testid="close-budget-modal-btn"
              >
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <div className="modal-body">
              <div className="field">
                <label className="field-label">Budget (tahunan)</label>
                <div className="prefix-group">
                  <span className="prefix-box">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    className="input-box prefix-input"
                    value={formatID(amount)}
                    onChange={(e) => setAmount(parseNumeric(e.target.value))}
                    autoFocus
                    data-testid="budget-amount-input"
                  />
                </div>
              </div>
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setEditTarget(null)}
                disabled={saving}
                data-testid="cancel-budget-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSave}
                disabled={saving}
                data-testid="save-budget-btn"
              >
                {saving ? "Saving..." : "Save Budget"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BudgetDept;
