import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import axios from "axios";
import { CheckCircle2 } from "lucide-react";
import SelectField from "@/components/fields/SelectField";
import PasswordInput from "@/components/fields/PasswordInput";
import { useAuth } from "@/context/AuthContext";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Register = () => {
  const { user, register } = useAuth();

  const [departments, setDepartments] = useState([]);
  const [fullName, setFullName] = useState("");
  const [department, setDepartment] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await axios.get(`${API}/departments`);
        setDepartments(res.data || []);
      } catch (e) {
        console.error("Failed to load departments", e);
      }
    };
    load();
  }, []);

  if (user) return <Navigate to="/analytics" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (fullName.trim().length < 3) {
      setError("Full name must be at least 3 characters");
      return;
    }
    if (!department) {
      setError("Please select your department");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await register(fullName.trim(), department, password);
      setSuccess(true);
    } catch (err) {
      const detail = err?.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Registration failed. Please try again");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell" data-testid="register-page">
      <div className="auth-card">
        <img src="/assistx-logo.png" alt="AssistX Enterprise" className="auth-logo" />
        <span className="auth-brand-sub">Procurement</span>

        {success ? (
          <div className="auth-success" data-testid="register-success">
            <CheckCircle2 size={44} strokeWidth={1.6} className="auth-success-icon" />
            <h1 className="auth-title" style={{ margin: 0 }}>Registration submitted</h1>
            <p className="auth-sub" style={{ margin: 0 }}>
              Your account <strong>{fullName.trim()}</strong> is awaiting admin approval.
              You will be able to sign in once it has been approved.
            </p>
            <Link to="/login" className="btn btn-primary auth-submit auth-success-btn" data-testid="goto-login-link">
              Go to Sign in
            </Link>
          </div>
        ) : (
          <>
            <h1 className="auth-title">Create an account</h1>
            <p className="auth-sub">
              Your full name will be your login ID. An admin must approve your account before you can sign in.
            </p>

            <form className="auth-form" onSubmit={handleSubmit}>
              {error && (
                <div className="auth-error" data-testid="register-error">
                  {error}
                </div>
              )}
              <div className="field">
                <label className="field-label">
                  Full Name<span className="req">*</span>
                </label>
                <input
                  type="text"
                  className="input-box"
                  placeholder="e.g. Budi Santoso"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoFocus
                  data-testid="register-name-input"
                />
              </div>
              <div className="field">
                <label className="field-label">
                  Department<span className="req">*</span>
                </label>
                <SelectField
                  value={department}
                  options={departments}
                  onChange={setDepartment}
                  placeholder="Select department"
                  testId="register-department-select"
                />
              </div>
              <div className="field">
                <label className="field-label">
                  Password<span className="req">*</span>
                </label>
                <PasswordInput
                  value={password}
                  onChange={setPassword}
                  placeholder="Minimum 6 characters"
                  testId="register-password-input"
                />
              </div>
              <div className="field">
                <label className="field-label">
                  Confirm Password<span className="req">*</span>
                </label>
                <PasswordInput
                  value={confirm}
                  onChange={setConfirm}
                  placeholder="Re-type your password"
                  testId="register-confirm-input"
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary auth-submit"
                disabled={loading}
                data-testid="register-submit-btn"
              >
                {loading ? "Submitting..." : "Register"}
              </button>
            </form>

            <div className="auth-footer">
              Already have an account?{" "}
              <Link to="/login" className="auth-link" data-testid="goto-login-link">
                Sign in
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Register;
