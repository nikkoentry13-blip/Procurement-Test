import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import dayjs from "dayjs";
import { Search, Plus, AlertTriangle } from "lucide-react";
import TopHeader from "@/components/TopHeader";
import IconSidebar from "@/components/IconSidebar";
import { formatID, currencyPrefix } from "@/lib/format";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const urgencyClass = (level) => {
  const l = (level || "").toLowerCase();
  if (l === "low") return "urgency-badge low";
  if (l === "medium") return "urgency-badge medium";
  if (l === "high") return "urgency-badge high";
  if (l === "critical") return "urgency-badge critical";
  return "urgency-badge";
};

// Badge status progres PR (turunan dari status barang, dihitung backend)
const progressClass = (s) => {
  if (s === "Completed") return "pr-progress-badge completed";
  if (s === "In Progress") return "pr-progress-badge inprogress";
  if (s === "Cancelled") return "pr-progress-badge cancelled";
  return "pr-progress-badge baru";
};

// Sisa hari menuju due date (null jika bukan Submitted / tanpa due date)
const daysToDue = (inv) => {
  if (!inv?.due_date || inv.status === "Cancelled") return null;
  return dayjs(inv.due_date).startOf("day").diff(dayjs().startOf("day"), "day");
};

// Badge peringatan untuk PR dengan due date <= 7 hari lagi
const dueWarning = (inv) => {
  const d = daysToDue(inv);
  if (d === null || d > 7) return null;
  if (d < 0) return { label: `Overdue ${Math.abs(d)}d`, cls: "due-badge overdue" };
  if (d === 0) return { label: "Due today", cls: "due-badge overdue" };
  return { label: `Due in ${d}d`, cls: "due-badge warn" };
};

const SubmittedPR = () => {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const res = await axios.get(`${API}/purchase-invoices`);
        setInvoices(res.data || []);
      } catch (e) {
        console.error("Failed to load purchase requests", e);
        toast.error("Failed to load purchase requests. Please refresh the page.");
      }
    };
    load();
  }, []);

  const filtered = useMemo(() => {
    if (!invoices) return [];
    const q = query.toLowerCase();
    return invoices.filter((inv) => {
      const code = (inv.pr_code || "").toLowerCase();
      const client = (inv.client_name || "").toLowerCase();
      const project = (inv.detail_project || "").toLowerCase();
      const requester = (inv.requester || "").toLowerCase();
      return (
        code.includes(q) || client.includes(q) || project.includes(q) || requester.includes(q)
      );
    });
  }, [invoices, query]);

  const dueSoonCount = useMemo(
    () => (invoices || []).filter((inv) => dueWarning(inv) !== null).length,
    [invoices]
  );

  return (
    <div className="app-shell">
      <TopHeader />
      <div className="body-wrap">
        <IconSidebar />
        <main className="main-area">
          <div className="content-card">
            <a className="breadcrumb-link" href="#submitted" data-testid="breadcrumb-link">
              Activities
            </a>
            <h1 className="page-title" data-testid="page-title">
              Submitted PR
            </h1>

            <div className="sku-toolbar">
              <div className="sku-search">
                <Search size={16} strokeWidth={1.8} className="sku-search-icon" />
                <input
                  type="text"
                  className="input-box sku-search-input"
                  placeholder="Search PR code, client, project, requestor"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  data-testid="pr-search-input"
                />
              </div>
              <span className="sku-count" data-testid="pr-count">
                {invoices ? `${filtered.length} PR` : "Loading..."}
              </span>
              <button
                type="button"
                className="btn btn-primary btn-with-icon"
                onClick={() => navigate("/")}
                data-testid="create-pr-btn"
              >
                <Plus size={15} strokeWidth={2} />
                Create Purchase Request
              </button>
            </div>

            {dueSoonCount > 0 && (
              <div className="due-alert" data-testid="due-alert">
                <AlertTriangle size={16} strokeWidth={2} />
                <span>
                  <strong>{dueSoonCount} PR</strong> jatuh tempo dalam 7 hari ke depan — segera
                  tindak lanjuti proses pengadaannya.
                </span>
              </div>
            )}

            <div className="pr-table" data-testid="pr-table">
              <div className="pr-table-header">
                <div className="th">No.</div>
                <div className="th">PR Code</div>
                <div className="th">Request Date</div>
                <div className="th">Client Name</div>
                <div className="th">Detail Project</div>
                <div className="th">Requestor</div>
                <div className="th">Due Date</div>
                <div className="th">Urgency</div>
                <div className="th th-right">Total</div>
                <div className="th">Status</div>
              </div>
              {invoices === null ? (
                <div className="sku-empty">Loading purchase requests...</div>
              ) : filtered.length === 0 ? (
                <div className="sku-empty" data-testid="pr-empty">
                  {query
                    ? `No purchase request found for "${query}"`
                    : "No purchase requests submitted yet"}
                </div>
              ) : (
                filtered.map((inv, i) => (
                  <div
                    className="pr-table-row clickable"
                    key={inv.id || i}
                    data-testid={`pr-row-${i}`}
                    onClick={() => navigate(`/submitted/${inv.pr_code}`)}
                    title="View PR detail"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") navigate(`/submitted/${inv.pr_code}`);
                    }}
                  >
                    <div className="td sku-index">{i + 1}</div>
                    <div className="td">
                      <span className="sku-badge" data-testid={`pr-code-${i}`}>
                        {inv.pr_code || "-"}
                      </span>
                    </div>
                    <div className="td">
                      {inv.request_date ? dayjs(inv.request_date).format("D MMM YYYY") : "-"}
                    </div>
                    <div className="td sku-name">{inv.client_name || "-"}</div>
                    <div className="td">{inv.detail_project || "-"}</div>
                    <div className="td">{inv.requester || "-"}</div>
                    <div className="td due-cell" data-testid={`pr-due-${i}`}>
                      <span>{inv.due_date ? dayjs(inv.due_date).format("D MMM YYYY") : "-"}</span>
                      {dueWarning(inv) && (
                        <span className={dueWarning(inv).cls} data-testid={`pr-due-badge-${i}`}>
                          <AlertTriangle size={11} strokeWidth={2.2} />
                          {dueWarning(inv).label}
                        </span>
                      )}
                    </div>
                    <div className="td">
                      {inv.level_of_urgency ? (
                        <span className={urgencyClass(inv.level_of_urgency)}>
                          {inv.level_of_urgency}
                        </span>
                      ) : (
                        "-"
                      )}
                    </div>
                    <div className="td td-right sku-price">
                      {currencyPrefix(inv.currency)} {formatID(Math.round(inv.total || 0))}
                    </div>
                    <div className="td" data-testid={`pr-progress-${i}`}>
                      <span className={progressClass(inv.progress_status || "Baru")}>
                        {inv.progress_status || "Baru"}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default SubmittedPR;
