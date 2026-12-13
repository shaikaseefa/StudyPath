
import json

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.entities import StudentProfile
from app.services.ai_teacher import (
    generate_explanation,
    generate_explanation_stream,
)

router = APIRouter(prefix="/api/ai", tags=["AI Teacher"])


class AskTeacherRequest(BaseModel):
    topic: str = Field(min_length=2, max_length=2000)
    language: str = "English"


class AskTeacherResponse(BaseModel):
    topic: str
    language: str
    answer: str


@router.post("/ask", response_model=AskTeacherResponse)
def ask_teacher(
    request: AskTeacherRequest,
    db: Session = Depends(get_db),
):
    topic = request.topic.strip()

    if not topic:
        raise HTTPException(
            status_code=400,
            detail="Please enter a question or topic.",
        )

    profile = db.query(StudentProfile).filter(
        StudentProfile.id == 1
    ).first()

    education = profile.education if profile else "Not specified"
    learning_level = (
        profile.learning_level if profile else "Beginner"
    )
    learning_pace = (
        profile.learning_pace if profile else "Normal"
    )

    try:
        answer = generate_explanation(
            topic=topic,
            language=request.language,
            education=education or "Not specified",
            learning_level=learning_level or "Beginner",
            learning_pace=learning_pace or "Normal",
        )

        return AskTeacherResponse(
            topic=topic,
            language=request.language,
            answer=answer,
        )

    except ValueError as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        ) from error

    except Exception as error:
        print(f"AI Teacher error: {error}")
        raise HTTPException(
            status_code=502,
            detail="The AI service could not generate an answer. Please try again.",
        ) from error


@router.post("/ask/stream")
def ask_teacher_stream(
    request: AskTeacherRequest,
    db: Session = Depends(get_db),
):
    topic = request.topic.strip()

    if not topic:
        raise HTTPException(
            status_code=400,
            detail="Please enter a question or topic.",
        )

    profile = db.query(StudentProfile).filter(
        StudentProfile.id == 1
    ).first()

    education = profile.education if profile else "Not specified"
    learning_level = (
        profile.learning_level if profile else "Beginner"
    )
    learning_pace = (
        profile.learning_pace if profile else "Normal"
    )

    def stream_response():
        try:
            for chunk in generate_explanation_stream(
                topic=topic,
                language=request.language,
                education=education or "Not specified",
                learning_level=learning_level or "Beginner",
                learning_pace=learning_pace or "Normal",
            ):
                yield f"data: {json.dumps({'text': chunk})}\n\n"

            yield "data: [DONE]\n\n"

        except Exception as error:
            print(f"AI streaming error: {error}")
            message = {
                "error": "The AI service could not generate the answer. Please try again."
            }
            yield f"data: {json.dumps(message)}\n\n"

    return StreamingResponse(
        stream_response(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
