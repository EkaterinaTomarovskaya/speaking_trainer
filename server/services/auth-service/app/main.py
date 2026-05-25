from fastapi import FastAPI, Depends, HTTPException
from app.config import DATABASE_URL
from app.models import UserRegister, UserLogin, TokenResponse, UserResponse
from app.utils import hash_password, verify_password, create_access_token
from app.database import init_db, get_db
from app.dependencies import get_current_user
import asyncpg
from datetime import timedelta

app = FastAPI(title="Auth Service")

@app.on_event("startup")
async def startup():
    await init_db()

@app.post("/auth/register", response_model=TokenResponse)
async def register(user: UserRegister, conn = Depends(get_db)):
    # Проверяем, существует ли пользователь
    existing = await conn.fetchrow("SELECT email FROM users WHERE email = $1", user.email)
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Создаем пользователя
    hashed = hash_password(user.password)
    await conn.execute(
        "INSERT INTO users (email, username, hashed_password) VALUES ($1, $2, $3)",
        user.email, user.username, hashed
    )
    
    # Выдаем токен
    access_token = create_access_token(data={"sub": user.email})
    return {"access_token": access_token}

@app.post("/auth/login", response_model=TokenResponse)
async def login(user: UserLogin, conn = Depends(get_db)):
    db_user = await conn.fetchrow("SELECT * FROM users WHERE email = $1", user.email)
    
    if not db_user or not verify_password(user.password, db_user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    access_token = create_access_token(data={"sub": user.email})
    return {"access_token": access_token}

@app.get("/auth/me", response_model=UserResponse)
async def get_me(current_user = Depends(get_current_user)):
    return current_user