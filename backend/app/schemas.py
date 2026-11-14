from pydantic import BaseModel, EmailStr, Field

class Signup(BaseModel):
    email: EmailStr
    display_name: str = Field(min_length=2, max_length=60)
    password: str = Field(min_length=10, max_length=200)

class Login(BaseModel):
    email: EmailStr
    password: str

class SettingsPatch(BaseModel):
    sharing_enabled: bool | None = None
    proximity_alerts_enabled: bool | None = None
    alert_radius_m: float | None = Field(default=None, ge=15, le=1000)
    allow_chat_requests: bool | None = None

class LocationUpdate(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    accuracy_m: float = Field(ge=0, le=250)

class ChatRequest(BaseModel):
    other_user_id: str

class ChatDecision(BaseModel):
    action: str = Field(pattern="^(accept|decline)$")

class MessageCreate(BaseModel):
    body: str = Field(min_length=1, max_length=2000)

class PushToken(BaseModel):
    token: str = Field(pattern=r"^ExponentPushToken\[.+\]$|^ExpoPushToken\[.+\]$", max_length=300)

class ReportCreate(BaseModel):
    reason: str = Field(min_length=5, max_length=1000)
