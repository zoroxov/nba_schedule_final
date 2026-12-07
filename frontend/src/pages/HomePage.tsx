import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, CircleAlert, Trophy, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { getGames, getTeams, type Game, type Team } from "../services/api";
import GameCard from "../components/GameCard";
import { addDays, formatISO, isFinished, sortKey } from "../utils/games";

export default function HomePage() {
  const [games, setGames] = useState<Game[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const today = new Date();

    Promise.all([
      getGames({
        start_date: formatISO(addDays(today, -7)),
        end_date: formatISO(today),
        per_page: 100,
      }),
      getTeams(),
    ])
      .then(([gamesData, teamsData]) => {
        setGames(gamesData);
        setTeams(teamsData);
      })
      .catch(() => setError("Не удалось загрузить данные. Проверь, запущен ли backend."))
      .finally(() => setLoading(false));
  }, []);

  const recentGames = games
    .filter(isFinished)
    .sort((a, b) => sortKey(b) - sortKey(a))
    .slice(0, 5);

  return (
    <div className="page">
      <section className="hero">
        <div className="hero-content">
          <div className="eyebrow"><span className="orange-line" /> СЕЗОН 2026–27</div>
          <h1>БАСКЕТБОЛ.<br /><span>БЕЗ ЛИШНИХ СЛОВ.</span></h1>
          <p>Расписание, результаты и команды NBA — в одном месте.</p>
          <Link to="/schedule" className="primary-button">
            Смотреть матчи <ArrowRight size={18} />
          </Link>
        </div>
        <div className="hero-ball" aria-hidden="true">🏀</div>
        <div className="hero-number">01 / NBA</div>
      </section>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon"><CalendarDays size={20} /></div>
          <div className="stat-label">МАТЧЕЙ ЗА 7 ДНЕЙ</div>
          <div className="stat-value">{loading ? "…" : games.length}</div>
          <div className="stat-note">Загружено из backend</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon"><Users size={20} /></div>
          <div className="stat-label">КОМАНДЫ NBA</div>
          <div className="stat-value">{loading ? "…" : teams.length}</div>
          <div className="stat-note">Данные лиги</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon"><Trophy size={20} /></div>
          <div className="stat-label">СЕЗОН</div>
          <div className="stat-value">26<span>/27</span></div>
          <div className="stat-note">Регулярный чемпионат</div>
        </div>
      </section>

      <section className="section">
        <div className="section-heading">
          <div>
            <div className="eyebrow">ЦЕНТР МАТЧЕЙ</div>
            <h2>Последние матчи</h2>
          </div>
          <Link className="text-link" to="/schedule">Все матчи <ArrowRight size={16} /></Link>
        </div>

        {loading && <div className="message-card">Загружаем матчи NBA…</div>}
        {error && <div className="message-card error-message"><CircleAlert size={20} /> {error}</div>}
        {!loading && !error && recentGames.length === 0 && (
          <div className="message-card">За последнюю неделю завершённых матчей нет.</div>
        )}
        <div className="games-list">
          {recentGames.map((game) => <GameCard key={game.id} game={game} />)}
        </div>
      </section>
    </div>
  );
}