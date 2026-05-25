from fastapi import HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import jwt
from app.config import SECRET_KEY, ALGORITHM
from app.database import get_db

security = HTTPBearer()

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security), conn = Depends(get_db)):
    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email = payload.get("sub")
        if email is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await conn.fetchrow("SELECT email, username FROM users WHERE email = $1", email)
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        
        return {"email": user["email"], "username": user["username"]}
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")