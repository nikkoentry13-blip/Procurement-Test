import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import dayjs from "dayjs";
import { FileText, Banknote, CheckCircle2, XCircle } from "lucide-react";
import TopHeader from "@/components/TopHeader";
import IconSidebar from "@/components/IconSidebar";
import { formatID, currencyPrefix } from "@/lib/format";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const URGENCY_ORDER = ["Critical", "High", "Medium", "Low"];

const EXPENSE_BASIS = [
  { key: "cash_flow", label: "Cash Flow" },
  { key: "income_statement", label: "Income Statement" },
];

const compactRp = (v) => {
  const n = Number(v) || 0;
  if (n >= 1e9) return `${(n / 1e9).toFixed(1).replace(".0", "")} M`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(".0", "")} jt`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)} rb`;
  return `${n}`;
};

const urgencyClass = (level) => {
  const l = (level || "").toLowerCase();
  if (l === "low") return "urgency-badge low";
  if (l === "medium") return "urgency-badge medium";
  if (l === "high") return "urgency-badge high";
  if (l === "critical") return "urgency-badge critical";
  return "urgency-badge";
};

const Analytics = () => {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState(null);
  const [expenseData, setExpenseData] = useState(null);
  const [expenseBasis, setExpenseBasis] = useState("cash_flow");

  useEffect(() => {
    const load = async () => {
      try {
        const res = await axios.get(`${API}/purchase-invoices`);
        setInvoices(res.data || []);
      } catch (e) {
        console.error("Failed to load analytics data", e);
        toast.error("Failed to load analytics data. Please refresh the page.");
      }
      try {
        const res = await axios.get(`${API}/expense-chart`);
        setExpenseData(res.data || []);
      } catch (e) {
        console.error("Failed to load expense chart", e);
      }
    };
    load();
  }, []);

  const stats = useMemo(() => {
    const list = invoices || [];
    const submitted = list.filter((i) => i.status === "Submitted");
    const cancelled = list.filter((i) => i.status === "Cancelled");
    const totalValue = submitted.reduce((s, i) => s + (Number(i.total) || 0), 0);

    const urgency = {};
    URGENCY_ORDER.forEach((u) => (urgency[u] = 0));
    list.forEach((i) => {
      const u = i.level_of_urgency;
      if (u in urgency) urgency[u] += 1;
    });

    const deptMap = {};
    submitted.forEach((i) => {
      const d = i.department || "(No department)";
      deptMap[d] = (deptMap[d] || 0) + (Number(i.total) || 0);
    });
    const deptRows = Object.entries(deptMap)
      .map(([department, value]) => ({ department, value }))
      .sort((a, b) => b.value - a.value);
    const maxDept = deptRows.length ? deptRows[0].value : 0;

    return {
      total: list.length,
      submitted: submitted.length,
      cancelled: cancelled.length,
      totalValue,
      urgency,
      deptRows,
      maxDept,
      recent: list.slice(0, 5),
    };
  }, [invoices]);

  return (
    <div className="app-shell">
      <TopHeader />
      <div className="body-wrap">
        <IconSidebar />
        <main className="main-area">
          <div className="content-card">
            <a className="breadcrumb-link" href="#overview" data-testid="breadcrumb-link">
              Overview
            </a>
            <h1 className="page-title" data-testid="page-title">
              Analytics
            </h1>

            {invoices === null ? (
              <div className="detail-loading" data-testid="analytics-loading">
                Loading analytics...
              </div>
            ) : (
              <>
                <div className="kpi-grid" data-testid="kpi-grid">
                  <div className="kpi-card" data-testid="kpi-total-pr">
                    <div className="kpi-icon blue">
                      <FileText size={18} strokeWidth={1.8} />
                    </div>
                    <div className="kpi-meta">
                      <span className="kpi-label">Total PR</span>
                      <span className="kpi-value" data-testid="kpi-total-pr-value">
                        {formatID(stats.total)}
                      </span>
                    </div>
                  </div>
                  <div className="kpi-card" data-testid="kpi-total-value">
                    <div className="kpi-icon green">
                      <Banknote size={18} strokeWidth={1.8} />
                    </div>
                    <div className="kpi-meta">
                      <span className="kpi-label">Total Nilai (Submitted)</span>
                      <span className="kpi-value" data-testid="kpi-total-value-value">
                        Rp {formatID(Math.round(stats.totalValue))}
                      </span>
                    </div>
                  </div>
                  <div className="kpi-card" data-testid="kpi-submitted">
                    <div className="kpi-icon blue">
                      <CheckCircle2 size={18} strokeWidth={1.8} />
                    </div>
                    <div className="kpi-meta">
                      <span className="kpi-label">Submitted</span>
                      <span className="kpi-value" data-testid="kpi-submitted-value">
                        {formatID(stats.submitted)}
                      </span>
                    </div>
                  </div>
                  <div className="kpi-card" data-testid="kpi-cancelled">
                    <div className="kpi-icon gray">
                      <XCircle size={18} strokeWidth={1.8} />
                    </div>
                    <div className="kpi-meta">
                      <span className="kpi-label">Cancelled</span>
                      <span className="kpi-value" data-testid="kpi-cancelled-value">
                        {formatID(stats.cancelled)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="analytics-card expense-chart-card" data-testid="expense-chart-card">
                  <div className="expense-chart-head">
                    <div>
                      <h2 className="detail-section-title">Total Expense per Bulan</h2>
                      <p className="expense-chart-sub">
                        {expenseBasis === "cash_flow"
                          ? "Basis Cash Flow — invoice yang benar-benar dibayar di bulan tersebut"
                          : "Basis Income Statement — PO sudah terbit dan invoice vendor diterima di bulan tersebut"}
                      </p>
                    </div>
                    <div className="payment-filter-group" data-testid="expense-basis-filter">
                      {EXPENSE_BASIS.map((b) => (
                        <button
                          key={b.key}
                          type="button"
                          className={`payment-filter-btn${expenseBasis === b.key ? " active" : ""}`}
                          onClick={() => setExpenseBasis(b.key)}
                          data-testid={`expense-basis-${b.key}`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {!expenseData || expenseData.length === 0 ? (
                    <div className="sku-empty" data-testid="expense-chart-empty">
                      Belum ada data expense. Grafik terisi otomatis setelah Admin mencatat
                      tanggal terbit PO, invoice vendor, dan pembayarannya di detail PR &
                      Payment List.
                    </div>
                  ) : (
                    <div className="expense-chart-wrap" data-testid="expense-chart">
                      <ResponsiveContainer width="100%" height={280}>
                        <LineChart data={expenseData} margin={{ top: 10, right: 18, left: 8, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#eaecf0" vertical={false} />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 12, fill: "#667085" }}
                            axisLine={{ stroke: "#eaecf0" }}
                            tickLine={false}
                          />
                          <YAxis
                            tickFormatter={compactRp}
                            tick={{ fontSize: 12, fill: "#667085" }}
                            axisLine={false}
                            tickLine={false}
                            width={54}
                          />
                          <Tooltip
                            formatter={(value) => [`Rp ${formatID(Math.round(value))}`,
                              expenseBasis === "cash_flow" ? "Cash Flow" : "Income Statement"]}
                            labelStyle={{ fontWeight: 600 }}
                            contentStyle={{ borderRadius: 8, border: "1px solid #eaecf0", fontSize: 13 }}
                          />
                          <Line
                            type="monotone"
                            dataKey={expenseBasis}
                            stroke="#2f67f0"
                            strokeWidth={2.4}
                            dot={{ r: 3.5, fill: "#2f67f0" }}
                            activeDot={{ r: 5 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="analytics-grid">
                  <div className="analytics-card" data-testid="urgency-breakdown">
                    <h2 className="detail-section-title">Berdasarkan Urgency</h2>
                    <div className="urgency-list">
                      {URGENCY_ORDER.map((u) => (
                        <div className="urgency-row" key={u} data-testid={`urgency-row-${u.toLowerCase()}`}>
                          <span className={urgencyClass(u)}>{u}</span>
                          <span className="urgency-count">{formatID(stats.urgency[u] || 0)} PR</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="analytics-card" data-testid="dept-breakdown">
                    <h2 className="detail-section-title">Nilai PR per Department</h2>
                    {stats.deptRows.length === 0 ? (
                      <div className="sku-empty">Belum ada PR Submitted</div>
                    ) : (
                      <div className="dept-bars">
                        {stats.deptRows.map((row, i) => (
                          <div className="dept-bar-row" key={row.department} data-testid={`dept-bar-${i}`}>
                            <span className="dept-bar-name">{row.department}</span>
                            <div className="dept-bar-track">
                              <div
                                className="dept-bar-fill"
                                style={{
                                  width: `${stats.maxDept ? Math.max(4, (row.value / stats.maxDept) * 100) : 0}%`,
                                }}
                              />
                            </div>
                            <span className="dept-bar-value">Rp {formatID(Math.round(row.value))}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <h2 className="detail-section-title items-title">5 PR Terbaru</h2>
                <div className="recent-table" data-testid="recent-pr-table">
                  <div className="recent-table-header">
                    <div className="th">PR Code</div>
                    <div className="th">Request Date</div>
                    <div className="th">Client</div>
                    <div className="th">Status</div>
                    <div className="th th-right">Total</div>
                  </div>
                  {stats.recent.length === 0 ? (
                    <div className="sku-empty" data-testid="recent-empty">
                      Belum ada purchase request
                    </div>
                  ) : (
                    stats.recent.map((inv, i) => (
                      <div
                        className="recent-table-row clickable"
                        key={inv.id || i}
                        role="button"
                        tabIndex={0}
                        onClick={() => navigate(`/submitted/${inv.pr_code}`)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") navigate(`/submitted/${inv.pr_code}`);
                        }}
                        data-testid={`recent-pr-${i}`}
                      >
                        <div className="td sku-name">{inv.pr_code}</div>
                        <div className="td">
                          {inv.request_date ? dayjs(inv.request_date).format("D MMM YYYY") : "-"}
                        </div>
                        <div className="td">{inv.client_name || "-"}</div>
                        <div className="td">
                          <span className={`status-badge${inv.status === "Cancelled" ? " cancelled" : ""}`}>
                            {inv.status || "Submitted"}
                          </span>
                        </div>
                        <div className="td td-right sku-price">
                          {currencyPrefix(inv.currency)} {formatID(Math.round(inv.total || 0))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default Analytics;
