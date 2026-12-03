import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import dayjs from "dayjs";
import { Trash2, Plus, X, KeyRound, Copy } from "lucide-react";
import TopHeader from "@/components/TopHeader";
import IconSidebar from "@/components/IconSidebar";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const statusClass = (status) => {
  const s = (status || "").toLowerCase();
  if (s === "pending") return "status-pill pending";
  if (s === "approved") return "status-pill approved";
  if (s === "rejected") return "status-pill rejected";
  return "status-pill";
};

const UserManagement = () => {
  const [users, setUsers] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [newDept, setNewDept] = useState("");
  const [addingDept, setAddingDept] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [tempInfo, setTempInfo] = useState(null); // {name, password}

  const loadUsers = async () => {
    try {
      const res = await axios.get(`${API}/users`);
      setUsers(res.data || []);
    } catch (e) {
      console.error("Failed to load users", e);
      toast.error("Failed to load users. Please refresh the page.");
    }
  };

  const loadDepartments = async () => {
    try {
      const res = await axios.get(`${API}/departments`);
      setDepartments(res.data || []);
    } catch (e) {
      console.error("Failed to load departments", e);
    }
  };

  useEffect(() => {
    loadUsers();
    loadDepartments();
  }, []);

  const handleApprove = async (u) => {
    setBusyId(u.id);
    try {
      await axios.post(`${API}/users/${u.id}/approve`);
      toast.success(`${u.full_name} has been approved`);
      await loadUsers();
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to approve user");
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (u) => {
    setBusyId(u.id);
    try {
      await axios.post(`${API}/users/${u.id}/reject`);
      toast.success(`${u.full_name} has been rejected`);
      await loadUsers();
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to reject user");
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await axios.delete(`${API}/users/${removeTarget.id}`);
      toast.success(`${removeTarget.full_name} has been removed`);
      setRemoveTarget(null);
      await loadUsers();
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to remove user");
    } finally {
      setRemoving(false);
    }
  };

  const handleResetPassword = async (u) => {
    setBusyId(u.id);
    try {
      const res = await axios.post(`${API}/users/${u.id}/reset-password`);
      setTempInfo({ name: u.full_name, password: res.data.temp_password });
      await loadUsers();
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to reset password");
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyTemp = async () => {
    try {
      await navigator.clipboard.writeText(tempInfo?.password || "");
      toast.success("Temporary password copied");
    } catch {
      toast.error("Failed to copy. Please copy it manually");
    }
  };

  const handleAddDepartment = async () => {
    const name = newDept.trim();
    if (!name) {
      toast.error("Department name is required");
      return;
    }
    setAddingDept(true);
    try {
      const res = await axios.post(`${API}/departments`, { name });
      setDepartments(res.data || []);
      setNewDept("");
      toast.success(`Department \"${name}\" added`);
    } catch (e) {
      const detail = e?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to add department");
    } finally {
      setAddingDept(false);
    }
  };

  return (
    <div className="app-shell">
      <TopHeader />
      <div className="body-wrap">
        <IconSidebar />
        <main className="main-area">
          <div className="content-card">
            <a className="breadcrumb-link" href="#admin" data-testid="breadcrumb-link">
              Administration
            </a>
            <h1 className="page-title" data-testid="page-title">
              User Management
            </h1>

            <h2 className="detail-section-title um-section-title">Users</h2>
            <div className="um-table" data-testid="users-table">
              <div className="um-table-header">
                <div>No.</div>
                <div>Full Name</div>
                <div>Department</div>
                <div>Role</div>
                <div>Status</div>
                <div>Registered</div>
                <div className="um-actions-head">Actions</div>
              </div>
              {users === null ? (
                <div className="sku-empty">Loading users...</div>
              ) : users.length === 0 ? (
                <div className="sku-empty" data-testid="users-empty">
                  No users registered yet
                </div>
              ) : (
                users.map((u, i) => (
                  <div className="um-table-row" key={u.id} data-testid={`user-row-${i}`}>
                    <div className="sku-index">{i + 1}</div>
                    <div className="sku-name" data-testid={`user-name-${i}`}>{u.full_name}</div>
                    <div>{u.department || "-"}</div>
                    <div>{u.role}</div>
                    <div>
                      <span className={statusClass(u.status)} data-testid={`user-status-${i}`}>
                        {u.status}
                      </span>
                      {u.reset_requested && (
                        <span className="status-pill reset" data-testid={`user-reset-requested-${i}`}>
                          Reset requested
                        </span>
                      )}
                    </div>
                    <div>
                      {u.created_at ? dayjs(u.created_at).format("D MMM YYYY, HH:mm") : "-"}
                    </div>
                    <div className="um-actions">
                      {u.role === "Admin" ? (
                        <span className="um-no-action">-</span>
                      ) : (
                        <>
                          {u.reset_requested && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm btn-with-icon"
                              onClick={() => handleResetPassword(u)}
                              disabled={busyId === u.id}
                              data-testid={`reset-password-${i}`}
                            >
                              <KeyRound size={13} strokeWidth={1.9} />
                              Reset Password
                            </button>
                          )}
                          {u.status !== "Approved" && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleApprove(u)}
                              disabled={busyId === u.id}
                              data-testid={`approve-user-${i}`}
                            >
                              Approve
                            </button>
                          )}
                          {u.status === "Pending" && (
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              onClick={() => handleReject(u)}
                              disabled={busyId === u.id}
                              data-testid={`reject-user-${i}`}
                            >
                              Reject
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm btn-with-icon"
                            onClick={() => setRemoveTarget(u)}
                            disabled={busyId === u.id}
                            data-testid={`remove-user-${i}`}
                          >
                            <Trash2 size={14} strokeWidth={1.8} />
                            Remove
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            <h2 className="detail-section-title um-section-title">Departments</h2>
            <div className="dept-card" data-testid="departments-card">
              <p className="dept-hint">
                Departments are used for user registration and the Purchase Request form.
              </p>
              <div className="dept-chips" data-testid="departments-list">
                {departments.map((d, i) => (
                  <span className="dept-chip" key={d} data-testid={`department-chip-${i}`}>
                    {d}
                  </span>
                ))}
              </div>
              <div className="dept-add-row">
                <input
                  type="text"
                  className="input-box"
                  placeholder="New department name"
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAddDepartment();
                  }}
                  data-testid="new-department-input"
                />
                <button
                  type="button"
                  className="btn btn-primary btn-with-icon"
                  onClick={handleAddDepartment}
                  disabled={addingDept}
                  data-testid="add-department-btn"
                >
                  <Plus size={15} strokeWidth={2} />
                  {addingDept ? "Adding..." : "Add"}
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>

      {removeTarget && (
        <div className="modal-overlay" data-testid="remove-confirm-modal">
          <div className="modal-box modal-small">
            <div className="modal-head">
              <h3 className="modal-title">Remove User</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setRemoveTarget(null)}
                aria-label="Close"
                data-testid="close-remove-modal-btn"
              >
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <div className="modal-body">
              <p className="confirm-text" data-testid="remove-confirm-text">
                Are you sure you want to remove <strong>{removeTarget.full_name}</strong> (
                {removeTarget.department})? This user will no longer be able to sign in.
              </p>
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setRemoveTarget(null)}
                disabled={removing}
                data-testid="dismiss-remove-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmRemove}
                disabled={removing}
                data-testid="confirm-remove-btn"
              >
                {removing ? "Removing..." : "Yes, Remove"}
              </button>
            </div>
          </div>
        </div>
      )}
      {tempInfo && (
        <div className="modal-overlay" data-testid="temp-password-modal">
          <div className="modal-box modal-small">
            <div className="modal-head">
              <h3 className="modal-title">Temporary Password</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setTempInfo(null)}
                aria-label="Close"
                data-testid="close-temp-password-btn"
              >
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <div className="modal-body">
              <p className="confirm-text">
                Share this temporary password with <strong>{tempInfo.name}</strong> securely.
                They must set a new password at their next sign in. This password is shown only
                once.
              </p>
              <div className="temp-pass-row">
                <code className="temp-pass-box" data-testid="temp-password-value">
                  {tempInfo.password}
                </code>
                <button
                  type="button"
                  className="btn btn-secondary btn-with-icon"
                  onClick={handleCopyTemp}
                  data-testid="copy-temp-password-btn"
                >
                  <Copy size={14} strokeWidth={1.8} />
                  Copy
                </button>
              </div>
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setTempInfo(null)}
                data-testid="done-temp-password-btn"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManagement;
