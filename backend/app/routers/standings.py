from fastapi import APIRouter, HTTPException

from app.services.standings import get_standings

router = APIRouter(prefix="/api/standings", tags=["Standings"])


@router.get("")
async def standings():
    try:
        return await get_standings()
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="Не удалось построить турнирную таблицу",
        ) from exc
