import asyncpg
from app.config import DATABASE_URL

async def init_db():
    """Создает базу данных и таблицу users, если их нет"""
    # Подключаемся к стандартной БД, чтобы создать auth_db
    sys_conn = await asyncpg.connect("postgresql://speaking:speaking@localhost:5432/speaking_admin")
    
    result = await sys_conn.fetchval("SELECT 1 FROM pg_database WHERE datname = 'auth_db'")
    if not result:
        await sys_conn.execute("CREATE DATABASE auth_db")
    
    await sys_conn.close()
    
    # Подключаемся к auth_db и создаем таблицу
    conn = await asyncpg.connect(DATABASE_URL)
    await conn.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            email TEXT UNIQUE NOT NULL,
            username TEXT NOT NULL,
            hashed_password TEXT NOT NULL
        )
    ''')
    await conn.close()

async def get_db():
    """Возвращает соединение с БД"""
    conn = await asyncpg.connect(DATABASE_URL)
    try:
        yield conn
    finally:
        await conn.close()