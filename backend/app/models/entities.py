
from datetime import datetime

from sqlalchemy import (
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class StudentProfile(Base):
    __tablename__ = "student_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(150))
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    education: Mapped[str | None] = mapped_column(String(100), nullable=True)
    course: Mapped[str | None] = mapped_column(String(100), nullable=True)
    year: Mapped[str | None] = mapped_column(String(50), nullable=True)
    goal: Mapped[str | None] = mapped_column(Text, nullable=True)
    preferred_language: Mapped[str] = mapped_column(
        String(50), default="English"
    )
    learning_level: Mapped[str | None] = mapped_column(
        String(50), nullable=True
    )
    learning_pace: Mapped[str | None] = mapped_column(
        String(50), nullable=True
    )
    daily_study_time: Mapped[str | None] = mapped_column(
        String(50), nullable=True
    )
    profile_photo: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )


class LearningHistory(Base):
    __tablename__ = "learning_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    topic: Mapped[str] = mapped_column(String(255))
    language: Mapped[str] = mapped_column(String(50), default="English")
    asked_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow
    )


class SavedConcept(Base):
    __tablename__ = "saved_concepts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    topic: Mapped[str] = mapped_column(String(255))
    language: Mapped[str] = mapped_column(String(50), default="English")
    saved_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow
    )


class MockTest(Base):
    __tablename__ = "mock_tests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    topic: Mapped[str] = mapped_column(String(255))
    difficulty: Mapped[str] = mapped_column(String(50))
    question_count: Mapped[int] = mapped_column(Integer)
    score: Mapped[float | None] = mapped_column(Float, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime, nullable=True
    )


class MockTestQuestion(Base):
    __tablename__ = "mock_test_questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)

    test_id: Mapped[int] = mapped_column(
        ForeignKey("mock_tests.id", ondelete="CASCADE"),
        index=True,
    )

    question: Mapped[str] = mapped_column(Text)
    options_json: Mapped[str] = mapped_column(Text)
    correct_answer: Mapped[str] = mapped_column(String(500))
    explanation: Mapped[str] = mapped_column(Text)

    selected_answer: Mapped[str | None] = mapped_column(
        String(500), nullable=True
    )

    position: Mapped[int] = mapped_column(Integer)
