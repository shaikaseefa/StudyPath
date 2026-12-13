
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class LearningHistoryCreate(BaseModel):
    topic: str = Field(min_length=1, max_length=255)
    language: str = "English"


class LearningHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    topic: str
    language: str
    asked_at: datetime


class SavedConceptCreate(BaseModel):
    topic: str = Field(min_length=1, max_length=255)
    language: str = "English"


class SavedConceptResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    topic: str
    language: str
    saved_at: datetime
