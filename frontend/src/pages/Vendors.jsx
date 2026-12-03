import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Search, Plus, Pencil, Trash2, X } from "lucide-react";
import TopHeader from "@/components/TopHeader";
import IconSidebar from "@/components/IconSidebar";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const emptyForm = { name: "", contact_person: "", phone: "", email: "", address: "" };

const Vendors = () => {
  const [vendors, setVendors] = useState(null);
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(null); // {mode: 'add'|'edit', vendor?}
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    try {
      const res = await axios.get(`${API}/vendors`);
      setVendors(res.data || []);
    } catch (e) {
      console.error("Failed to load vendors", e);
      toast.error("Failed to load vendors. Please refresh the page.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    if (!vendors) return [];
    const q = query.toLowerCase();
    return vendors.filter(
      (v) =>
        (v.name || "").toLowerCase().includes(q) ||
        (v.contact_person || "").toLowerCase().includes(q) ||
        (v.email || "").toLowerCase().includes(q)
    );
  }, [vendors, query]);

  const openAdd = () => {
    setForm(emptyForm);
    setModal({ mode: "add" });
  };

  const openEdit = (vendor) => {
    setForm({
      name: vendor.name || "",
      contact_person: vendor.contact_person || "",
      phone: vendor.phone || "",
      email: vendor.email || "",
      address: vendor.address || "",
    });
    setModal({ mode: "edit", vendor });
  };

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error("Vendor name is required");
      return;
    }
    setSaving(true);
    try {
      if (modal.mode === "add") {
        await axios.post(`${API}/vendors`, form);
        toast.success(`Vendor \"${form.name.trim()}\" ditambahkan`);
      } else {
        await axios.put(`${API}/vendors/${modal.vendor.id}`, form);
        toast.success(`Vendor \"${form.name.trim()}\" diperbarui`);
      }
      setModal(null);
      await load();
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to save vendor");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await axios.delete(`${API}/vendors/${deleteTarget.id}`);
      toast.success(`Vendor \"${deleteTarget.name}\" dihapus`);
      setDeleteTarget(null);
      await load();
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to delete vendor");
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
              List Database Vendor
            </h1>

            <div className="sku-toolbar">
              <div className="sku-search">
                <Search size={16} strokeWidth={1.8} className="sku-search-icon" />
                <input
                  type="text"
                  className="input-box sku-search-input"
                  placeholder="Search vendor, contact, email"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  data-testid="vendor-search-input"
                />
              </div>
              <span className="sku-count" data-testid="vendor-count">
                {vendors ? `${filtered.length} vendor` : "Loading..."}
              </span>
              <button
                type="button"
                className="btn btn-primary btn-with-icon"
                onClick={openAdd}
                data-testid="add-vendor-btn"
              >
                <Plus size={15} strokeWidth={2} />
                Add Vendor
              </button>
            </div>

            <div className="vendor-table" data-testid="vendor-table">
              <div className="vendor-table-header">
                <div className="th">No.</div>
                <div className="th">Vendor Name</div>
                <div className="th">Contact Person</div>
                <div className="th">Phone</div>
                <div className="th">Email</div>
                <div className="th">Address</div>
                <div className="th" />
              </div>
              {vendors === null ? (
                <div className="sku-empty">Loading vendors...</div>
              ) : filtered.length === 0 ? (
                <div className="sku-empty" data-testid="vendor-empty">
                  {query ? `No vendor found for \"${query}\"` : "Belum ada vendor. Klik Add Vendor untuk menambahkan."}
                </div>
              ) : (
                filtered.map((v, i) => (
                  <div className="vendor-table-row" key={v.id} data-testid={`vendor-row-${i}`}>
                    <div className="sku-index">{i + 1}</div>
                    <div className="sku-name" data-testid={`vendor-name-${i}`}>{v.name}</div>
                    <div>{v.contact_person || "-"}</div>
                    <div>{v.phone || "-"}</div>
                    <div className="vendor-email">{v.email || "-"}</div>
                    <div className="vendor-address">{v.address || "-"}</div>
                    <div className="td-actions">
                      <button
                        type="button"
                        className="edit-btn"
                        onClick={() => openEdit(v)}
                        title="Edit vendor"
                        aria-label={`Edit ${v.name}`}
                        data-testid={`edit-vendor-${i}`}
                      >
                        <Pencil size={15} strokeWidth={1.8} />
                      </button>
                      <button
                        type="button"
                        className="delete-btn"
                        onClick={() => setDeleteTarget(v)}
                        title="Delete vendor"
                        aria-label={`Delete ${v.name}`}
                        data-testid={`delete-vendor-${i}`}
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
        <div className="modal-overlay" data-testid="vendor-modal">
          <div className="modal-box">
            <div className="modal-head">
              <h3 className="modal-title">{modal.mode === "add" ? "Add Vendor" : "Edit Vendor"}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setModal(null)}
                aria-label="Close"
                data-testid="close-vendor-modal-btn"
              >
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <div className="modal-body">
              <div className="field cp-field">
                <label className="field-label">
                  Vendor Name<span className="req">*</span>
                </label>
                <input
                  type="text"
                  className="input-box"
                  placeholder="e.g. PT Sumber Makmur"
                  value={form.name}
                  onChange={(e) => setField("name", e.target.value)}
                  autoFocus
                  data-testid="vendor-name-input"
                />
              </div>
              <div className="vendor-form-grid">
                <div className="field cp-field">
                  <label className="field-label">Contact Person</label>
                  <input
                    type="text"
                    className="input-box"
                    placeholder="Nama kontak"
                    value={form.contact_person}
                    onChange={(e) => setField("contact_person", e.target.value)}
                    data-testid="vendor-contact-input"
                  />
                </div>
                <div className="field cp-field">
                  <label className="field-label">Phone</label>
                  <input
                    type="text"
                    className="input-box"
                    placeholder="08xx"
                    value={form.phone}
                    onChange={(e) => setField("phone", e.target.value)}
                    data-testid="vendor-phone-input"
                  />
                </div>
              </div>
              <div className="field cp-field">
                <label className="field-label">Email</label>
                <input
                  type="text"
                  className="input-box"
                  placeholder="vendor@email.com"
                  value={form.email}
                  onChange={(e) => setField("email", e.target.value)}
                  data-testid="vendor-email-input"
                />
              </div>
              <div className="field cp-field">
                <label className="field-label">Address</label>
                <input
                  type="text"
                  className="input-box"
                  placeholder="Alamat vendor"
                  value={form.address}
                  onChange={(e) => setField("address", e.target.value)}
                  data-testid="vendor-address-input"
                />
              </div>
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setModal(null)}
                disabled={saving}
                data-testid="cancel-vendor-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSave}
                disabled={saving}
                data-testid="save-vendor-btn"
              >
                {saving ? "Saving..." : modal.mode === "add" ? "Add Vendor" : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modal-overlay" data-testid="delete-vendor-modal">
          <div className="modal-box modal-small">
            <div className="modal-head">
              <h3 className="modal-title">Delete Vendor</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setDeleteTarget(null)}
                aria-label="Close"
                data-testid="close-delete-vendor-btn"
              >
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <div className="modal-body">
              <p className="confirm-text" data-testid="delete-vendor-text">
                Are you sure you want to delete <strong>{deleteTarget.name}</strong>? This action
                cannot be undone.
              </p>
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                data-testid="dismiss-delete-vendor-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmDelete}
                disabled={deleting}
                data-testid="confirm-delete-vendor-btn"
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

export default Vendors;
