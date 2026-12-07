from getpass import getpass

from app.core.security import hash_password
from app.database.connection import SessionLocal
from app.database.init_db import init_db
from app.models.user import User


def main():
    init_db()

    username = input("Имя админа: ").strip()
    email = input("Email: ").strip().lower()
    password = getpass("Пароль (не короче 6 символов): ")

    if len(password) < 6 or len(password.encode("utf-8")) > 72:
        print("Пароль должен быть от 6 символов и не длиннее 72 байт.")
        return

    db = SessionLocal()
    try:
        user = (
            db.query(User)
            .filter((User.username == username) | (User.email == email))
            .first()
        )

        if user:
            user.role = "admin"
            user.is_active = True
            user.password_hash = hash_password(password)
            print(f"Пользователь «{user.username}» теперь администратор.")
        else:
            db.add(
                User(
                    username=username,
                    email=email,
                    password_hash=hash_password(password),
                    role="admin",
                )
            )
            print(f"Администратор «{username}» создан.")

        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    main()
