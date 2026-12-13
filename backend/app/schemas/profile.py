
from pydantic import BaseModel, ConfigDict, Field


class ProfileCreate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    name: str
    email: str | None = None
    education: str | None = None
    course: str | None = None
    year: str | None = None
    goal: str | None = None
    preferred_language: str = Field(
        default="English", alias="preferredLanguage"
    )
    learning_level: str | None = Field(
        default=None, alias="learningLevel"
    )
    learning_pace: str | None = Field(
        default=None, alias="learningPace"
    )
    daily_study_time: str | None = Field(
        default=None, alias="dailyStudyTime"
    )
    profile_photo: str | None = Field(
        default=None, alias="profilePhoto"
    )


class ProfileResponse(ProfileCreate):
    model_config = ConfigDict(
        from_attributes=True,
        populate_by_name=True,
    )

    id: int
