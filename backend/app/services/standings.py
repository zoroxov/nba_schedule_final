import asyncio
import time
from datetime import date, datetime, timedelta

import httpx

from app.config import settings
from app.services.nba_api import BASE_URL

REFRESH_TTL = 600      # пересчёт не чаще раза в 10 минут
PAGE_DELAY = 12.5      # бесплатный лимит BallDontLie: 5 запросов в минуту

_finished: dict[int, dict] = {}   # сыгранные матчи регулярного сезона по id
_season: int | None = None
_fetched_until: date | None = None
_cache: tuple[float, dict] | None = None
_lock = asyncio.Lock()


def _season_for(today: date) -> int:
    return today.year if today.month >= 9 else today.year - 1


def _is_final(game: dict) -> bool:
    status = (game.get("status") or "")
    return (
        (game.get("status_state") == "final" or status.lower() == "final")
        and not game.get("postseason")
        and game.get("home_team_score") is not None
        and game.get("visitor_team_score") is not None
    )


async def _refresh(today: date) -> None:
    global _season, _fetched_until, _finished

    season = _season_for(today)
    if _season != season:
        _season = season
        _fetched_until = None
        _finished = {}

    start = date(season, 10, 1)
    if _fetched_until:
        start = max(start, _fetched_until - timedelta(days=2))

    headers = {"Authorization": settings.nba_api_key}
    cursor = None
    first = True

    async with httpx.AsyncClient() as client:
        while True:
            if not first:
                await asyncio.sleep(PAGE_DELAY)
            first = False

            params = {
                "per_page": 100,
                "start_date": start.isoformat(),
                "end_date": today.isoformat(),
            }
            if cursor is not None:
                params["cursor"] = cursor

            response = await client.get(
                f"{BASE_URL}/games", headers=headers, params=params, timeout=30
            )
            response.raise_for_status()
            body = response.json()

            for game in body.get("data", []):
                if _is_final(game):
                    _finished[game["id"]] = game

            cursor = (body.get("meta") or {}).get("next_cursor")
            if not cursor:
                break

    _fetched_until = today


def _build() -> dict:
    teams: dict[int, dict] = {}
    games = sorted(
        _finished.values(),
        key=lambda g: g.get("datetime") or g["date"],
    )

    for game in games:
        home, away = game["home_team"], game["visitor_team"]
        home_score, away_score = game["home_team_score"], game["visitor_team_score"]

        for team, won in ((home, home_score > away_score), (away, away_score > home_score)):
            conference = (team.get("conference") or "").strip()
            if not conference:
                continue
            row = teams.setdefault(
                team["id"], {"team": team, "wins": 0, "losses": 0, "results": []}
            )
            row["wins" if won else "losses"] += 1
            row["results"].append(won)

    conferences: dict[str, list[dict]] = {"East": [], "West": []}

    for row in teams.values():
        played = row["wins"] + row["losses"]
        last10 = row["results"][-10:]
        row["pct"] = row["wins"] / played if played else 0.0
        row["last10"] = f"{sum(last10)}-{len(last10) - sum(last10)}"
        conference = row["team"]["conference"].strip()
        if conference in conferences:
            conferences[conference].append(row)

    for conference, rows in conferences.items():
        rows.sort(key=lambda r: (-r["pct"], -r["wins"], r["team"]["full_name"]))
        if rows:
            lead_w, lead_l = rows[0]["wins"], rows[0]["losses"]
        for index, row in enumerate(rows, start=1):
            row["rank"] = index
            row["gb"] = ((lead_w - row["wins"]) + (row["losses"] - lead_l)) / 2
            del row["results"]

    return {
        "season": _season,
        "updated_at": datetime.now().isoformat(timespec="seconds"),
        "games_counted": len(_finished),
        "conferences": conferences,
    }


async def get_standings() -> dict:
    global _cache

    if _cache and time.time() - _cache[0] < REFRESH_TTL:
        return _cache[1]

    # пока другой запрос считает таблицу, отдаём старую копию
    if _lock.locked() and _cache:
        return _cache[1]

    async with _lock:
        if _cache and time.time() - _cache[0] < REFRESH_TTL:
            return _cache[1]

        try:
            await _refresh(date.today())
        except httpx.HTTPError:
            if _cache:
                return _cache[1]
            raise

        result = _build()
        _cache = (time.time(), result)
        return result

def clear_cache() -> None:
    # старая таблица остаётся запасной копией, пересчёт произойдёт при следующем запросе
    global _cache
    if _cache:
        _cache = (0.0, _cache[1])