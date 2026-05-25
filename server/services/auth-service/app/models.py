from pydantic import BaseModel, Field

class UserRegister(BaseModel):
    email: str = Field(examples=["student@example.com"])
    username: str = Field(examples=["student"])
    password: str = Field(min_length=6, examples=["dev-password"])

class UserLogin(BaseModel):
    email: str = Field(examples=["student@example.com"])
    password: str = Field(min_length=6, examples=["dev-password"])

class TokenResponse(BaseModel):
    access_token: str = Field(description="JWT access token.")
    token_type: str = Field(default="bearer", examples=["bearer"])

class UserResponse(BaseModel):
    email: str = Field(examples=["student@example.com"])
    username: str = Field(examples=["student"])
