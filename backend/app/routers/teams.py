from fastapi import APIRouter, HTTPException

from app.schemas.nba import TeamsResponse
from app.services.nba_api import get_teams


router = APIRouter(
    prefix="/api/teams",
    tags=["Teams"],
)


@router.get("", response_model=TeamsResponse)
async def teams():
    try:
        return await get_teams()
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="Failed to retrieve teams from NBA API",
        ) from exc