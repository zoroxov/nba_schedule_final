import asyncio
import logging
import time
from datetime import datetime

import httpx

from app.services.nba_api import get_teams

logger = logging.getLogger("uvicorn.error")

ESPN_BASE = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba"

ROSTER_TTL = 6 * 60 * 60
ESPN_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "en-US,en;q=0.9",
    "Referer": "https://www.espn.com/",
    "Origin": "https://www.espn.com",
}
TEAMS_TTL = 24 * 60 * 60

# сокращения BallDontLie -> ESPN (запасной вариант, если не нашлось по названию)
ABBR_ALIASES = {
    "GSW": "gs",
    "NYK": "ny",
    "SAS": "sa",
    "NOP": "no",
    "UTA": "utah",
    "WAS": "wsh",
}

_cache: dict[str, tuple[float, dict]] = {}
_locks: dict[str, asyncio.Lock] = {}



async def _espn_get(path: str, ttl: int) -> dict:
    cached = _cache.get(path)
    if cached and time.time() - cached[0] < ttl:
        return cached[1]

    lock = _locks.setdefault(path, asyncio.Lock())

    async with lock:
        cached = _cache.get(path)
        if cached and time.time() - cached[0] < ttl:
            return cached[1]

        try:
            async with httpx.AsyncClient(
                follow_redirects=True,
                timeout=20,
                headers=ESPN_HEADERS,
            ) as client:
                response = await client.get(f"{ESPN_BASE}{path}")

                if response.status_code >= 400:
                    logger.warning(
                        "ESPN %s: HTTP %s; ответ: %s",
                        path,
                        response.status_code,
                        response.text[:500],
                    )

                response.raise_for_status()
                data = response.json()

        except (httpx.HTTPError, ValueError) as exc:
            status = (
                exc.response.status_code
                if isinstance(exc, httpx.HTTPStatusError)
                else None
            )

            logger.warning(
                "ESPN %s: ошибка %s, статус %s",
                path,
                type(exc).__name__,
                status,
            )

            if cached:
                return cached[1]

            raise

        _cache[path] = (time.time(), data)
        return data


def clear_cache() -> None:
    for key, (_, data) in list(_cache.items()):
        _cache[key] = (0.0, data)


async def _espn_teams() -> list[dict]:
    try:
        data = await _espn_get("/teams", TEAMS_TTL)
        raw = data["sports"][0]["leagues"][0]["teams"]
        return [item["team"] for item in raw if isinstance(item, dict) and "team" in item]
    except Exception:
        logger.warning("ESPN: не удалось разобрать список команд")
        return []


def _find_espn_id(team: dict, espn_teams: list[dict]) -> str:
    nickname = (team.get("name") or "").strip().lower()
    for item in espn_teams:
        if (item.get("name") or "").strip().lower() == nickname and item.get("id"):
            return str(item["id"])

    abbr = team.get("abbreviation") or ""
    alias = ABBR_ALIASES.get(abbr, abbr.lower())
    for item in espn_teams:
        if (item.get("abbreviation") or "").lower() == alias.lower() and item.get("id"):
            return str(item["id"])

    return alias  # ESPN принимает и сокращение вместо числового id


def _athletes(data: dict) -> list[dict]:
    result: list[dict] = []
    for item in data.get("athletes") or []:
        if isinstance(item, dict) and isinstance(item.get("items"), list):
            result.extend(item["items"])
        else:
            result.append(item)
    return [a for a in result if isinstance(a, dict)]


def _number(value):
    return value if isinstance(value, (int, float)) and value > 0 else None


def _normalize(a: dict) -> dict:
    position = a.get("position") if isinstance(a.get("position"), dict) else {}
    birth = a.get("birthPlace") if isinstance(a.get("birthPlace"), dict) else {}
    college = a.get("college") if isinstance(a.get("college"), dict) else {}
    headshot = a.get("headshot") if isinstance(a.get("headshot"), dict) else {}
    experience = a.get("experience") if isinstance(a.get("experience"), dict) else {}
    injuries = a.get("injuries") if isinstance(a.get("injuries"), list) else []

    height_in = _number(a.get("height"))
    weight_lb = _number(a.get("weight"))

    injury = None
    if injuries and isinstance(injuries[0], dict):
        injury = injuries[0].get("status")

    return {
        "id": str(a.get("id", "")),
        "full_name": a.get("fullName") or a.get("displayName") or "",
        "first_name": a.get("firstName") or "",
        "last_name": a.get("lastName") or "",
        "jersey": a.get("jersey"),
        "position": position.get("abbreviation"),
        "height_cm": round(height_in * 2.54) if height_in else None,
        "weight_kg": round(weight_lb * 0.4536) if weight_lb else None,
        "age": a.get("age"),
        "birth_country": birth.get("country"),
        "college": college.get("name"),
        "experience_years": experience.get("years"),
        "headshot": headshot.get("href"),
        "injury": injury,
    }


async def get_roster(team_id: int) -> dict:
    teams_data = await get_teams()
    team = next((t for t in teams_data.get("data", []) if t.get("id") == team_id), None)
    if team is None:
        raise LookupError("team not found")

    espn_id = _find_espn_id(team, await _espn_teams())
    data = await _espn_get(f"/teams/{espn_id}/roster", ROSTER_TTL)

    players = [_normalize(a) for a in _athletes(data)]
    if not players:
        logger.warning("ESPN: пустой состав для %s (id %s)", team.get("full_name"), espn_id)

    return {
        "team": team,
        "source": "ESPN",
        "fetched_at": datetime.now().isoformat(timespec="seconds"),
        "data": players,
    }
