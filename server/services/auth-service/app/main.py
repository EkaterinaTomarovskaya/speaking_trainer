from fastapi import Depends, FastAPI, HTTPException

from app.database import check_database, get_db, init_db
from app.dependencies import get_current_user
from app.models import TokenResponse, UserLogin, UserRegister, UserResponse
from app.utils import create_access_token, hash_password, verify_password

app = FastAPI(
    title="Auth Service",
    description=(
        "Internal authentication service. "
        "The frontend should use gateway `/api/auth/*` endpoints instead of calling this service directly."
    ),
    version="0.1.0",
)


@app.on_event("startup")
async def startup():
    await init_db()


@app.get("/health")
async def health_check():
    return {"ok": True, "service": "auth-service"}


@app.get("/health/live")
async def live_check():
    return {"ok": True, "service": "auth-service"}


@app.get("/health/ready")
async def ready_check():
    await check_database()
    return {
        "ok": True,
        "service": "auth-service",
        "checks": {
            "database": "ok",
        },
    }


@app.post(
    "/auth/register",
    response_model=TokenResponse,
    summary="Register user",
    description="Creates a new auth user and returns a bearer JWT.",
    tags=["auth"],
)
async def register(user: UserRegister, conn=Depends(get_db)):
    existing = await conn.fetchrow("SELECT email FROM users WHERE email = $1", user.email)
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    hashed = hash_password(user.password)
    await conn.execute(
        "INSERT INTO users (email, username, hashed_password) VALUES ($1, $2, $3)",
        user.email,
        user.username,
        hashed,
    )

    access_token = create_access_token(data={"sub": user.email})
    return {"access_token": access_token}


@app.post(
    "/auth/login",
    response_model=TokenResponse,
    summary="Login user",
    description="Validates credentials and returns a bearer JWT.",
    tags=["auth"],
)
async def login(user: UserLogin, conn=Depends(get_db)):
    db_user = await conn.fetchrow("SELECT * FROM users WHERE email = $1", user.email)

    if not db_user or not verify_password(user.password, db_user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    access_token = create_access_token(data={"sub": user.email})
    return {"access_token": access_token}


@app.get(
    "/auth/me",
    response_model=UserResponse,
    summary="Get current user",
    description="Returns user profile for a valid bearer JWT.",
    tags=["auth"],
)
async def get_me(current_user=Depends(get_current_user)):
    return current_user
