import logging

from fastapi import APIRouter, HTTPException, Path, Query

from app.services.espn_roster import get_roster
from app.services.nba_api import get_players

logger = logging.getLogger("uvicorn.error")

router = APIRouter(prefix="/api/players", tags=["Players"])

import json
import os
from pathlib import Path

SNAPSHOT = Path(__file__).resolve().parents[1] / "data" / "rosters.json"


def _snapshot(team_id: int):
    try:
        data = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    item = data.get(str(team_id))
    return {**item, "source": "ESPN (сохранённый снимок)"} if item else None

@router.get("")
async def players(
    search: str | None = Query(default=None, max_length=50),
    team_id: int | None = Query(default=None, ge=1),
    per_page: int = Query(default=50, ge=1, le=100),
    cursor: int | None = Query(default=None, ge=0),
):
    try:
        return await get_players(
            search=search.strip() if search else None,
            team_id=team_id,
            per_page=per_page,
            cursor=cursor,
        )
    except Exception as exc:
        logger.exception("Ошибка при получении игроков")
        raise HTTPException(
            status_code=502,
            detail="Не удалось получить игроков из NBA API",
        ) from exc


@router.get("/roster/{team_id}")
async def roster(team_id: int = Path(ge=1)):
    """Текущий состав команды (ESPN или сохранённый снимок)."""
    if os.getenv("ROSTER_SOURCE", "live") == "snapshot":
        snap = _snapshot(team_id)
        if snap:
            return snap
    try:
        return await get_roster(team_id)
    except LookupError:
        raise HTTPException(status_code=404, detail="Команда не найдена")
    except Exception as exc:
        logger.exception("Ошибка при получении состава")
        snap = _snapshot(team_id)
        if snap:
            return snap
        raise HTTPException(
            status_code=502,
            detail="Не удалось получить состав команды",
        ) from exc