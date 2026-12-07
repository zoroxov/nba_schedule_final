import { useEffect, useMemo, useState } from "react";
import { CalendarDays, CircleAlert, Heart } from "lucide-react";
import { Link } from "react-router-dom";
import { getGames, getTeams, type Game, type Team } from "../services/api";
import { useFavorites } from "../context/FavoritesContext";
import FavoriteButton from "../components/FavoriteButton";
import GameCard from "../components/GameCard";
import { addDays, formatISO, sortKey } from "../utils/games";

export default function FavoritesPage() {
  const { ids } = useFavorites();

  const [teams, setTeams] = useState<Team[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const today = new Date();

    Promise.all([
      getTeams(),
      getGames({
        start_date: formatISO(addDays(today, -1)),
        end_date: formatISO(addDays(today, 5)),
        per_page: 100,
      }),
    ])
      .then(([teamsData, gamesData]) => {
        setTeams(teamsData);
        setGames(gamesData);
      })
      .catch(() => setError("Не удалось загрузить данные. Попробуйте обновить страницу."))
      .finally(() => setLoading(false));
  }, []);

  const favoriteTeams = useMemo(
    () => teams.filter((team) => ids.includes(team.id)),
    [teams, ids]
  );

  const favoriteGames = useMemo(
    () =>
      games
        .filter((g) => ids.includes(g.home_team.id) || ids.includes(g.visitor_team.id))
        .sort((a, b) => sortKey(a) - sortKey(b)),
    [games, ids]
  );

  return (
    <div className="page">
      <div className="page-heading">
        <div className="eyebrow">ЛИЧНЫЙ РАЗДЕЛ</div>
        <h1>Избранное</h1>
        <p>Ваши команды и их ближайшие матчи.</p>
      </div>

      {loading && <div className="message-card">Загружаем…</div>}
      {error && <div className="message-card error-message"><CircleAlert size={20} /> {error}</div>}

      {!loading && !error && favoriteTeams.length === 0 && (
        <div className="placeholder-panel">
          <div className="placeholder-icon"><Heart size={26} /></div>
          <h2>Пока пусто</h2>
          <p>Добавьте команды в избранное на странице «Команды», нажав на сердечко.</p>
          <Link to="/teams" className="primary-button">Перейти к командам</Link>
        </div>
      )}

      {!loading && !error && favoriteTeams.length > 0 && (
        <>
          <div className="section-heading">
            <h2><Heart size={22} /> Мои команды</h2>
            <span className="count-pill">{favoriteTeams.length}</span>
          </div>
          <div className="teams-grid">
            {favoriteTeams.map((team) => (
              <article className="team-card" key={team.id}>
                <div className="team-mark large">{team.abbreviation}</div>
                <div className="team-info">
                  <h3>{team.full_name}</h3>
                  <p>{team.city} · {team.division}</p>
                  <span className="conference-tag">{team.conference}</span>
                  <Link to={`/players?team=${team.id}`} className="roster-link">Состав →</Link>
                </div>
                <FavoriteButton teamId={team.id} />
              </article>
            ))}
          </div>

          <section className="section">
            <div className="section-heading">
              <h2><CalendarDays size={22} /> Матчи (вчера и 5 дней вперёд)</h2>
              <span className="count-pill">{favoriteGames.length}</span>
            </div>
            {favoriteGames.length === 0 && (
              <div className="message-card">В этот период у ваших команд матчей нет.</div>
            )}
            <div className="games-list">
              {favoriteGames.map((game) => <GameCard key={game.id} game={game} />)}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
