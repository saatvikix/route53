from typing import Generic, TypeVar
from pydantic import BaseModel, ConfigDict

T = TypeVar("T")

class ORMResponse(BaseModel):
    model_config = ConfigDict(from_attributes = True)

class RequestSchema(BaseModel):
    model_config = ConfigDict(extra = "forbid")

class PaginatedResponse(BaseModel, Generic[T]):
    items : list[T]
    total : int
    page : int
    page_size : int 
    total_pages : int 

class MessageResponse(ORMResponse):
    message: str