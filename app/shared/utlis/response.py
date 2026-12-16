from typing import Generic, TypeVar, Optional
from pydantic import BaseModel
T = TypeVar("T")
class ApiResponse(BaseModel, Generic[T]):
    model_config = {"exclude_none": True} 
    success: bool
    message: str
    current_page:Optional[int] = None
    total_page:Optional[int] = None
    access_token: Optional[str] = None
    refresh_token: Optional[str] = None
    data: Optional[T] = None
    error: Optional[T] = None


class TokenPayload(BaseModel):
    email: str
    id: int
    type: str
    minutes: int