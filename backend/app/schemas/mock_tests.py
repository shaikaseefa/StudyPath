
from datetime import datetime

from pydantic import BaseModel, Field


# Request: Generate a new mock test
class MockTestGenerateRequest(BaseModel):
    topic: str = Field(min_length=2, max_length=255)
    difficulty: str = Field(pattern="^(Easy|Medium|Hard)$")
    question_count: int = Field(ge=5, le=20)


# A question shown to the student
# Correct answers are deliberately not included here.
class MockQuestionResponse(BaseModel):
    id: int
    question: str
    options: list[str]
    position: int


# Response after generating a test
class MockTestGenerateResponse(BaseModel):
    test_id: int
    topic: str
    difficulty: str
    question_count: int
    questions: list[MockQuestionResponse]


# One selected answer submitted by the student
class AnswerSubmission(BaseModel):
    question_id: int
    selected_answer: str


# Request: Submit the completed test
class MockTestSubmitRequest(BaseModel):
    answers: list[AnswerSubmission]


# Question review shown after submission
class MockQuestionReview(BaseModel):
    question_id: int
    question: str
    options: list[str]
    selected_answer: str | None
    correct_answer: str
    is_correct: bool
    explanation: str


# Response after scoring the test
class MockTestResultResponse(BaseModel):
    test_id: int
    topic: str
    difficulty: str
    total_questions: int
    correct_answers: int
    incorrect_answers: int
    score: float
    reviews: list[MockQuestionReview]


# Previous test information
class MockTestHistoryItem(BaseModel):
    id: int
    topic: str
    difficulty: str
    question_count: int
    score: float | None
    completed_at: datetime | None


# Dashboard statistics
class MockTestStatsResponse(BaseModel):
    tests_completed: int
    average_score: float
