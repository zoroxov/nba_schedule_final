from fastapi import APIRouter, Depends, Path
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.database.connection import get_db
from app.models.favorite import FavoriteTeam
from app.models.user import User

router = APIRouter(prefix="/api/favorites", tags=["Favorites"])


@router.get("")
def list_favorites(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(FavoriteTeam.team_id)
        .filter(FavoriteTeam.user_id == user.id)
        .order_by(FavoriteTeam.created_at)
        .all()
    )
    return {"data": [row.team_id for row in rows]}


@router.post("/{team_id}", status_code=201)
def add_favorite(
    team_id: int = Path(ge=1),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    exists = (
        db.query(FavoriteTeam)
        .filter(FavoriteTeam.user_id == user.id, FavoriteTeam.team_id == team_id)
        .first()
    )

    if not exists:
        db.add(FavoriteTeam(user_id=user.id, team_id=team_id))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()  # параллельный запрос уже добавил — это не ошибка

    return {"team_id": team_id, "favorite": True}


@router.delete("/{team_id}")
def remove_favorite(
    team_id: int = Path(ge=1),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(FavoriteTeam).filter(
        FavoriteTeam.user_id == user.id,
        FavoriteTeam.team_id == team_id,
    ).delete()
    db.commit()

    return {"team_id": team_id, "favorite": False}
