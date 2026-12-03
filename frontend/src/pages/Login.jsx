import { useState } from "react";
import { useNavigate, Link, Navigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { CheckCircle2, ArrowLeft } from "lucide-react";
import PasswordInput from "@/components/fields/PasswordInput";
import { useAuth } from "@/context/AuthContext";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Login = () => {
  const navigate = useNavigate();
  const { user, login } = useAuth();

  const [mode, setMode] = useState("login"); // "login" | "forgot" | "forgot-done"
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [forgotId, setForgotId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/analytics" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!loginId.trim() || !password) {
      setError("Please enter your ID and password");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const logged = await login(loginId.trim(), password);
      toast.success(`Welcome, ${logged.full_name}`);
      navigate("/analytics");
    } catch (err) {
      const detail = err?.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Unable to sign in. Please try again");
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    if (!forgotId.trim()) {
      setError("Please enter your ID (full name)");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await axios.post(`${API}/auth/forgot-password`, { login_id: forgotId.trim() });
      setMode("forgot-done");
    } catch (err) {
      const detail = err?.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Failed to submit reset request");
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next) => {
    setMode(next);
    setError("");
  };

  return (
    <div className="auth-shell" data-testid="login-page">
      <div className="auth-card">
        <img src="/assistx-logo.png" alt="AssistX Enterprise" className="auth-logo" />
        <span className="auth-brand-sub">Procurement</span>

        {mode === "login" && (
          <>
            <h1 className="auth-title">Sign in</h1>
            <p className="auth-sub">Use your registered full name as ID to continue.</p>

            <form className="auth-form" onSubmit={handleSubmit}>
              {error && (
                <div className="auth-error" data-testid="login-error">
                  {error}
                </div>
              )}
              <div className="field">
                <label className="field-label">ID (Full Name)</label>
                <input
                  type="text"
                  className="input-box"
                  placeholder="e.g. Admin"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  autoFocus
                  data-testid="login-id-input"
                />
              </div>
              <div className="field">
                <label className="field-label">Password</label>
                <PasswordInput
                  value={password}
                  onChange={setPassword}
                  placeholder="Your password"
                  testId="login-password-input"
                />
                <div className="forgot-row">
                  <button
                    type="button"
                    className="link-btn forgot-link"
                    onClick={() => switchMode("forgot")}
                    data-testid="forgot-password-link"
                  >
                    Forgot password?
                  </button>
                </div>
              </div>
              <button
                type="submit"
                className="btn btn-primary auth-submit"
                disabled={loading}
                data-testid="login-submit-btn"
              >
                {loading ? "Signing in..." : "Sign in"}
              </button>
            </form>

            <div className="auth-footer">
              Don&apos;t have an account?{" "}
              <Link to="/register" className="auth-link" data-testid="goto-register-link">
                Register
              </Link>
            </div>
          </>
        )}

        {mode === "forgot" && (
          <>
            <h1 className="auth-title">Forgot password</h1>
            <p className="auth-sub">
              Enter your ID (full name). A reset request will be sent to the administrator, who
              will give you a temporary password.
            </p>

            <form className="auth-form" onSubmit={handleForgot}>
              {error && (
                <div className="auth-error" data-testid="forgot-error">
                  {error}
                </div>
              )}
              <div className="field">
                <label className="field-label">ID (Full Name)</label>
                <input
                  type="text"
                  className="input-box"
                  placeholder="e.g. Budi Santoso"
                  value={forgotId}
                  onChange={(e) => setForgotId(e.target.value)}
                  autoFocus
                  data-testid="forgot-id-input"
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary auth-submit"
                disabled={loading}
                data-testid="forgot-submit-btn"
              >
                {loading ? "Submitting..." : "Request Reset"}
              </button>
            </form>

            <div className="auth-footer">
              <button
                type="button"
                className="link-btn auth-back-link"
                onClick={() => switchMode("login")}
                data-testid="back-to-login-link"
              >
                <ArrowLeft size={14} strokeWidth={2} />
                Back to sign in
              </button>
            </div>
          </>
        )}

        {mode === "forgot-done" && (
          <div className="auth-success" data-testid="forgot-success">
            <CheckCircle2 size={44} strokeWidth={1.6} className="auth-success-icon" />
            <h1 className="auth-title" style={{ margin: 0 }}>Reset request submitted</h1>
            <p className="auth-sub" style={{ margin: 0 }}>
              Please contact your administrator to receive a <strong>temporary password</strong>.
              You will be asked to set a new password after signing in with it.
            </p>
            <button
              type="button"
              className="btn btn-primary auth-submit auth-success-btn"
              onClick={() => switchMode("login")}
              data-testid="forgot-done-back-btn"
            >
              Back to Sign in
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Login;
