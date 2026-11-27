import { NavLink, Outlet } from "react-router-dom";
import { LayoutDashboard, FilePlus2, ScanSearch, Database, ShieldOff, Presentation, ShieldCheck } from "lucide-react";

const links = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/issue", label: "Issue Certificate", icon: FilePlus2 },
  { to: "/verify", label: "Verify Certificate", icon: ScanSearch },
  { to: "/records", label: "Records", icon: Database },
  { to: "/revoke", label: "Revoke", icon: ShieldOff },
  { to: "/guide", label: "Demo Guide", icon: Presentation },
];

export default function Layout() {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <ShieldCheck size={20} color="#fff" />
          </span>
          ChainCert
        </div>
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
        <div className="sidebar-note">
          Demo only: runs on a <strong>local development blockchain</strong>, not a public network. All names and
          institutions are fictional.
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
