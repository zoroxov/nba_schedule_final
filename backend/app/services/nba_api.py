import asyncio
import logging
import time
from datetime import date

import httpx

from app.config import settings

logger = logging.getLogger("uvicorn.error")

BASE_URL = "https://api.balldontlie.io/v1"

TEAMS_TTL = 24 * 60 * 60
GAMES_TTL = 60

_cache: dict[tuple, tuple[float, dict]] = {}
_locks: dict[tuple, asyncio.Lock] = {}


async def _cached_get(key: tuple, path: str, params: dict, ttl: int) -> dict:
    cached = _cache.get(key)
    if cached and time.time() - cached[0] < ttl:
        return cached[1]

    lock = _locks.setdefault(key, asyncio.Lock())

    async with lock:
        # пока ждали очередь, параллельный запрос мог уже обновить кэш
        cached = _cache.get(key)
        if cached and time.time() - cached[0] < ttl:
            return cached[1]

        headers = {"Authorization": settings.nba_api_key}

        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{BASE_URL}{path}",
                    headers=headers,
                    params=params,
                    timeout=30,
                )
                response.raise_for_status()
                data = response.json()
        except httpx.HTTPError as exc:
            status = getattr(getattr(exc, "response", None), "status_code", None)
            logger.warning("BallDontLie %s: ошибка %s (%s)", path, status, type(exc).__name__)
            # при ошибке (в том числе 429) отдаём устаревшую копию, если она есть
            if cached:
                return cached[1]
            raise

        _cache[key] = (time.time(), data)
        return data


async def get_teams():
    return await _cached_get(("teams",), "/teams", {}, TEAMS_TTL)


async def get_games(
    start_date: date | None = None,
    end_date: date | None = None,
    per_page: int = 25,
    cursor: int | None = None,
):
    params: dict = {"per_page": per_page}

    if start_date:
        params["start_date"] = start_date.isoformat()
    if end_date:
        params["end_date"] = end_date.isoformat()
    if cursor is not None:
        params["cursor"] = cursor

    key = ("games", start_date, end_date, per_page, cursor)
    return await _cached_get(key, "/games", params, GAMES_TTL)


def clear_cache() -> None:
    # помечаем данные устаревшими, но оставляем копии как запасной вариант
    for key, (_, data) in list(_cache.items()):
        _cache[key] = (0.0, data)


PLAYERS_TTL = 60 * 60


async def get_players(
    search: str | None = None,
    team_id: int | None = None,
    per_page: int = 50,
    cursor: int | None = None,
):
    params: dict = {"per_page": per_page}

    if search:
        params["search"] = search
    if team_id is not None:
        params["team_ids[]"] = [team_id]
    if cursor is not None:
        params["cursor"] = cursor

    key = ("players", search, team_id, per_page, cursor)
    return await _cached_get(key, "/players", params, PLAYERS_TTL)
