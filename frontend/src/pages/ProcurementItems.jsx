import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { Search } from "lucide-react";
import TopHeader from "@/components/TopHeader";
import IconSidebar from "@/components/IconSidebar";
import SelectField from "@/components/fields/SelectField";
import { formatID, currencyPrefix } from "@/lib/format";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export const ITEM_STATUSES = [
  "Baru",
  "Product Sourcing",
  "Negotiation",
  "Partially Delivered",
  "Awaiting Payment",
  "Awaiting Delivery",
  "Received by Procurement",
  "Completed",
];

export const itemStatusClass = (status) => {
  const map = {
    Baru: "st-baru",
    "Product Sourcing": "st-progress",
    Negotiation: "st-progress",
    "Partially Delivered": "st-partial",
    "Awaiting Payment": "st-awaiting",
    "Awaiting Delivery": "st-awaiting",
    "Received by Procurement": "st-received",
    Completed: "st-completed",
  };
  return `item-status-badge ${map[status] || "st-baru"}`;
};

const ProcurementItems = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");

  useEffect(() => {
    const load = async () => {
      try {
        const res = await axios.get(`${API}/procurement-items`);
        setItems(res.data || []);
      } catch (e) {
        console.error("Failed to load procurement items", e);
        toast.error("Failed to load items. Please refresh the page.");
      }
    };
    load();
  }, []);

  const filtered = useMemo(() => {
    if (!items) return [];
    const q = query.toLowerCase();
    return items.filter((it) => {
      if (statusFilter !== "All Status" && (it.item_status || "Baru") !== statusFilter) return false;
      return (
        (it.product || "").toLowerCase().includes(q) ||
        (it.pr_code || "").toLowerCase().includes(q) ||
        (it.requester || "").toLowerCase().includes(q) ||
        (it.description || "").toLowerCase().includes(q)
      );
    });
  }, [items, query, statusFilter]);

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
              Monitoring Pengadaan Perangkat
            </h1>

            <div className="sku-toolbar">
              <div className="sku-search">
                <Search size={16} strokeWidth={1.8} className="sku-search-icon" />
                <input
                  type="text"
                  className="input-box sku-search-input"
                  placeholder="Search product, PR code, requestor"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  data-testid="items-search-input"
                />
              </div>
              <div className="items-status-filter">
                <SelectField
                  value={statusFilter}
                  options={["All Status", ...ITEM_STATUSES]}
                  onChange={setStatusFilter}
                  placeholder="All Status"
                  testId="items-status-filter"
                />
              </div>
              <span className="sku-count" data-testid="items-count">
                {items ? `${filtered.length} items` : "Loading..."}
              </span>
            </div>

            <div className="items-table" data-testid="items-table">
              <div className="items-table-header">
                <div className="th">No.</div>
                <div className="th">PR Code</div>
                <div className="th">Product</div>
                <div className="th">Description</div>
                <div className="th">Qty</div>
                <div className="th">Requestor</div>
                <div className="th th-right">Amount</div>
                <div className="th">Status</div>
              </div>
              {items === null ? (
                <div className="sku-empty">Loading...</div>
              ) : filtered.length === 0 ? (
                <div className="sku-empty" data-testid="items-empty">
                  {query || statusFilter !== "All Status"
                    ? "No items match the current filter"
                    : "Belum ada request barang"}
                </div>
              ) : (
                filtered.map((it, i) => {
                  const prefix = currencyPrefix(it.currency);
                  return (
                    <div
                      className="items-table-row clickable"
                      key={`${it.pr_code}-${it.item_id || i}`}
                      data-testid={`item-row-${i}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(`/submitted/${it.pr_code}`)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") navigate(`/submitted/${it.pr_code}`);
                      }}
                    >
                      <div className="td sku-index">{i + 1}</div>
                      <div className="td">
                        <span className="pr-code-badge">{it.pr_code}</span>
                      </div>
                      <div className="td sku-name">{it.product || "-"}</div>
                      <div className="td">{it.description || "-"}</div>
                      <div className="td">
                        {formatID(it.qty)} {it.unit || ""}
                      </div>
                      <div className="td">{it.requester || "-"}</div>
                      <div className="td td-right sku-price">
                        {prefix} {formatID(Math.round(it.amount || 0))}
                      </div>
                      <div className="td" data-testid={`item-status-${i}`}>
                        <span className={itemStatusClass(it.item_status)}>
                          {it.item_status || "Baru"}
                        </span>
                        {it.delivered_qty > 0 && (
                          <span className="delivered-note">
                            {formatID(it.delivered_qty)}/{formatID(it.qty)} delivered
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
    </div>
  );
};

export default ProcurementItems;
