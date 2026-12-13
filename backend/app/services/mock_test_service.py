
import json
import re
import string

from app.services.ai_teacher import client, MODEL_NAME


# ==========================================================
# TEXT NORMALIZATION
# ==========================================================

def normalize_text(value: str) -> str:
    """Normalize text for duplicate and answer comparisons."""

    value = value.strip().casefold()
    value = re.sub(r"\s+", " ", value)

    # Ignore punctuation differences during comparisons.
    value = value.translate(
        str.maketrans("", "", string.punctuation)
    )

    return value.strip()


def clean_text(value: str) -> str:
    """Clean generated text without changing its meaning."""

    return re.sub(r"\s+", " ", value.strip())


# ==========================================================
# INPUT VALIDATION
# ==========================================================

def validate_generation_inputs(
    topic: str,
    difficulty: str,
    question_count: int,
):
    """Validate the test generation request."""

    if not isinstance(topic, str) or not topic.strip():
        raise ValueError("Please provide a valid learning topic.")

    if len(topic.strip()) > 255:
        raise ValueError("The topic is too long.")

    if difficulty not in {"Easy", "Medium", "Hard"}:
        raise ValueError(
            "Difficulty must be Easy, Medium, or Hard."
        )

    if (
        isinstance(question_count, bool)
        or not isinstance(question_count, int)
        or not 5 <= question_count <= 20
    ):
        raise ValueError(
            "Question count must be between 5 and 20."
        )


# ==========================================================
# QUESTION VALIDATION
# ==========================================================

def validate_question(
    item: dict,
    index: int,
    seen_questions: set,
):
    """
    Validate one AI-generated question.

    No question is accepted unless its structure,
    options, answer and explanation are valid.
    """

    if not isinstance(item, dict):
        raise ValueError(
            f"Question {index} has an invalid structure."
        )

    question = item.get("question")
    options = item.get("options")
    correct_answer = item.get("correct_answer")
    explanation = item.get("explanation")

    # Validate question text.
    if not isinstance(question, str) or not question.strip():
        raise ValueError(
            f"Question {index} is empty."
        )

    question = clean_text(question)

    if len(question) < 10 or len(question) > 700:
        raise ValueError(
            f"Question {index} has an invalid length."
        )

    # Reject obvious placeholder questions.
    placeholder_patterns = [
        r"^question\s*\d*\s*[:.)-]?$",
        r"^sample question",
        r"^placeholder",
        r"^insert question",
    ]

    if any(
        re.match(pattern, question, re.IGNORECASE)
        for pattern in placeholder_patterns
    ):
        raise ValueError(
            f"Question {index} is a placeholder, not a real question."
        )

    normalized_question = normalize_text(question)

    if normalized_question in seen_questions:
        raise ValueError(
            f"Question {index} duplicates another question."
        )

    seen_questions.add(normalized_question)

    # Validate exactly four options.
    if (
        not isinstance(options, list)
        or len(options) != 4
    ):
        raise ValueError(
            f"Question {index} must contain exactly four options."
        )

    cleaned_options = []

    for option_index, option in enumerate(options, start=1):

        if not isinstance(option, str) or not option.strip():
            raise ValueError(
                f"Question {index}, option {option_index} is empty."
            )

        option = clean_text(option)

        if len(option) > 250:
            raise ValueError(
                f"Question {index} has an excessively long option."
            )

        if normalize_text(option) in {
            "option a",
            "option b",
            "option c",
            "option d",
            "your answer",
            "correct answer",
            "none provided",
        }:
            raise ValueError(
                f"Question {index} contains a placeholder option."
            )

        cleaned_options.append(option)

    normalized_options = [
        normalize_text(option)
        for option in cleaned_options
    ]

    if len(set(normalized_options)) != 4:
        raise ValueError(
            f"Question {index} contains duplicate options."
        )

    # Validate correct answer.
    if (
        not isinstance(correct_answer, str)
        or not correct_answer.strip()
    ):
        raise ValueError(
            f"Question {index} has no correct answer."
        )

    correct_answer = clean_text(correct_answer)

    matching_options = [
        option
        for option in cleaned_options
        if normalize_text(option)
        == normalize_text(correct_answer)
    ]

    if len(matching_options) != 1:
        raise ValueError(
            f"Question {index} has an invalid or ambiguous correct answer."
        )

    # Store the exact option text.
    correct_answer = matching_options[0]

    # Validate explanation.
    if (
        not isinstance(explanation, str)
        or not explanation.strip()
    ):
        raise ValueError(
            f"Question {index} has no explanation."
        )

    explanation = clean_text(explanation)

    if len(explanation) < 15 or len(explanation) > 2000:
        raise ValueError(
            f"Question {index} has an invalid explanation length."
        )

    return {
        "question": question,
        "options": cleaned_options,
        "correct_answer": correct_answer,
        "explanation": explanation,
        "position": index,
    }


# ==========================================================
# GENERATE MOCK QUESTIONS
# ==========================================================

def generate_mock_questions(
    topic: str,
    difficulty: str,
    question_count: int,
    education: str | None = None,
    learning_level: str | None = None,
    learning_pace: str | None = None,
    language: str = "English",
):
    """
    Generate personalized MCQs using Gemini.

    This function does not use hardcoded questions,
    sample questions or fallback test data.

    Correct answers remain on the backend.
    """

    # Check Gemini configuration.
    if client is None:
        raise RuntimeError(
            "Gemini API is not configured. "
            "Check the backend .env configuration."
        )

    validate_generation_inputs(
        topic,
        difficulty,
        question_count,
    )

    student_education = education or "Not specified"
    student_level = learning_level or "Not specified"
    student_pace = learning_pace or "Normal"
    preferred_language = language or "English"

    difficulty_guidance = {
        "Easy": """
- Test fundamental understanding and definitions.
- Use straightforward wording.
- Focus on one concept at a time.
- Include basic application questions where appropriate.
""",
        "Medium": """
- Test conceptual understanding and application.
- Include examples, comparisons and basic problem-solving.
- Require understanding rather than memorization.
""",
        "Hard": """
- Test deeper conceptual understanding and analytical thinking.
- Include application-based and multi-step reasoning.
- Do not make questions difficult through confusing language.
""",
    }

    prompt = f"""
You are StudyPath's academic assessment designer.

Create a genuine educational multiple-choice assessment.

STUDENT PROFILE:
- Education: {student_education}
- Learning level: {student_level}
- Learning pace: {student_pace}
- Preferred language: {preferred_language}

TEST REQUIREMENTS:
- Exact topic: {topic.strip()}
- Difficulty: {difficulty}
- Exact question count: {question_count}

STUDENT ADAPTATION:
1. Match the questions to the student's education and learning level.
2. Use appropriate vocabulary and academic depth.
3. Do not assume postgraduate-level knowledge.
4. Do not oversimplify advanced undergraduate concepts.
5. Keep questions within the selected topic and necessary prerequisites.
6. Do not introduce unrelated subjects.

DIFFICULTY:
{difficulty_guidance[difficulty]}

QUESTION QUALITY:
1. Write genuine, meaningful academic questions.
2. Do not generate dummy, placeholder, template or sample questions.
3. Do not repeat the same question in different wording.
4. Every question must have exactly one defensibly correct answer.
5. Every question must have exactly four distinct options.
6. Distractors must be plausible but clearly incorrect.
7. Do not use "All of the above" or "None of the above".
8. Avoid ambiguous wording and trick questions.
9. Do not reveal the answer in the question.
10. Distribute correct answers across different option positions.
11. Do not make the correct option consistently longer.

FACTUAL RELIABILITY:
1. Use established academic knowledge.
2. Check formulas, definitions and reasoning carefully.
3. Ensure the correct answer matches the question.
4. Ensure the other options are incorrect in context.
5. Do not invent facts, formulas or references.
6. If uncertain about a fact, do not create a question based on it.
7. Do not claim to have checked external sources unless you actually have.

EXPLANATIONS:
1. Explain why the correct answer is correct.
2. Give understandable reasoning.
3. Include formulas or examples where useful.
4. Use the student's preferred language.
5. Avoid explanations that merely repeat the answer.

LANGUAGE:
- Questions: {preferred_language}
- Options: {preferred_language}
- Explanations: {preferred_language}
- Preserve standard technical terms when necessary.

FINAL CHECK:
Check every question for:
- Topic relevance.
- Correct education level.
- Appropriate difficulty.
- Four unique options.
- Exactly one correct option.
- Correct answer matching an option exactly.
- A meaningful explanation.
- No repeated or placeholder questions.

Return exactly {question_count} questions.

OUTPUT:
Return ONLY valid JSON.
Do not include Markdown fences or additional text.

Use this exact structure:

{{
    "questions": [
        {{
            "question": "A genuine academic question?",
            "options": [
                "First option",
                "Second option",
                "Third option",
                "Fourth option"
            ],
            "correct_answer": "Exact text of the correct option",
            "explanation": "A clear explanation of the answer."
        }}
    ]
}}
"""

    # ======================================================
    # GEMINI GENERATION
    # ======================================================

    try:
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=prompt,
            config={
                "temperature": 0.2,
                "response_mime_type": "application/json",
            },
        )

    except Exception as exc:
        raise RuntimeError(
            "AI question generation failed. "
            "Please try again later."
        ) from exc

    response_text = response.text

    if not response_text or not response_text.strip():
        raise ValueError(
            "AI returned an empty response. "
            "No test was created."
        )

    # ======================================================
    # JSON VALIDATION
    # ======================================================

    try:
        data = json.loads(response_text)

    except json.JSONDecodeError as exc:
        raise ValueError(
            "AI returned invalid JSON. "
            "No test was created."
        ) from exc

    if not isinstance(data, dict):
        raise ValueError(
            "AI returned an invalid response structure."
        )

    questions = data.get("questions")

    if not isinstance(questions, list):
        raise ValueError(
            "AI response does not contain a valid question list."
        )

    if len(questions) != question_count:
        raise ValueError(
            f"Expected {question_count} questions, "
            f"but received {len(questions)}. "
            "No test was created."
        )

    # ======================================================
    # VALIDATE EVERY GENERATED QUESTION
    # ======================================================

    validated_questions = []
    seen_questions = set()

    for index, item in enumerate(questions, start=1):

        validated_question = validate_question(
            item=item,
            index=index,
            seen_questions=seen_questions,
        )

        validated_questions.append(validated_question)

    # Return only after every question passes validation.
    return validated_questions
