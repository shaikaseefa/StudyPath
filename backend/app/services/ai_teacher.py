
import os
import re
from pathlib import Path

from dotenv import load_dotenv
from google import genai


# Load API key from backend/.env
BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env")

API_KEY = os.getenv("GEMINI_API_KEY")

MODEL_NAME = "gemini-3.5-flash-lite"

# Reuse one Gemini client
client = genai.Client(api_key=API_KEY) if API_KEY else None


# Detect the requested university answer length
def get_answer_settings(topic: str):
    match = re.search(
        r"\b(2|5|10)\s*[- ]?\s*marks?\b",
        topic.lower()
    )

    if match:
        marks = int(match.group(1))

        if marks == 2:
            return {
                "marks": 2,
                "max_output_tokens": 350,
                "answer_length": "50-100 words",
            }

        if marks == 5:
            return {
                "marks": 5,
                "max_output_tokens": 1100,
                "answer_length": "250-400 words",
            }

        if marks == 10:
            return {
                "marks": 10,
                "max_output_tokens": 1800,
                "answer_length": "550-750 words",
            }

    return {
        "marks": 0,
        "max_output_tokens": 900,
        "answer_length": "150-250 words, adjusted to the topic complexity",
    }


def build_prompt(
    topic: str,
    language: str,
    education: str,
    learning_level: str,
    learning_pace: str,
):
    settings = get_answer_settings(topic)
    marks = settings["marks"]

    if marks == 2:
        answer_instruction = """
Write a short, direct 2-mark answer.
Include the definition or two important points.
Avoid unnecessary introductions.
"""

    elif marks == 5:
        answer_instruction = """
Write a proper 5-mark academic answer.

Structure:
1. Brief introduction or definition.
2. Important points with headings.
3. Explanation of each point.
4. One suitable example where relevant.
5. Short conclusion.

Do not reduce the answer to one or two sentences.
"""

    elif marks == 10:
        answer_instruction = """
Write a complete 10-mark university examination answer.

Use this structure wherever appropriate:

1. Introduction
2. Definition or basic concept
3. Detailed explanation with clear headings and subheadings
4. Important principles, features, advantages or working steps
5. Relevant examples or applications
6. Formulae, equations or labelled diagram guidance wherever relevant
7. Advantages and limitations, if applicable
8. Conclusion

IMPORTANT:
- Explain every major point in meaningful detail.
- Do not provide only headings or one-line points.
- Do not skip important concepts.
- Use simple academic English that a college student can understand
  and reproduce in an examination.
- Make the answer sufficiently detailed for 10 marks.
"""

    else:
        answer_instruction = """
Answer the exact question with a useful explanation.

Start with a definition when appropriate.
Explain the important concepts step by step.
Include examples and applications where useful.
Finish with a short summary.

Do not make the answer unnecessarily short.
Adjust the depth to the complexity of the question.
"""

    return f"""
You are StudyPath, an accurate, friendly and patient AI teacher.

STUDENT DETAILS:
Education: {education}
Learning level: {learning_level}
Learning pace: {learning_pace}
Preferred language: {language}

STUDENT QUESTION:
{topic}

ANSWER REQUIREMENTS:
{answer_instruction}

TARGET LENGTH:
Approximately {settings["answer_length"]}.

TEACHING RULES:
1. Answer the exact question.
2. Adapt the explanation to the student's education and level.
3. Use simple, clear and student-friendly language.
4. Explain important concepts rather than merely listing them.
5. Include correct formulas and explain their symbols when relevant.
6. Give accurate examples when useful.
7. Never invent facts, formulas or references.
8. Clearly mention uncertainty when necessary.
9. Respond entirely in {language}.
10. Use meaningful headings and short paragraphs.
11. Never intentionally stop halfway through an explanation.
12. Complete the conclusion before finishing.

MATHEMATICAL FORMATTING:
- Use $...$ for inline mathematical expressions.
- Use $$...$$ for displayed equations.
- Use \\frac{{a}}{{b}} for fractions.
- Use x^2 for powers and \\sqrt{{25}} for square roots.
- Never put mathematical expressions inside backticks.
- Keep mathematical notation valid and readable.

IMPORTANT:
The student's requested marks determine the answer depth.
Never apply the 2-mark or short-answer style to a 10-mark question.
Do not sacrifice essential explanation merely to save tokens.
"""


def get_generation_config(topic: str):
    settings = get_answer_settings(topic)

    return {
        "temperature": 0.2,
        "max_output_tokens": settings["max_output_tokens"],
        "thinking_level": "low",
    }


def generate_explanation(
    topic: str,
    language: str = "English",
    education: str = "Not specified",
    learning_level: str = "Beginner",
    learning_pace: str = "Normal",
):
    if not client:
        raise ValueError(
            "GEMINI_API_KEY is missing from backend/.env"
        )

    prompt = build_prompt(
        topic,
        language,
        education,
        learning_level,
        learning_pace,
    )

    response = client.interactions.create(
        model=MODEL_NAME,
        input=prompt,
        store=False,
        generation_config=get_generation_config(topic),
    )

    answer = response.output_text

    if not answer:
        raise ValueError(
            "The AI did not return an explanation."
        )

    return answer


def generate_explanation_stream(
    topic: str,
    language: str = "English",
    education: str = "Not specified",
    learning_level: str = "Beginner",
    learning_pace: str = "Normal",
):
    if not client:
        raise ValueError(
            "GEMINI_API_KEY is missing from backend/.env"
        )

    prompt = build_prompt(
        topic,
        language,
        education,
        learning_level,
        learning_pace,
    )

    stream = client.interactions.create(
        model=MODEL_NAME,
        input=prompt,
        store=False,
        stream=True,
        generation_config=get_generation_config(topic),
    )

    for event in stream:
        if (
            event.event_type == "step.delta"
            and getattr(event.delta, "type", None) == "text"
        ):
            if event.delta.text:
                yield event.delta.text
