from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timedelta
import jwt
import bcrypt
import asyncpg
import os

app = FastAPI(title="Auth Service")

SECRET_KEY = "your-super-secret-key-change-it"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24

security = HTTPBearer()

# Подключение к БД (создаст отдельную базу auth_db)
DATABASE_URL = "postgresql://speaking:speaking@localhost:5432/auth_db"

async def init_db():
    """Создает базу данных и таблицу users, если их нет"""
    # Сначала подключаемся к стандартной БД, чтобы создать auth_db
    sys_conn = await asyncpg.connect("postgresql://speaking:speaking@localhost:5432/speaking_admin")
    
    # Проверяем, существует ли база auth_db
    result = await sys_conn.fetchval("SELECT 1 FROM pg_database WHERE datname = 'auth_db'")
    if not result:
        await sys_conn.execute("CREATE DATABASE auth_db")
    
    await sys_conn.close()
    
    # Теперь подключаемся к auth_db и создаем таблицу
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

class UserRegister(BaseModel):
    email: str
    username: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode('utf-8'), salt)
    return hashed.decode('utf-8')

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

@app.on_event("startup")
async def startup():
    await init_db()

@app.post("/auth/register", response_model=TokenResponse)
async def register(user: UserRegister):
    conn = await asyncpg.connect(DATABASE_URL)
    
    existing = await conn.fetchrow("SELECT email FROM users WHERE email = $1", user.email)
    if existing:
        await conn.close()
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed = hash_password(user.password)
    await conn.execute(
        "INSERT INTO users (email, username, hashed_password) VALUES ($1, $2, $3)",
        user.email, user.username, hashed
    )
    await conn.close()
    
    access_token = create_access_token(
        data={"sub": user.email},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    return {"access_token": access_token}

@app.post("/auth/login", response_model=TokenResponse)
async def login(user: UserLogin):
    conn = await asyncpg.connect(DATABASE_URL)
    db_user = await conn.fetchrow("SELECT * FROM users WHERE email = $1", user.email)
    await conn.close()
    
    if not db_user or not verify_password(user.password, db_user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    access_token = create_access_token(
        data={"sub": user.email},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    return {"access_token": access_token}

@app.get("/auth/me")
async def get_current_user_info(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email = payload.get("sub")
        if email is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        conn = await asyncpg.connect(DATABASE_URL)
        user = await conn.fetchrow("SELECT email, username FROM users WHERE email = $1", email)
        await conn.close()
        
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        
        return {"email": user["email"], "username": user["username"]}
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")