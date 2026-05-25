import asyncpg

from app.config import DATABASE_URL


async def init_db():
    conn = await asyncpg.connect(DATABASE_URL)
    try:
        await conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                email TEXT UNIQUE NOT NULL,
                username TEXT NOT NULL,
                hashed_password TEXT NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now()
            )
            """
        )
    finally:
        await conn.close()


async def check_database():
    conn = await asyncpg.connect(DATABASE_URL)
    try:
        await conn.fetchval("SELECT 1")
    finally:
        await conn.close()


async def get_db():
    conn = await asyncpg.connect(DATABASE_URL)
    try:
        yield conn
    finally:
        await conn.close()
