import type { Game } from "../services/api";
import { isFinished, isScheduled, parseISODate, statusLabel } from "../utils/games";

export default function GameCard({ game }: { game: Game }) {
  const home = game.home_team;
  const away = game.visitor_team;
  const scheduled = isScheduled(game);
  const finished = isFinished(game);

  const homeScore = scheduled ? "—" : game.home_team_score ?? "—";
  const awayScore = scheduled ? "—" : game.visitor_team_score ?? "—";

  return (
    <article className="game-card">
      <div className="game-meta">
        <span>
          {parseISODate(game.date).toLocaleDateString("ru-RU", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </span>
        <span className={finished ? "game-status" : "game-status upcoming"}>
          {statusLabel(game)}
        </span>
      </div>

      <div className="game-team">
        <div className="team-mark">{away?.abbreviation ?? "—"}</div>
        <span>{away?.full_name ?? "Гостевая команда"}</span>
        <strong>{awayScore}</strong>
      </div>

      <div className="game-team">
        <div className="team-mark">{home?.abbreviation ?? "—"}</div>
        <span>{home?.full_name ?? "Домашняя команда"}</span>
        <strong>{homeScore}</strong>
      </div>
    </article>
  );
}