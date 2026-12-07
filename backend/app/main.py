from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.database.init_db import init_db
from app.routers.auth import router as auth_router
from app.routers.games import router as games_router
from app.routers.teams import router as teams_router
from app.routers.favorites import router as favorites_router

init_db()

app = FastAPI(
    title="NBA Schedule API",
    description="Backend информационного сервиса NBA Schedule",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://nba-schedule-final-stvfyfwvy-misha-930b.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"message": "NBA Schedule API is running"}


@app.get("/api/health")
def health_check():
    return {"status": "ok"}


@app.get("/api/health/database")
def database_health(db: Session = Depends(get_db)):
    result = db.execute(text("SELECT 1"))
    return {"database": "ok", "result": result.scalar()}


app.include_router(auth_router)
app.include_router(teams_router)
app.include_router(games_router)
app.include_router(favorites_router)
from app.routers.standings import router as standings_router

app.include_router(standings_router)

from app.routers.admin import router as admin_router

app.include_router(admin_router)

from app.routers.players import router as players_router

app.include_router(players_router)
