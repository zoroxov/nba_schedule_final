import { Link, Outlet } from "react-router-dom";
import { Activity, LogIn, LogOut, UserRound } from "lucide-react";
import Sidebar from "./Sidebar";
import { useAuth } from "../context/AuthContext";

export default function Layout() {
  const { user, loading, logout } = useAuth();

  return (
    <div className="app-shell">
      <header className="site-header">
        <Link to="/" className="brand">
          <div className="brand-icon">
            <Activity size={25} />
          </div>
          <div>
            <div className="brand-name">
              NBA<span> SCHEDULE</span>
            </div>
            <div className="brand-subtitle">BASKETBALL HUB</div>
          </div>
        </Link>

        <div className="header-right">
          <div className="header-season">
            <span className="live-dot" />
            NBA SEASON 2026–27
          </div>

          {!loading && user && (
            <div className="user-box">
              <span className="user-chip">
                <UserRound size={15} />
                {user.username}
                {user.role === "admin" && <em>ADMIN</em>}
              </span>
              <button className="header-button" onClick={logout} title="Выйти">
                <LogOut size={16} />
                <span>Выйти</span>
              </button>
            </div>
          )}

          {!loading && !user && (
            <div className="user-box">
              <Link to="/login" className="header-button">
                <LogIn size={16} />
                <span>Войти</span>
              </Link>
              <Link to="/register" className="header-button accent">
                Регистрация
              </Link>
            </div>
          )}
        </div>
      </header>

      <div className="nav-container">
        <Sidebar />
      </div>

      <main className="page-container">
        <Outlet />
      </main>

      <footer className="footer">
        <span>NBA SCHEDULE</span>
        <span>Информационный баскетбольный портал</span>
      </footer>
    </div>
  );
}
