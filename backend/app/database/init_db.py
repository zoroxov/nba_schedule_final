from app.database.connection import Base, engine
from app.models.user import User
from app.models.favorite import FavoriteTeam


def init_db():
    Base.metadata.create_all(bind=engine)
