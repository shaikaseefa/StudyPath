
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.entities import StudentProfile
from app.schemas.profile import ProfileCreate, ProfileResponse

router = APIRouter(prefix="/api/profile", tags=["Student Profile"])


@router.get("/", response_model=ProfileResponse | None)
def get_profile(db: Session = Depends(get_db)):
    return db.query(StudentProfile).filter(
        StudentProfile.id == 1
    ).first()


@router.post("/", response_model=ProfileResponse)
def save_profile(
    profile: ProfileCreate,
    db: Session = Depends(get_db),
):
    existing = db.query(StudentProfile).filter(
        StudentProfile.id == 1
    ).first()

    profile_data = profile.model_dump(exclude_unset=True)

    if existing:
        for key, value in profile_data.items():
            setattr(existing, key, value)
        db.commit()
        db.refresh(existing)
        return existing

    new_profile = StudentProfile(id=1, **profile_data)
    db.add(new_profile)
    db.commit()
    db.refresh(new_profile)

    return new_profile
