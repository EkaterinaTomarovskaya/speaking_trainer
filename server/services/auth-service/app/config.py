import os

SECRET_KEY = os.getenv("AUTH_SECRET_KEY", "local-dev-secret-change-me")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24

DATABASE_URL = os.getenv(
    "AUTH_DATABASE_URL",
    "postgresql://speaking:speaking@postgres:5432/auth_db",
)
