from datetime import datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Path, Query
from pydantic import BaseModel
from sqlalchemy import desc, func
from sqlalchemy.orm import Session

from app.core.dependencies import require_admin
from app.database.connection import get_db
from app.models.favorite import FavoriteTeam
from app.models.user import User
from app.schemas.auth import UserOut
from app.services import espn_roster, nba_api, standings

router = APIRouter(prefix="/api/admin", tags=["Admin"])


class UserUpdate(BaseModel):
    role: Literal["user", "admin"] | None = None
    is_active: bool | None = None


@router.get("/stats")
def stats(
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    week_ago = datetime.now() - timedelta(days=7)

    top = (
        db.query(FavoriteTeam.team_id, func.count(FavoriteTeam.id).label("count"))
        .group_by(FavoriteTeam.team_id)
        .order_by(desc("count"))
        .limit(5)
        .all()
    )

    return {
        "users_total": db.query(func.count(User.id)).scalar(),
        "users_active": db.query(func.count(User.id)).filter(User.is_active.is_(True)).scalar(),
        "admins": db.query(func.count(User.id)).filter(User.role == "admin").scalar(),
        "new_users_7d": db.query(func.count(User.id)).filter(User.created_at >= week_ago).scalar(),
        "favorites_total": db.query(func.count(FavoriteTeam.id)).scalar(),
        "top_teams": [{"team_id": row.team_id, "count": row.count} for row in top],
    }


@router.get("/users")
def list_users(
    search: str = Query(default="", max_length=100),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(User)

    term = search.strip()
    if term:
        query = query.filter(User.username.contains(term) | User.email.contains(term))

    users = query.order_by(User.id.desc()).limit(200).all()
    return {"data": [UserOut.model_validate(user) for user in users]}


@router.patch("/users/{user_id}", response_model=UserOut)
def update_user(
    data: UserUpdate,
    user_id: int = Path(ge=1),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Пользователь не найден")

    # так в системе всегда остаётся хотя бы один активный админ — тот, кто делает запрос
    if user.id == admin.id:
        raise HTTPException(
            status_code=400,
            detail="Нельзя менять роль или блокировать собственный аккаунт",
        )

    if data.role is None and data.is_active is None:
        raise HTTPException(status_code=400, detail="Нечего изменять")

    if data.role is not None:
        user.role = data.role
    if data.is_active is not None:
        user.is_active = data.is_active

    db.commit()
    db.refresh(user)
    return user


@router.delete("/users/{user_id}")
def delete_user(
    user_id: int = Path(ge=1),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Пользователь не найден")

    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="Нельзя удалить собственный аккаунт")

    db.query(FavoriteTeam).filter(FavoriteTeam.user_id == user.id).delete()
    db.delete(user)
    db.commit()

    return {"deleted": True, "id": user_id}


@router.post("/cache/clear")
def clear_cache(_: User = Depends(require_admin)):
    nba_api.clear_cache()
    standings.clear_cache()
    espn_roster.clear_cache()
    return {"cleared": True}
