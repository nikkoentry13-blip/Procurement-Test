import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, Bell, LogOut, KeyRound, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";

const DOT_COLORS = [
  "#F04438", "#FDB022", "#12B76A",
  "#2E90FA", "#7A5AF8", "#EE46BC",
  "#F79009", "#12B76A", "#2E90FA",
];

const initialsOf = (name) => {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

const TopHeader = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [menuOpen, setMenuOpen] = useState(false);
  const [showChangePw, setShowChangePw] = useState(false);
  const menuRef = useRef(null);

  const mustChange = Boolean(user?.must_change_password);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    toast.info("You have been logged out");
    navigate("/login");
  };

  return (
    <header className="top-header" data-testid="top-header">
      <div className="brand" data-testid="brand-logo">
        <div className="brand-block">
          <img
            src="/assistx-logo.png"
            alt="AssistX Enterprise"
            className="brand-logo-img"
          />
          <span className="brand-sub">Procurement</span>
        </div>
      </div>

      <div className="header-right">
        <button type="button" className="header-icon-btn" data-testid="header-plus-btn" aria-label="Create new">
          <Plus size={20} strokeWidth={1.8} />
        </button>
        <button type="button" className="header-icon-btn" data-testid="header-search-btn" aria-label="Search">
          <Search size={18} strokeWidth={1.8} />
        </button>
        <button type="button" className="header-icon-btn bell-btn" data-testid="header-bell-btn" aria-label="Notifications">
          <Bell size={18} strokeWidth={1.8} />
          <span className="bell-badge">9+</span>
        </button>
        <button type="button" className="header-icon-btn" data-testid="header-apps-btn" aria-label="Apps">
          <span className="apps-grid">
            {DOT_COLORS.map((c, i) => (
              <span key={i} className="apps-dot" style={{ backgroundColor: c }} />
            ))}
          </span>
        </button>

        <div className="user-chip-wrap" ref={menuRef}>
          <button
            type="button"
            className="user-chip user-chip-btn"
            onClick={() => setMenuOpen((o) => !o)}
            data-testid="user-profile"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <div className="avatar avatar-fallback">{initialsOf(user?.full_name)}</div>
            <div className="user-meta">
              <span className="user-name" data-testid="header-user-name">
                {user?.full_name || "-"}
              </span>
              <span className="user-company" data-testid="header-user-department">
                {user?.department || "-"}
              </span>
            </div>
            <ChevronDown size={15} strokeWidth={1.8} className={`user-chevron${menuOpen ? " open" : ""}`} />
          </button>

          {menuOpen && (
            <div className="user-menu" role="menu" data-testid="user-menu">
              <button
                type="button"
                className="user-menu-item"
                onClick={() => {
                  setMenuOpen(false);
                  setShowChangePw(true);
                }}
                data-testid="menu-change-password-btn"
              >
                <KeyRound size={15} strokeWidth={1.8} />
                Change Password
              </button>
              <button
                type="button"
                className="user-menu-item danger"
                onClick={handleLogout}
                data-testid="menu-logout-btn"
              >
                <LogOut size={15} strokeWidth={1.8} />
                Log out
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className="header-icon-btn logout-btn"
          onClick={handleLogout}
          title="Log out"
          aria-label="Log out"
          data-testid="header-logout-btn"
        >
          <LogOut size={18} strokeWidth={1.8} />
        </button>
      </div>

      {(showChangePw || mustChange) && (
        <ChangePasswordModal
          forced={mustChange}
          onClose={() => setShowChangePw(false)}
        />
      )}
    </header>
  );
};

export default TopHeader;
