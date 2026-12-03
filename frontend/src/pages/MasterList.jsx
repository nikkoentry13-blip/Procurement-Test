import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Search, Plus, Pencil, Trash2, X } from "lucide-react";
import TopHeader from "@/components/TopHeader";
import IconSidebar from "@/components/IconSidebar";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const COPY = {
  clients: {
    title: "List Client Name",
    singular: "client",
    addLabel: "Add Client",
    placeholder: "e.g. PT Sumber Makmur",
    searchPlaceholder: "Search client name",
  },
  projects: {
    title: "List Detail Project",
    singular: "project",
    addLabel: "Add Project",
    placeholder: "e.g. ERP Implementation",
    searchPlaceholder: "Search project name",
  },
};

const MasterList = ({ kind }) => {
  const copy = COPY[kind];
  const [items, setItems] = useState(null);
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(null); // {mode:'add'} | {mode:'edit', item}
  const [nameInput, setNameInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    try {
      const res = await axios.get(`${API}/master-list/${kind}`);
      setItems(res.data || []);
    } catch (e) {
      console.error("Failed to load master list", e);
      toast.error("Failed to load list. Please refresh the page.");
    }
  };

  useEffect(() => {
    setItems(null);
    setQuery("");
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const filtered = useMemo(() => {
    if (!items) return [];
    const q = query.toLowerCase();
    return items.filter((it) => (it.name || "").toLowerCase().includes(q));
  }, [items, query]);

  const openAdd = () => {
    setNameInput("");
    setModal({ mode: "add" });
  };

  const openEdit = (item) => {
    setNameInput(item.name);
    setModal({ mode: "edit", item });
  };

  const handleSave = async () => {
    const clean = nameInput.trim();
    if (!clean) {
      toast.error("Name is required");
      return;
    }
    setSaving(true);
    try {
      if (modal.mode === "add") {
        await axios.post(`${API}/master-list/${kind}`, { name: clean });
        toast.success(`"${clean}" has been added`);
      } else {
        await axios.put(`${API}/master-list/${kind}`, {
          old_name: modal.item.name,
          new_name: clean,
        });
        toast.success(`"${modal.item.name}" renamed to "${clean}"`);
      }
      setModal(null);
      await load();
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await axios.delete(`${API}/master-list/${kind}`, {
        params: { name: deleteTarget.name },
      });
      toast.success(`"${deleteTarget.name}" has been removed`);
      setDeleteTarget(null);
      await load();
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to delete");
    } finally {
      setDeleting(false);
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
              {copy.title}
            </h1>

            <div className="sku-toolbar">
              <div className="sku-search">
                <Search size={16} strokeWidth={1.8} className="sku-search-icon" />
                <input
                  type="text"
                  className="input-box sku-search-input"
                  placeholder={copy.searchPlaceholder}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  data-testid="masterlist-search-input"
                />
              </div>
              <span className="sku-count" data-testid="masterlist-count">
                {items ? `${filtered.length} ${copy.singular}` : "Loading..."}
              </span>
              <button
                type="button"
                className="btn btn-primary btn-with-icon"
                onClick={openAdd}
                data-testid="add-masterlist-btn"
              >
                <Plus size={15} strokeWidth={2} />
                {copy.addLabel}
              </button>
            </div>

            <div className="masterlist-table" data-testid="masterlist-table">
              <div className="masterlist-table-header">
                <div className="th">No.</div>
                <div className="th">Name</div>
                <div className="th">Used in PR</div>
                <div className="th" />
              </div>
              {items === null ? (
                <div className="sku-empty">Loading...</div>
              ) : filtered.length === 0 ? (
                <div className="sku-empty" data-testid="masterlist-empty">
                  {query
                    ? `No ${copy.singular} found for "${query}"`
                    : `Belum ada ${copy.singular}. Klik ${copy.addLabel} untuk menambahkan.`}
                </div>
              ) : (
                filtered.map((it, i) => (
                  <div className="masterlist-table-row" key={it.name} data-testid={`masterlist-row-${i}`}>
                    <div className="sku-index">{i + 1}</div>
                    <div className="sku-name" data-testid={`masterlist-name-${i}`}>
                      {it.name}
                    </div>
                    <div className="masterlist-usage" data-testid={`masterlist-usage-${i}`}>
                      {it.used_in_pr > 0 ? `${it.used_in_pr} PR` : "-"}
                    </div>
                    <div className="td-actions">
                      <button
                        type="button"
                        className="edit-btn"
                        onClick={() => openEdit(it)}
                        title={`Edit ${copy.singular} name`}
                        aria-label={`Edit ${it.name}`}
                        data-testid={`edit-masterlist-${i}`}
                      >
                        <Pencil size={15} strokeWidth={1.8} />
                      </button>
                      <button
                        type="button"
                        className="delete-btn"
                        onClick={() => setDeleteTarget(it)}
                        title={`Delete ${copy.singular}`}
                        aria-label={`Delete ${it.name}`}
                        data-testid={`delete-masterlist-${i}`}
                      >
                        <Trash2 size={15} strokeWidth={1.8} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </main>
      </div>

      {modal && (
        <div className="modal-overlay" data-testid="masterlist-modal">
          <div className="modal-box modal-small">
            <div className="modal-head">
              <h3 className="modal-title">
                {modal.mode === "add" ? copy.addLabel : `Edit ${copy.singular} name`}
              </h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setModal(null)}
                aria-label="Close"
                data-testid="close-masterlist-modal-btn"
              >
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <div className="modal-body">
              <div className="field cp-field">
                <label className="field-label">
                  Name<span className="req">*</span>
                </label>
                <input
                  type="text"
                  className="input-box"
                  placeholder={copy.placeholder}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSave();
                  }}
                  autoFocus
                  data-testid="masterlist-name-input"
                />
                {modal.mode === "edit" && (
                  <span className="field-hint">
                    Mengganti nama juga memperbarui PR yang sudah memakai nama ini.
                  </span>
                )}
              </div>
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setModal(null)}
                disabled={saving}
                data-testid="cancel-masterlist-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSave}
                disabled={saving}
                data-testid="save-masterlist-btn"
              >
                {saving ? "Saving..." : modal.mode === "add" ? copy.addLabel : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modal-overlay" data-testid="delete-masterlist-modal">
          <div className="modal-box modal-small">
            <div className="modal-head">
              <h3 className="modal-title">Delete {copy.singular}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setDeleteTarget(null)}
                aria-label="Close"
                data-testid="close-delete-masterlist-btn"
              >
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <div className="modal-body">
              <p className="confirm-text" data-testid="delete-masterlist-text">
                Hapus <strong>{deleteTarget.name}</strong> dari daftar? Nama ini tidak akan muncul
                lagi di dropdown, tetapi PR lama yang sudah memakainya tetap tersimpan.
              </p>
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                data-testid="dismiss-delete-masterlist-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmDelete}
                disabled={deleting}
                data-testid="confirm-delete-masterlist-btn"
              >
                {deleting ? "Deleting..." : "Yes, Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MasterList;
