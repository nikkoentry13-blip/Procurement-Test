import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { Search, Plus, Trash2, X, ImagePlus } from "lucide-react";
import TopHeader from "@/components/TopHeader";
import IconSidebar from "@/components/IconSidebar";
import SelectField from "@/components/fields/SelectField";
import { formatID, parseNumeric } from "@/lib/format";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const emptyNewProduct = () => ({
  name: "",
  description: "",
  unit: "Pcs",
  unitPrice: 0,
  status: "Active",
});

const ListSKU = () => {
  const navigate = useNavigate();
  const [products, setProducts] = useState(null);
  const [units, setUnits] = useState([]);
  const [query, setQuery] = useState("");

  const [addOpen, setAddOpen] = useState(false);
  const [newProduct, setNewProduct] = useState(emptyNewProduct);
  const [newFiles, setNewFiles] = useState([]);
  const [savingNew, setSavingNew] = useState(false);
  const newFileInputRef = useRef(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/master-data`);
      setProducts(res.data.products || []);
      setUnits(res.data.units || []);
    } catch (e) {
      console.error("Failed to load SKU data", e);
      toast.error("Failed to load SKU data. Please refresh the page.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!products) return [];
    const q = query.toLowerCase();
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku || "").toLowerCase().includes(q)
    );
  }, [products, query]);

  const resetAddModal = () => {
    newFiles.forEach((f) => URL.revokeObjectURL(f.preview));
    setNewFiles([]);
    setNewProduct(emptyNewProduct());
    setAddOpen(false);
  };

  const handlePickFiles = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remaining = 5 - newFiles.length;
    if (remaining <= 0) {
      toast.error("Maximum 5 photos per product");
      return;
    }
    const accepted = files.slice(0, remaining).map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));
    setNewFiles((prev) => [...prev, ...accepted]);
    if (newFileInputRef.current) newFileInputRef.current.value = "";
  };

  const handleRemoveNewFile = (index) => {
    setNewFiles((prev) => {
      const copy = [...prev];
      URL.revokeObjectURL(copy[index].preview);
      copy.splice(index, 1);
      return copy;
    });
  };

  const handleAddProduct = async () => {
    if (!newProduct.name.trim()) {
      toast.error("Product name is required");
      return;
    }
    setSavingNew(true);
    try {
      const res = await axios.post(`${API}/products`, {
        name: newProduct.name.trim(),
        description: newProduct.description,
        unit: newProduct.unit,
        unit_price: Number(newProduct.unitPrice) || 0,
        status: newProduct.status,
      });
      const createdSku = res.data.sku;

      // Upload photos (if any) right after creation
      let photoFailures = 0;
      for (const item of newFiles) {
        try {
          const formData = new FormData();
          formData.append("file", item.file);
          await axios.post(`${API}/products/${createdSku}/images`, formData, {
            headers: { "Content-Type": "multipart/form-data" },
          });
        } catch (err) {
          photoFailures += 1;
        }
      }

      if (photoFailures > 0) {
        toast.warning(
          `Product ${createdSku} added, but ${photoFailures} photo(s) failed to upload`
        );
      } else {
        toast.success(
          `Product ${createdSku} added successfully${newFiles.length > 0 ? ` with ${newFiles.length} photo(s)` : ""}`
        );
      }
      resetAddModal();
      await load();
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to add product");
    } finally {
      setSavingNew(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await axios.delete(`${API}/products/${deleteTarget.sku}`);
      toast.success(`Product ${deleteTarget.sku} deleted`);
      setDeleteTarget(null);
      await load();
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to delete product");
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
            <a className="breadcrumb-link" href="#sku" data-testid="breadcrumb-link">
              Purchasing
            </a>
            <h1 className="page-title" data-testid="page-title">
              List SKU
            </h1>

            <div className="sku-toolbar">
              <div className="sku-search">
                <Search size={16} strokeWidth={1.8} className="sku-search-icon" />
                <input
                  type="text"
                  className="input-box sku-search-input"
                  placeholder="Search SKU or product name"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  data-testid="sku-search-input"
                />
              </div>
              <div className="sku-toolbar-right">
                <span className="sku-count" data-testid="sku-count">
                  {products ? `${filtered.length} SKU` : "Loading..."}
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-add"
                  onClick={() => setAddOpen(true)}
                  data-testid="add-product-btn"
                >
                  <Plus size={16} strokeWidth={2} />
                  Add Product
                </button>
              </div>
            </div>

            <div className="sku-table" data-testid="sku-table">
              <div className="sku-table-header">
                <div className="th">No.</div>
                <div className="th">SKU Code</div>
                <div className="th">Product Name</div>
                <div className="th">Status</div>
                <div className="th">Unit</div>
                <div className="th th-right">Unit Price</div>
                <div className="th" />
              </div>
              {products === null ? (
                <div className="sku-empty">Loading SKU data...</div>
              ) : filtered.length === 0 ? (
                <div className="sku-empty" data-testid="sku-empty">
                  No SKU found{query ? ` for "${query}"` : ""}
                </div>
              ) : (
                filtered.map((p, i) => (
                  <div className="sku-table-row" key={p.sku || p.name} data-testid={`sku-row-${i}`}>
                    <div className="td sku-index">{i + 1}</div>
                    <div className="td">
                      <button
                        type="button"
                        className="sku-badge sku-badge-link"
                        onClick={() => navigate(`/sku/${p.sku}`)}
                        title="View product detail"
                        data-testid={`sku-link-${i}`}
                      >
                        {p.sku || "-"}
                      </button>
                    </div>
                    <div className="td sku-name">{p.name}</div>
                    <div className="td">
                      <span
                        className={`status-pill ${(p.status || "Active") === "Inactive" ? "inactive" : "active"}`}
                        data-testid={`status-pill-${i}`}
                      >
                        {p.status || "Active"}
                      </span>
                    </div>
                    <div className="td">{p.unit}</div>
                    <div className="td td-right sku-price">Rp {formatID(p.unit_price)}</div>
                    <div className="td td-actions">
                      <button
                        type="button"
                        className="delete-btn"
                        onClick={() => setDeleteTarget(p)}
                        title="Delete product"
                        data-testid={`delete-product-${i}`}
                        aria-label={`Delete ${p.name}`}
                      >
                        <Trash2 size={17} strokeWidth={1.7} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </main>
      </div>

      {/* ---------- Add product modal ---------- */}
      {addOpen && (
        <div className="modal-overlay" data-testid="add-product-modal">
          <div className="modal-box">
            <div className="modal-head">
              <h3 className="modal-title">Add product</h3>
              <button
                type="button"
                className="modal-close"
                onClick={resetAddModal}
                data-testid="close-add-modal"
                aria-label="Close"
              >
                <X size={18} strokeWidth={1.8} />
              </button>
            </div>

            <div className="modal-body">
              <div className="field">
                <label className="field-label">
                  Product name<span className="req">*</span>
                </label>
                <input
                  type="text"
                  className="input-box"
                  placeholder="e.g. Wireless Ergonomic Mouse"
                  value={newProduct.name}
                  onChange={(e) => setNewProduct((f) => ({ ...f, name: e.target.value }))}
                  data-testid="new-name-input"
                />
              </div>
              <div className="field">
                <label className="field-label">Description</label>
                <textarea
                  className="input-box textarea-box"
                  rows={3}
                  placeholder="Describe the product..."
                  value={newProduct.description}
                  onChange={(e) => setNewProduct((f) => ({ ...f, description: e.target.value }))}
                  data-testid="new-description-input"
                />
              </div>
              <div className="modal-row">
                <div className="field">
                  <label className="field-label">Unit</label>
                  <SelectField
                    value={newProduct.unit}
                    options={units}
                    onChange={(v) => setNewProduct((f) => ({ ...f, unit: v }))}
                    placeholder="Select unit"
                    testId="new-unit-select"
                  />
                </div>
                <div className="field">
                  <label className="field-label">Unit price</label>
                  <div className="prefix-group">
                    <span className="prefix-box">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      className="input-box prefix-input"
                      value={formatID(newProduct.unitPrice)}
                      onChange={(e) =>
                        setNewProduct((f) => ({ ...f, unitPrice: parseNumeric(e.target.value) }))
                      }
                      data-testid="new-price-input"
                    />
                  </div>
                </div>
              </div>
              <div className="field">
                <label className="field-label">Status</label>
                <SelectField
                  value={newProduct.status}
                  options={["Active", "Inactive"]}
                  onChange={(v) => setNewProduct((f) => ({ ...f, status: v }))}
                  placeholder="Select status"
                  testId="new-status-select"
                />
              </div>

              <div className="field">
                <label className="field-label">Product images</label>
                <div className="edit-images">
                  {newFiles.map((item, i) => (
                    <div className="edit-image-box" key={item.preview}>
                      <img src={item.preview} alt={`Upload preview ${i + 1}`} />
                      <button
                        type="button"
                        className="img-remove-btn"
                        onClick={() => handleRemoveNewFile(i)}
                        data-testid={`remove-new-image-${i}`}
                        aria-label={`Remove photo ${i + 1}`}
                      >
                        <X size={11} strokeWidth={2.4} />
                      </button>
                    </div>
                  ))}
                  {newFiles.length < 5 && (
                    <button
                      type="button"
                      className="img-upload-box"
                      onClick={() => newFileInputRef.current && newFileInputRef.current.click()}
                      data-testid="new-upload-image-btn"
                    >
                      <ImagePlus size={18} strokeWidth={1.7} />
                      <span>Upload</span>
                    </button>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    style={{ display: "none" }}
                    ref={newFileInputRef}
                    onChange={handlePickFiles}
                    data-testid="new-image-file-input"
                  />
                </div>
                <span className="field-hint">
                  Max 5 photos, 5 MB each. SKU code is generated automatically. Photos are uploaded
                  when you click Save.
                </span>
              </div>
            </div>

            <div className="modal-foot">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={resetAddModal}
                data-testid="cancel-add-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleAddProduct}
                disabled={savingNew}
                data-testid="save-new-product-btn"
              >
                {savingNew ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Delete confirm modal ---------- */}
      {deleteTarget && (
        <div className="modal-overlay" data-testid="delete-confirm-modal">
          <div className="modal-box modal-small">
            <div className="modal-head">
              <h3 className="modal-title">Delete product</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setDeleteTarget(null)}
                aria-label="Close"
              >
                <X size={18} strokeWidth={1.8} />
              </button>
            </div>
            <div className="modal-body">
              <p className="confirm-text">
                Are you sure you want to delete{" "}
                <strong>{deleteTarget.name}</strong> ({deleteTarget.sku})? This action cannot be
                undone.
              </p>
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeleteTarget(null)}
                data-testid="cancel-delete-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleDelete}
                disabled={deleting}
                data-testid="confirm-delete-btn"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ListSKU;
