import { useNavigate, useLocation } from "react-router-dom";
import { BarChart3, ClipboardList, Package, Wallet, Building2, Users, Contact, FolderKanban, PackageSearch, Receipt } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const SECTIONS = [
  {
    title: "OVERVIEW",
    items: [
      {
        id: "analytics",
        label: "Analytics",
        icon: BarChart3,
        path: "/analytics",
        match: (p) => p.startsWith("/analytics"),
      },
    ],
  },
  {
    title: "ACTIVITIES",
    items: [
      {
        id: "monitoring",
        label: "Monitoring PR",
        icon: ClipboardList,
        path: "/submitted",
        match: (p) => p.startsWith("/submitted") || p === "/",
      },
      {
        id: "perangkat",
        label: "Monitoring Pengadaan Perangkat",
        icon: PackageSearch,
        path: "/items",
        match: (p) => p.startsWith("/items"),
      },
      {
        id: "payments",
        label: "Payment List",
        icon: Receipt,
        path: "/payments",
        match: (p) => p.startsWith("/payments"),
      },
      {
        id: "budget",
        label: "Budget per Dept",
        icon: Wallet,
        path: "/budget",
        adminOnly: true,
        match: (p) => p.startsWith("/budget"),
      },
    ],
  },
  {
    title: "DATABASE",
    items: [
      {
        id: "katalog",
        label: "Katalog Barang",
        icon: Package,
        path: "/sku",
        match: (p) => p.startsWith("/sku"),
      },
      {
        id: "clients",
        label: "List Client Name",
        icon: Contact,
        path: "/clients",
        match: (p) => p.startsWith("/clients"),
      },
      {
        id: "projects",
        label: "List Detail Project",
        icon: FolderKanban,
        path: "/projects",
        match: (p) => p.startsWith("/projects"),
      },
      {
        id: "vendors",
        label: "List Database Vendor",
        icon: Building2,
        path: "/vendors",
        adminOnly: true,
        match: (p) => p.startsWith("/vendors"),
      },
    ],
  },
  {
    title: "SETTINGS",
    items: [
      {
        id: "users",
        label: "User Management",
        icon: Users,
        path: "/users",
        adminOnly: true,
        match: (p) => p.startsWith("/users"),
      },
    ],
  },
];

const IconSidebar = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { isAdmin } = useAuth();

  return (
    <aside className="sidebar-single" data-testid="icon-sidebar">
      <nav className="sidebar-nav">
        {SECTIONS.map((section) => {
          const items = section.items.filter((it) => !it.adminOnly || isAdmin);
          if (items.length === 0) return null;
          return (
            <div className="sidebar-section" key={section.title}>
              <div className="sidebar-section-title">{section.title}</div>
              {items.map((item) => {
                const Icon = item.icon;
                const active = item.match(pathname);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`sidebar-link${active ? " active" : ""}`}
                    onClick={() => navigate(item.path)}
                    data-testid={`menu-${item.id}`}
                  >
                    <Icon size={17} strokeWidth={1.8} className="sidebar-link-icon" />
                    <span className="sidebar-link-label">{item.label}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="sidebar-footer" data-testid="sidebar-footer">
        AssistX Enterprise
      </div>
    </aside>
  );
};

export default IconSidebar;
