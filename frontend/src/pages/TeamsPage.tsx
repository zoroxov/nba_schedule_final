import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { Search, Users } from "lucide-react";
import { getTeams, type Team } from "../services/api";
import FavoriteButton from "../components/FavoriteButton";

export default function TeamsPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getTeams()
      .then(setTeams)
      .catch(() => setError("Не удалось загрузить команды."))
      .finally(() => setLoading(false));
  }, []);

  const filtered = teams.filter((team) =>
    `${team.full_name} ${team.abbreviation} ${team.city} ${team.conference} ${team.division}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  return (
    <div className="page">
      <div className="page-heading">
        <div className="eyebrow">30 КОМАНД / 2 КОНФЕРЕНЦИИ</div>
        <h1>Команды <span>NBA</span></h1>
        <p>Все команды лиги и информация о них. Нажмите на сердечко, чтобы добавить команду в избранное.</p>
      </div>

      <label className="search-field">
        <Search size={19} />
        <input
          id="global-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Поиск команды, города или конференции..."
        />
      </label>

      {loading && <div className="message-card">Загружаем команды…</div>}
      {error && <div className="message-card">{error}</div>}

      {!loading && !error && (
        <>
          <div className="section-heading">
            <h2><Users size={22} /> Список команд</h2>
            <span className="count-pill">{filtered.length} команд</span>
          </div>
          <div className="teams-grid">
            {filtered.map((team) => (
              <article className="team-card" key={team.id}>
                <div className="team-mark large">{team.abbreviation}</div>
                <div className="team-info">
                  <h3>{team.full_name}</h3>
                  <p>{team.city} · {team.division}</p>
                  <span className="conference-tag">{team.conference || "NBA"}</span>
                  <Link to={`/players?team=${team.id}`} className="roster-link">Состав →</Link>
                </div>
                <FavoriteButton teamId={team.id} />
              </article>
            ))}
            {filtered.length === 0 && (
              <div className="message-card">По этому запросу команды не найдены.</div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
