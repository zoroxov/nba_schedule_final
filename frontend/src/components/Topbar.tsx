
import { Menu, Search } from "lucide-react";

interface TopbarProps {
  onMenuClick: () => void;
}

export default function Topbar({ onMenuClick }: TopbarProps) {
  return (
    <header className="topbar">
      <button
        className="icon-button menu-button"
        onClick={onMenuClick}
        aria-label="Открыть меню"
      >
        <Menu size={22} />
      </button>

      <div className="topbar-label">BASKETBALL / <span>NBA</span></div>

      <div className="topbar-right">
        <div className="live-indicator">
          <span className="live-dot" />
          NBA SEASON
        </div>
        <button
          className="icon-button search-button"
          onClick={() => document.getElementById("global-search")?.focus()}
          aria-label="Поиск"
        >
          <Search size={19} />
        </button>
      </div>
    </header>
  );
}
