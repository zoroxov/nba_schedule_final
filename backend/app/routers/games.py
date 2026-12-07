from datetime import date

from fastapi import APIRouter, HTTPException, Query

from app.services.nba_api import get_games


router = APIRouter(
    prefix="/api/games",
    tags=["Games"],
)


@router.get("")
async def games(
    start_date: date | None = Query(
        default=None,
        description="Начальная дата в формате YYYY-MM-DD",
    ),
    end_date: date | None = Query(
        default=None,
        description="Конечная дата в формате YYYY-MM-DD",
    ),
    per_page: int = Query(
        default=25,
        ge=1,
        le=100,
    ),
    cursor: int | None = Query(
        default=None,
        ge=0,
    ),
):
    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=400,
            detail="start_date must be before or equal to end_date",
        )

    try:
        return await get_games(
            start_date=start_date,
            end_date=end_date,
            per_page=per_page,
            cursor=cursor,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="Failed to retrieve games from NBA API",
        ) from exc