import { useEffect, useMemo, useState } from "react";
import { CalendarDays, CircleAlert } from "lucide-react";
import { getGames, getTeams, type Game, type Team } from "../services/api";
import GameCard from "../components/GameCard";
import { addDays, formatISO, isFinished, sortKey } from "../utils/games";

type Tab = "all" | "upcoming" | "finished";

const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "Все" },
  { id: "upcoming", label: "Предстоящие" },
  { id: "finished", label: "Завершённые" },
];

export default function SchedulePage() {
  const today = useMemo(() => new Date(), []);
  const [from, setFrom] = useState(formatISO(addDays(today, -2)));
  const [to, setTo] = useState(formatISO(addDays(today, 7)));
  const [teamId, setTeamId] = useState("");
  const [tab, setTab] = useState<Tab>("all");

  const [teams, setTeams] = useState<Team[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getTeams().then(setTeams).catch(() => {});
  }, []);

  useEffect(() => {
    if (from > to) {
      setError("Начальная дата не может быть позже конечной.");
      setGames([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    getGames({ start_date: from, end_date: to, per_page: 100 })
      .then(setGames)
      .catch(() => setError("Не удалось загрузить расписание. Если ошибка повторяется, подожди минуту и обнови страницу."))
      .finally(() => setLoading(false));
  }, [from, to]);

  const visible = useMemo(() => {
    const list = games.filter((game) => {
      if (teamId && String(game.home_team.id) !== teamId && String(game.visitor_team.id) !== teamId) {
        return false;
      }
      if (tab === "finished") return isFinished(game);
      if (tab === "upcoming") return !isFinished(game);
      return true;
    });

    return list.sort((a, b) =>
      tab === "finished" ? sortKey(b) - sortKey(a) : sortKey(a) - sortKey(b)
    );
  }, [games, teamId, tab]);

  return (
    <div className="page">
      <div className="page-heading">
        <div className="eyebrow">NBA / 2026–27</div>
        <h1>Расписание <span>матчей</span></h1>
        <p>Матчи и результаты, полученные из NBA API.</p>
      </div>

      <div className="filters">
        <label className="filter-field">
          <span>С даты</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="filter-field">
          <span>По дату</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <label className="filter-field">
          <span>Команда</span>
          <select value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            <option value="">Все команды</option>
            {[...teams]
              .sort((a, b) => a.full_name.localeCompare(b.full_name))
              .map((team) => (
                <option key={team.id} value={team.id}>{team.full_name}</option>
              ))}
          </select>
        </label>
      </div>

      <div className="tabs">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            className={`tab ${tab === id ? "active" : ""}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="section-heading">
        <h2><CalendarDays size={22} /> Матчи</h2>
        <span className="count-pill">{visible.length} матчей</span>
      </div>

      {loading && <div className="message-card">Загружаем расписание…</div>}
      {error && <div className="message-card error-message"><CircleAlert size={20} />{error}</div>}
      {!loading && !error && visible.length === 0 && (
        <div className="message-card">Матчи по выбранным условиям не найдены.</div>
      )}

      <div className="games-list">
        {visible.map((game) => <GameCard key={game.id} game={game} />)}
      </div>
    </div>
  );
}