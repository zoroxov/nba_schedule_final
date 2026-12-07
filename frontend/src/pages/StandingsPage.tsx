import { useEffect, useState } from "react";
import { ChartNoAxesCombined, CircleAlert } from "lucide-react";
import { getStandings, type Standings, type StandingRow } from "../services/api";
import { useFavorites } from "../context/FavoritesContext";

type Conference = "East" | "West";

const CONFERENCES: { id: Conference; label: string }[] = [
  { id: "East", label: "Восточная конференция" },
  { id: "West", label: "Западная конференция" },
];

function formatPct(pct: number): string {
  return pct.toFixed(3).replace(/^0/, "");
}

function formatGb(gb: number): string {
  if (gb === 0) return "—";
  return Number.isInteger(gb) ? String(gb) : gb.toFixed(1);
}

function rowClass(rank: number): string {
  if (rank <= 6) return "standings-row playoff";
  if (rank <= 10) return "standings-row playin";
  return "standings-row";
}

export default function StandingsPage() {
  const { isFavorite } = useFavorites();
  const [data, setData] = useState<Standings | null>(null);
  const [conf, setConf] = useState<Conference>("East");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getStandings()
      .then(setData)
      .catch(() => setError("Не удалось загрузить таблицу. Подождите минуту и обновите страницу."))
      .finally(() => setLoading(false));
  }, []);

  const rows: StandingRow[] = data?.conferences[conf] ?? [];

  return (
    <div className="page">
      <div className="page-heading">
        <div className="eyebrow">СЕЗОН {data ? `${data.season}–${String(data.season + 1).slice(2)}` : "2026–27"}</div>
        <h1>Турнирная <span>таблица</span></h1>
        <p>Рассчитывается по результатам сыгранных матчей регулярного чемпионата.</p>
      </div>

      <div className="tabs">
        {CONFERENCES.map(({ id, label }) => (
          <button
            key={id}
            className={`tab ${conf === id ? "active" : ""}`}
            onClick={() => setConf(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="message-card">
          Считаем таблицу… Первая загрузка может занять до минуты (ограничение бесплатного API).
        </div>
      )}
      {error && <div className="message-card error-message"><CircleAlert size={20} /> {error}</div>}

      {!loading && !error && (
        <>
          <div className="section-heading">
            <h2><ChartNoAxesCombined size={22} /> {CONFERENCES.find((c) => c.id === conf)?.label}</h2>
            <span className="count-pill">{data?.games_counted ?? 0} матчей учтено</span>
          </div>

          {rows.length === 0 ? (
            <div className="message-card">Сыгранных матчей пока нет.</div>
          ) : (
            <div className="standings">
              <div className="standings-row standings-head">
                <span title="Место в конференции">#</span>
                <span>Команда</span>
                <span title="Победы">В</span>
                <span title="Поражения">П</span>
                <span title="Процент побед: победы ÷ сыгранные матчи">%</span>
                <span title="Games Behind: на сколько игр команда отстаёт от лидера конференции">GB</span>
                <span className="hide-mobile" title="Результат последних 10 матчей (победы-поражения)">L10</span>
              </div>
              {rows.map((row) => (
                <div className={rowClass(row.rank)} key={row.team.id}>
                  <span className="standings-rank">{row.rank}</span>
                  <span className="standings-team">
                    <span className="team-mark">{row.team.abbreviation}</span>
                    {row.team.full_name}
                    {isFavorite(row.team.id) && <span className="fav-dot" title="В избранном" />}
                  </span>
                  <span>{row.wins}</span>
                  <span>{row.losses}</span>
                  <span>{formatPct(row.pct)}</span>
                  <span>{formatGb(row.gb)}</span>
                  <span className="hide-mobile">{row.last10}</span>
                </div>
              ))}
            </div>
          )}

          <div className="standings-legend">
            <span><i className="legend-box playoff" /> 1–6: плей-офф напрямую</span>
            <span><i className="legend-box playin" /> 7–10: турнир плей-ин</span>
          </div>
        </>
      )}
    </div>
  );
}
