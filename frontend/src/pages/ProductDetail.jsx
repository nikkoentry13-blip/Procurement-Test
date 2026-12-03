import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { PenLine, X, ImagePlus } from "lucide-react";
import TopHeader from "@/components/TopHeader";
import IconSidebar from "@/components/IconSidebar";
import SelectField from "@/components/fields/SelectField";
import { formatID, parseNumeric } from "@/lib/format";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const DESCRIPTION_LIMIT = 160;

const ProductDetail = () => {
  const { sku } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  const handleUploadImages = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remaining = 5 - (product?.images?.length || 0);
    if (remaining <= 0) {
      toast.error("Maximum 5 images per product");
      return;
    }
    setUploading(true);
    try {
      let latest = product;
      for (const file of files.slice(0, remaining)) {
        const formData = new FormData();
        formData.append("file", file);
        const res = await axios.post(`${API}/products/${sku}/images`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        latest = res.data;
      }
      setProduct(latest);
      toast.success("Photo uploaded successfully");
    } catch (err) {
      const detail = err?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to upload photo");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemoveImage = async (index) => {
    try {
      const res = await axios.delete(`${API}/products/${sku}/images/${index}`);
      setProduct(res.data);
      toast.success("Photo removed");
    } catch (err) {
      const detail = err?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to remove photo");
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, masterRes] = await Promise.all([
        axios.get(`${API}/products/${sku}`),
        axios.get(`${API}/master-data`),
      ]);
      setProduct(prodRes.data);
      setUnits(masterRes.data.units || []);
    } catch (e) {
      if (e?.response?.status === 404) {
        setNotFound(true);
      } else {
        console.error("Failed to load product", e);
        toast.error("Failed to load product. Please refresh the page.");
      }
    } finally {
      setLoading(false);
    }
  }, [sku]);

  useEffect(() => {
    load();
  }, [load]);

  const openEdit = () => {
    setEditForm({
      name: product.name,
      description: product.description || "",
      unit: product.unit || "Pcs",
      unitPrice: product.unit_price || 0,
      status: product.status || "Active",
    });
    setEditOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!editForm.name.trim()) {
      toast.error("Product name is required");
      return;
    }
    setSavingEdit(true);
    try {
      const res = await axios.put(`${API}/products/${sku}`, {
        name: editForm.name.trim(),
        description: editForm.description,
        unit: editForm.unit,
        unit_price: Number(editForm.unitPrice) || 0,
        status: editForm.status,
      });
      setProduct(res.data);
      setEditOpen(false);
      toast.success("Product updated successfully");
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to update product");
    } finally {
      setSavingEdit(false);
    }
  };

  const description = product?.description || "";
  const isLong = description.length > DESCRIPTION_LIMIT;
  const shownDescription =
    isLong && !expanded ? `${description.slice(0, DESCRIPTION_LIMIT).trimEnd()}` : description;

  return (
    <div className="app-shell">
      <TopHeader />
      <div className="body-wrap">
        <IconSidebar />
        <main className="main-area">
          <div className="content-card">
            <a
              className="breadcrumb-link"
              href="#products"
              onClick={(e) => {
                e.preventDefault();
                navigate("/sku");
              }}
              data-testid="breadcrumb-link"
            >
              Products
            </a>

            {loading ? (
              <div className="detail-loading" data-testid="detail-loading">Loading product...</div>
            ) : notFound ? (
              <div className="detail-loading" data-testid="detail-not-found">
                Product not found.{" "}
                <button type="button" className="link-btn" onClick={() => navigate("/sku")}>
                  Back to Product List
                </button>
              </div>
            ) : (
              <>
                <div className="detail-title-row">
                  <h1 className="page-title detail-title" data-testid="product-title">
                    {product.name}
                  </h1>
                  <span
                    className={`status-badge${(product.status || "Active") === "Inactive" ? " inactive" : ""}`}
                    data-testid="product-status"
                  >
                    {product.status || "Active"}
                  </span>
                </div>

                <div className="detail-card">
                  <div className="detail-section-head">
                    <h2 className="detail-section-title">Product information</h2>
                    <button
                      type="button"
                      className="edit-btn"
                      onClick={openEdit}
                      data-testid="edit-product-btn"
                      aria-label="Edit product"
                    >
                      <PenLine size={18} strokeWidth={1.7} />
                    </button>
                  </div>

                  <div className="info-rows">
                    <div className="info-row">
                      <div className="info-label">Product name</div>
                      <div className="info-value" data-testid="info-product-name">{product.name}</div>
                    </div>
                    <div className="info-row">
                      <div className="info-label">Product code / SKU</div>
                      <div className="info-value" data-testid="info-product-sku">{product.sku}</div>
                    </div>
                    <div className="info-row">
                      <div className="info-label">Description</div>
                      <div className="info-value info-description" data-testid="info-product-description">
                        {shownDescription || "-"}
                        {isLong && !expanded && (
                          <>
                            {" "}
                            <button
                              type="button"
                              className="see-more-link"
                              onClick={() => setExpanded(true)}
                              data-testid="see-more-btn"
                            >
                              See more
                            </button>
                          </>
                        )}
                        {isLong && expanded && (
                          <>
                            {" "}
                            <button
                              type="button"
                              className="see-more-link"
                              onClick={() => setExpanded(false)}
                              data-testid="see-less-btn"
                            >
                              See less
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="info-row">
                      <div className="info-label">Unit</div>
                      <div className="info-value" data-testid="info-product-unit">{product.unit}</div>
                    </div>
                    <div className="info-row">
                      <div className="info-label">Unit price</div>
                      <div className="info-value" data-testid="info-product-price">
                        Rp {formatID(product.unit_price)}
                      </div>
                    </div>
                  </div>

                  <h2 className="detail-section-title images-title">Product images</h2>
                  <div className="product-images" data-testid="product-images">
                    {(product.images || []).map((url, i) => (
                      <div className="product-image-box" key={i}>
                        <img src={url} alt={`${product.name} ${i + 1}`} loading="lazy" />
                      </div>
                    ))}
                    {(!product.images || product.images.length === 0) && (
                      <div className="detail-loading">No images available</div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </main>
      </div>

      {/* ---------- Edit modal ---------- */}
      {editOpen && editForm && (
        <div className="modal-overlay" data-testid="edit-product-modal">
          <div className="modal-box">
            <div className="modal-head">
              <h3 className="modal-title">Edit product</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setEditOpen(false)}
                data-testid="close-edit-modal"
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
                  value={editForm.name}
                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                  data-testid="edit-name-input"
                />
              </div>
              <div className="field">
                <label className="field-label">Description</label>
                <textarea
                  className="input-box textarea-box"
                  rows={4}
                  value={editForm.description}
                  onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
                  data-testid="edit-description-input"
                />
              </div>
              <div className="modal-row">
                <div className="field">
                  <label className="field-label">Unit</label>
                  <SelectField
                    value={editForm.unit}
                    options={units}
                    onChange={(v) => setEditForm((f) => ({ ...f, unit: v }))}
                    placeholder="Select unit"
                    testId="edit-unit-select"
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
                      value={formatID(editForm.unitPrice)}
                      onChange={(e) =>
                        setEditForm((f) => ({ ...f, unitPrice: parseNumeric(e.target.value) }))
                      }
                      data-testid="edit-price-input"
                    />
                  </div>
                </div>
              </div>

              <div className="field">
                <label className="field-label">Status</label>
                <SelectField
                  value={editForm.status}
                  options={["Active", "Inactive"]}
                  onChange={(v) => setEditForm((f) => ({ ...f, status: v }))}
                  placeholder="Select status"
                  testId="edit-status-select"
                />
                <span className="field-hint">
                  Inactive products cannot be selected in a purchase request.
                </span>
              </div>

              <div className="field">
                <label className="field-label">Product images</label>
                <div className="edit-images">
                  {(product.images || []).map((url, i) => (
                    <div className="edit-image-box" key={i}>
                      <img src={url} alt={`Product ${i + 1}`} />
                      <button
                        type="button"
                        className="img-remove-btn"
                        onClick={() => handleRemoveImage(i)}
                        data-testid={`remove-image-${i}`}
                        aria-label={`Remove photo ${i + 1}`}
                      >
                        <X size={11} strokeWidth={2.4} />
                      </button>
                    </div>
                  ))}
                  {(product.images || []).length < 5 && (
                    <button
                      type="button"
                      className="img-upload-box"
                      onClick={() => fileInputRef.current && fileInputRef.current.click()}
                      disabled={uploading}
                      data-testid="upload-image-btn"
                    >
                      <ImagePlus size={18} strokeWidth={1.7} />
                      <span>{uploading ? "Uploading..." : "Upload"}</span>
                    </button>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    style={{ display: "none" }}
                    ref={fileInputRef}
                    onChange={handleUploadImages}
                    data-testid="image-file-input"
                  />
                </div>
                <span className="field-hint">
                  Max 5 photos, 5 MB each. Photo changes are applied immediately.
                </span>
              </div>
            </div>

            <div className="modal-foot">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setEditOpen(false)}
                data-testid="cancel-edit-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSaveEdit}
                disabled={savingEdit}
                data-testid="save-product-btn"
              >
                {savingEdit ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductDetail;
