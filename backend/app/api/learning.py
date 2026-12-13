
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.entities import LearningHistory, SavedConcept
from app.schemas.learning import (
    LearningHistoryCreate,
    LearningHistoryResponse,
    SavedConceptCreate,
    SavedConceptResponse,
)

router = APIRouter(prefix="/api/learning", tags=["Learning"])


# Save a topic to learning history
@router.post("/history", response_model=LearningHistoryResponse)
def add_learning_history(
    data: LearningHistoryCreate,
    db: Session = Depends(get_db),
):
    record = LearningHistory(
        topic=data.topic.strip(),
        language=data.language,
    )

    db.add(record)
    db.commit()
    db.refresh(record)

    return record


# Get all learning history
@router.get("/history", response_model=list[LearningHistoryResponse])
def get_learning_history(db: Session = Depends(get_db)):
    return (
        db.query(LearningHistory)
        .order_by(LearningHistory.asked_at.desc())
        .all()
    )


# Save a concept
@router.post("/saved", response_model=SavedConceptResponse)
def save_concept(
    data: SavedConceptCreate,
    db: Session = Depends(get_db),
):
    topic = data.topic.strip()

    if not topic:
        raise HTTPException(status_code=400, detail="Topic cannot be empty")

    existing = db.query(SavedConcept).filter(
        SavedConcept.topic == topic
    ).first()

    if existing:
        return existing

    record = SavedConcept(
        topic=topic,
        language=data.language,
    )

    db.add(record)
    db.commit()
    db.refresh(record)

    return record


# Get all saved concepts
@router.get("/saved", response_model=list[SavedConceptResponse])
def get_saved_concepts(db: Session = Depends(get_db)):
    return (
        db.query(SavedConcept)
        .order_by(SavedConcept.saved_at.desc())
        .all()
    )


# Delete a saved concept
@router.delete("/saved/{concept_id}")
def delete_saved_concept(
    concept_id: int,
    db: Session = Depends(get_db),
):
    concept = db.query(SavedConcept).filter(
        SavedConcept.id == concept_id
    ).first()

    if not concept:
        raise HTTPException(status_code=404, detail="Concept not found")

    db.delete(concept)
    db.commit()

    return {"message": "Concept deleted successfully"}
