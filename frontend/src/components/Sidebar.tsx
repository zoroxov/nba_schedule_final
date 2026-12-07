import { NavLink } from "react-router-dom";
import {
  CalendarDays,
  ChartNoAxesCombined,
  Heart,
  House,
  ShieldCheck,
  Users,
  UserRound,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const links = [
  { to: "/", label: "Главная", icon: House },
  { to: "/schedule", label: "Расписание", icon: CalendarDays },
  { to: "/teams", label: "Команды", icon: Users },
  { to: "/players", label: "Игроки", icon: UserRound },
  { to: "/standings", label: "Таблица", icon: ChartNoAxesCombined },
  { to: "/favorites", label: "Избранное", icon: Heart },
];

export default function Sidebar() {
  const { user } = useAuth();

  const items =
    user?.role === "admin"
      ? [...links, { to: "/admin", label: "Админ-панель", icon: ShieldCheck }]
      : links;

  return (
    <nav className="navigation">
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/"}
          className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
        >
          <Icon size={18} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
