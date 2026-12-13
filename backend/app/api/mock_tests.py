
import json
import re
import logging
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.entities import (
    LearningHistory,
    SavedConcept,
    StudentProfile,
    MockTest,
    MockTestQuestion,
)
from app.schemas.mock_tests import (
    MockTestGenerateRequest,
    MockTestGenerateResponse,
    MockQuestionResponse,
    MockTestSubmitRequest,
    MockTestResultResponse,
    MockTestHistoryItem,
    MockTestStatsResponse,
)
from app.services.mock_test_service import generate_mock_questions


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/mock-tests",
    tags=["Mock Tests"],
)


# ==========================================================
# TOPIC NORMALIZATION
# ==========================================================

def normalize_topic(raw_topic: str) -> str:
    """
    Clean learning requests into genuine academic topics.
    Original learning history and saved concepts are untouched.
    """

    if not isinstance(raw_topic, str) or not raw_topic.strip():
        return ""

    topic = re.sub(r"\s+", " ", raw_topic.strip())
    topic = topic.strip(" .,!?:;-")

    prefixes = [
        r"^please\s+",
        r"^can you\s+",
        r"^could you\s+",
        r"^will you\s+",
        r"^explain about\s+",
        r"^explain\s+",
        r"^describe\s+",
        r"^what is\s+",
        r"^what are\s+",
        r"^tell me about\s+",
        r"^tell me\s+",
        r"^define\s+",
        r"^write about\s+",
        r"^teach me about\s+",
        r"^teach me\s+",
        r"^give me\s+",
    ]

    for _ in range(5):
        previous = topic

        for pattern in prefixes:
            topic = re.sub(
                pattern,
                "",
                topic,
                flags=re.IGNORECASE,
            ).strip()

        if topic == previous:
            break

    # Remove marks and duration instructions.
    topic = re.sub(
        r"\b\d+\s*(?:marks?|points?)\b",
        "",
        topic,
        flags=re.IGNORECASE,
    )

    topic = re.sub(
        r"\b(?:for|about)\s*\d+\s*"
        r"(?:mins?|minutes?|hours?)\b",
        "",
        topic,
        flags=re.IGNORECASE,
    )

    # Remove language and answer-format instructions.
    instruction_patterns = [
        r"\b(?:in simple words|in simple language|"
        r"in telugu|in english|step by step)\b",
        r"\b(?:with|using)\s+(?:a\s+)?"
        r"(?:simple\s+)?examples?\b",
        r"\bwith\s+(?:a\s+)?"
        r"(?:formula|definition|derivation)\b",
    ]

    for pattern in instruction_patterns:
        topic = re.sub(
            pattern,
            "",
            topic,
            flags=re.IGNORECASE,
        )

    # Remove trailing answer instructions.
    topic = re.sub(
        r"\s*[,;:-]?\s*"
        r"(?:and\s+)?"
        r"(?:the\s+)?"
        r"(?:formula|derivation|numerical examples?|"
        r"examples?|definition|explanation|diagram|"
        r"flowchart)\b.*$",
        "",
        topic,
        flags=re.IGNORECASE,
    )

    topic = re.sub(r"\s+", " ", topic)
    topic = topic.strip(" .,!?:;-")

    if not topic:
        return ""

    normalized_key = topic.casefold().strip()

    invalid_topics = {
        "self introduction",
        "introduction",
        "introduce yourself",
        "tell me about yourself",
        "yourself",
        "about yourself",
        "self introduction about",
    }

    if normalized_key in invalid_topics:
        return ""

    incomplete_endings = (
        " a",
        " an",
        " the",
        " and",
        " or",
        " with",
        " of",
        " in",
        " to",
        " about",
        " from",
        " for",
        " by",
        " on",
    )

    if normalized_key.endswith(incomplete_endings):
        return ""

    if (
        "yourself" in normalized_key
        and "introduction" in normalized_key
    ):
        return ""

    aliases = {
        "debrogile theorem": "De Broglie Theorem",
        "de broglie theorem": "De Broglie Theorem",
        "debroglie theorem": "De Broglie Theorem",

        "fraction": "Fractions",
        "fractions": "Fractions",
        "fraction ante enti": "Fractions",
        "fractions ante enti": "Fractions",
        "fractions enti": "Fractions",

        "photosynthesis": "Photosynthesis",

        "newton's first law": "Newton's First Law",
        "newtons first law": "Newton's First Law",

        "newton's second law": "Newton's Second Law",
        "newtons second law": "Newton's Second Law",

        "advantages of water": "Advantages of Water",
        "the advantages of water": "Advantages of Water",

        "advantages of sunlight": "Advantages of Sunlight",
        "the advantages of sunlight": "Advantages of Sunlight",
        "advanatges of sunlight": "Advantages of Sunlight",
        "advanatges od sunlight": "Advantages of Sunlight",
    }

    if normalized_key in aliases:
        return aliases[normalized_key]

    display_topic = topic.title()

    abbreviations = {
        "Ai": "AI",
        "Iot": "IoT",
        "Cpu": "CPU",
        "Html": "HTML",
        "Css": "CSS",
        "Api": "API",
        "Dna": "DNA",
        "Rna": "RNA",
    }

    for incorrect, correct in abbreviations.items():
        display_topic = re.sub(
            rf"\b{incorrect}\b",
            correct,
            display_topic,
        )

    return display_topic


# ==========================================================
# GET CLEANED LEARNED TOPIC RECORDS
# ==========================================================

def get_topic_records(db: Session):
    """
    Collect topics from learning history and saved concepts.
    """

    records = []

    history = db.query(LearningHistory).all()
    saved = db.query(SavedConcept).all()

    for item in history + saved:

        if not item.topic or not item.topic.strip():
            continue

        clean_topic = normalize_topic(item.topic)

        if not clean_topic:
            continue

        records.append({
            "original": item.topic.strip(),
            "clean": clean_topic,
        })

    return records


# ==========================================================
# GET AVAILABLE LEARNED TOPICS
# ==========================================================

@router.get("/topics")
def get_learned_topics(
    db: Session = Depends(get_db),
):
    """
    Return unique cleaned topics from actual learning records.
    """

    records = get_topic_records(db)

    unique_topics = {}

    for item in records:
        clean = item["clean"]

        if clean:
            unique_topics[clean.casefold()] = clean

    return {
        "topics": sorted(
            unique_topics.values(),
            key=str.casefold,
        )
    }


# ==========================================================
# GENERATE MOCK TEST
# ==========================================================

@router.post(
    "/generate",
    response_model=MockTestGenerateResponse,
)
def generate_test(
    request: MockTestGenerateRequest,
    db: Session = Depends(get_db),
):
    """
    Generate an AI-powered mock test
    using the student's learned concepts.
    """

    records = get_topic_records(db)

    selected_record = next(
        (
            item
            for item in records
            if item["clean"].casefold()
            == request.topic.strip().casefold()
        ),
        None,
    )

    if not selected_record:
        raise HTTPException(
            status_code=400,
            detail=(
                "Please choose a topic from your "
                "learned concepts."
            ),
        )

    selected_topic = selected_record["clean"]

    profile = (
        db.query(StudentProfile)
        .filter(StudentProfile.id == 1)
        .first()
    )

    if not profile:
        raise HTTPException(
            status_code=400,
            detail="Please complete your student profile first.",
        )

    try:
        questions = generate_mock_questions(
            topic=selected_topic,
            difficulty=request.difficulty,
            question_count=request.question_count,
            education=profile.education,
            learning_level=profile.learning_level,
            learning_pace=profile.learning_pace,
            language=profile.preferred_language or "English",
        )

        if (
            not questions
            or len(questions) != request.question_count
        ):
            raise ValueError(
                "The AI did not generate the requested "
                "number of valid questions."
            )

        test = MockTest(
            topic=selected_topic,
            difficulty=request.difficulty,
            question_count=len(questions),
        )

        db.add(test)
        db.flush()

        response_questions = []

        for item in questions:

            question = MockTestQuestion(
                test_id=test.id,
                question=item["question"],
                options_json=json.dumps(item["options"]),
                correct_answer=item["correct_answer"],
                explanation=item["explanation"],
                position=item["position"],
            )

            db.add(question)
            db.flush()

            response_questions.append(
                MockQuestionResponse(
                    id=question.id,
                    question=question.question,
                    options=item["options"],
                    position=question.position,
                )
            )

        db.commit()

        return MockTestGenerateResponse(
            test_id=test.id,
            topic=test.topic,
            difficulty=test.difficulty,
            question_count=len(response_questions),
            questions=response_questions,
        )

    except HTTPException:
        db.rollback()
        raise

    except Exception as exc:
        # Print the full internal error in the backend terminal.
        logger.exception("Mock test generation failed")

        db.rollback()

        raise HTTPException(
            status_code=502,
            detail=(
                "Question generation failed. "
                "No test was created. Please try again."
            ),
        ) from exc


# ==========================================================
# SUBMIT AND EVALUATE MOCK TEST
# ==========================================================

@router.post(
    "/{test_id}/submit",
    response_model=MockTestResultResponse,
)
def submit_test(
    test_id: int,
    request: MockTestSubmitRequest,
    db: Session = Depends(get_db),
):
    """
    Validate answers, evaluate the test,
    calculate scores and return explanations.
    """

    try:
        test = (
            db.query(MockTest)
            .filter(MockTest.id == test_id)
            .first()
        )

        if not test:
            raise HTTPException(
                status_code=404,
                detail="Mock test not found.",
            )

        if test.completed_at is not None:
            raise HTTPException(
                status_code=400,
                detail="This test has already been submitted.",
            )

        questions = (
            db.query(MockTestQuestion)
            .filter(MockTestQuestion.test_id == test_id)
            .order_by(MockTestQuestion.position)
            .all()
        )

        if not questions:
            raise HTTPException(
                status_code=400,
                detail="This test contains no questions.",
            )

        question_map = {
            question.id: question
            for question in questions
        }

        submitted_ids = [
            answer.question_id
            for answer in request.answers
        ]

        if len(submitted_ids) != len(set(submitted_ids)):
            raise HTTPException(
                status_code=400,
                detail="Duplicate question answers are not allowed.",
            )

        for answer in request.answers:

            if answer.question_id not in question_map:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        f"Question ID {answer.question_id} "
                        "does not belong to this test."
                    ),
                )

        expected_ids = set(question_map.keys())
        submitted_id_set = set(submitted_ids)

        missing_ids = expected_ids - submitted_id_set

        if missing_ids:
            raise HTTPException(
                status_code=400,
                detail={
                    "message": (
                        "Please answer every question "
                        "before submitting."
                    ),
                    "unanswered_question_ids": sorted(missing_ids),
                },
            )

        if len(submitted_ids) != len(questions):
            raise HTTPException(
                status_code=400,
                detail="The submitted answer count is invalid.",
            )

        answer_map = {}

        for answer in request.answers:

            selected_answer = answer.selected_answer

            if (
                not isinstance(selected_answer, str)
                or not selected_answer.strip()
            ):
                raise HTTPException(
                    status_code=400,
                    detail=(
                        f"Question {answer.question_id} "
                        "has an empty answer."
                    ),
                )

            question = question_map[answer.question_id]

            try:
                options = json.loads(question.options_json)
            except (json.JSONDecodeError, TypeError):
                raise HTTPException(
                    status_code=500,
                    detail="Stored question options are invalid.",
                )

            if (
                not isinstance(options, list)
                or len(options) != 4
            ):
                raise HTTPException(
                    status_code=500,
                    detail="Stored question data is invalid.",
                )

            matching_options = [
                option
                for option in options
                if isinstance(option, str)
                and option == selected_answer.strip()
            ]

            if len(matching_options) != 1:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        f"Invalid answer submitted for "
                        f"question {answer.question_id}."
                    ),
                )

            answer_map[answer.question_id] = matching_options[0]

        correct_count = 0
        reviews = []

        for question in questions:

            selected_answer = answer_map[question.id]

            is_correct = (
                selected_answer == question.correct_answer
            )

            if is_correct:
                correct_count += 1

            question.selected_answer = selected_answer

            reviews.append({
                "question_id": question.id,
                "question": question.question,
                "options": json.loads(question.options_json),
                "selected_answer": selected_answer,
                "correct_answer": question.correct_answer,
                "is_correct": is_correct,
                "explanation": question.explanation,
            })

        total_questions = len(questions)

        incorrect_count = total_questions - correct_count

        score = round(
            (correct_count / total_questions) * 100,
            2,
        )

        test.score = score
        test.completed_at = datetime.utcnow()

        db.commit()

        return MockTestResultResponse(
            test_id=test.id,
            topic=test.topic,
            difficulty=test.difficulty,
            total_questions=total_questions,
            correct_answers=correct_count,
            incorrect_answers=incorrect_count,
            score=score,
            reviews=reviews,
        )

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        logger.exception("Mock test submission failed")
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail=(
                "Unable to submit the test. "
                "Please try again."
            ),
        )


# ==========================================================
# MOCK TEST HISTORY
# ==========================================================

@router.get(
    "/history",
    response_model=list[MockTestHistoryItem],
)
def get_mock_test_history(
    db: Session = Depends(get_db),
):
    """
    Return completed tests, newest first.
    """

    tests = (
        db.query(MockTest)
        .filter(
            MockTest.completed_at.isnot(None)
        )
        .order_by(
            MockTest.completed_at.desc()
        )
        .all()
    )

    return tests


# ==========================================================
# MOCK TEST STATISTICS
# ==========================================================

@router.get(
    "/stats",
    response_model=MockTestStatsResponse,
)
def get_mock_test_stats(
    db: Session = Depends(get_db),
):
    """
    Return completed test count and average score.
    """

    result = (
        db.query(
            func.count(MockTest.id),
            func.avg(MockTest.score),
        )
        .filter(
            MockTest.completed_at.isnot(None)
        )
        .first()
    )

    completed_count = result[0] or 0
    average_score = result[1] or 0

    return MockTestStatsResponse(
        tests_completed=completed_count,
        average_score=round(
            float(average_score),
            2,
        ),
    )
