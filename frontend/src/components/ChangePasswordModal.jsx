import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { X, ShieldAlert } from "lucide-react";
import PasswordInput from "@/components/fields/PasswordInput";
import { useAuth } from "@/context/AuthContext";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export const ChangePasswordModal = ({ forced = false, onClose }) => {
  const { updateUser } = useAuth();
  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!oldPw) {
      setError(forced ? "Enter your temporary password" : "Enter your current password");
      return;
    }
    if (newPw.length < 6) {
      setError("New password must be at least 6 characters");
      return;
    }
    if (newPw !== confirmPw) {
      setError("New passwords do not match");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await axios.post(`${API}/auth/change-password`, {
        old_password: oldPw,
        new_password: newPw,
      });
      updateUser(res.data.user);
      toast.success("Password updated successfully");
      if (onClose) onClose();
    } catch (err) {
      const detail = err?.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Failed to update password");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" data-testid="change-password-modal">
      <div className="modal-box modal-small">
        <div className="modal-head">
          <h3 className="modal-title">{forced ? "Set a New Password" : "Change Password"}</h3>
          {!forced && (
            <button
              type="button"
              className="modal-close"
              onClick={onClose}
              aria-label="Close"
              data-testid="close-change-password-btn"
            >
              <X size={18} strokeWidth={2} />
            </button>
          )}
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {forced && (
              <div className="forced-pw-notice" data-testid="forced-password-notice">
                <ShieldAlert size={17} strokeWidth={1.9} />
                <span>
                  You are signed in with a temporary password. Please set a new password to
                  continue.
                </span>
              </div>
            )}
            {error && (
              <div className="auth-error" data-testid="change-password-error">
                {error}
              </div>
            )}
            <div className="field cp-field">
              <label className="field-label">
                {forced ? "Temporary Password" : "Current Password"}
                <span className="req">*</span>
              </label>
              <PasswordInput
                value={oldPw}
                onChange={setOldPw}
                placeholder={forced ? "Temporary password from admin" : "Your current password"}
                testId="old-password-input"
                autoFocus
              />
            </div>
            <div className="field cp-field">
              <label className="field-label">
                New Password<span className="req">*</span>
              </label>
              <PasswordInput
                value={newPw}
                onChange={setNewPw}
                placeholder="Minimum 6 characters"
                testId="new-password-input"
              />
            </div>
            <div className="field cp-field">
              <label className="field-label">
                Confirm New Password<span className="req">*</span>
              </label>
              <PasswordInput
                value={confirmPw}
                onChange={setConfirmPw}
                placeholder="Re-type the new password"
                testId="confirm-password-input"
              />
            </div>
          </div>
          <div className="modal-foot">
            {!forced && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={saving}
                data-testid="cancel-change-password-btn"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving}
              data-testid="save-password-btn"
            >
              {saving ? "Saving..." : "Save Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ChangePasswordModal;
