
import os
import struct
import time
from pathlib import Path
from typing import Iterator

from dotenv import load_dotenv
from google import genai
from google.genai import types


BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env")

API_KEY = os.getenv("GEMINI_API_KEY")

MODEL_NAME = "gemini-3.8-flash-tts"
VOICE_NAME = "Lumi"
SAMPLE_RATE = 24000

client = (
    genai.Client(
        api_key=API_KEY,
        http_options=types.HttpOptions(api_version="v1beta"),
    )
    if API_KEY
    else None
)


VOICE_STYLES = {
    
"తెలుగు": (
    "Speak in authentic, natural Indian Telugu, like a native "
    "Telugu-speaking teacher from Andhra Pradesh or Telangana. "
    "Use a friendly, familiar, everyday conversational Telugu style, "
    "not formal textbook Telugu or translated Telugu. "
    "Use natural regional Telugu expressions, familiar spoken words, "
    "and native Telugu sentence patterns wherever appropriate. "
    "Maintain authentic Telugu intonation, rhythm, word stress, "
    "vowel length and pronunciation. "
    "Sound warm, relaxed, friendly and approachable, like a teacher "
    "explaining something naturally to a student in a classroom. "
    "Avoid an artificial foreign accent, Hindi-influenced accent, "
    "robotic delivery, newsreader style and overly formal language. "
    "Do not force slang or exaggerate regional pronunciation. "
    "Keep explanations grammatically correct and easy to understand. "
    "Pronounce English technical terms naturally in Indian English "
    "when they appear in Telugu explanations. "
    "Preserve the supplied meaning and read every sentence completely. "
    "Do not translate, omit, repeat or invent words."
),


    "English": (
        "Speak in clear, natural Indian English with a warm, gentle, "
        "patient teacher personality. Use a soft, comfortable "
        "lower-register pitch and a calm, encouraging pace. "
        "Avoid robotic or exaggerated delivery. "
        "Read the text exactly as written."
    ),

    "हिन्दी": (
        "Speak in natural, conversational Indian Hindi with a warm, "
        "gentle, patient teacher personality. Use a soft, comfortable "
        "lower-register pitch and a calm, encouraging pace. "
        "Avoid robotic or exaggerated delivery. "
        "Read the text exactly as written."
    ),

    "Tamil": (
        "Speak in natural conversational Tamil with a warm, gentle, "
        "patient teacher personality. Use a soft, comfortable "
        "lower-register pitch and a calm, encouraging pace. "
        "Read the text exactly as written."
    ),

    "Kannada": (
        "Speak in natural conversational Kannada with a warm, gentle, "
        "patient teacher personality. Use a soft, comfortable "
        "lower-register pitch and a calm, encouraging pace. "
        "Read the text exactly as written."
    ),
}


LANGUAGE_CODES = {
    "తెలుగు": "te-IN",
    "English": "en-IN",
    "हिन्दी": "hi-IN",
    "Tamil": "ta-IN",
    "Kannada": "kn-IN",
}


def build_tts_request(text: str, language: str):
    style = VOICE_STYLES.get(
        language,
        VOICE_STYLES["English"],
    )

    content = [
        types.Content(
            role="user",
            parts=[
                types.Part(
                    text=text,
                    speech_metadata=types.SpeechMetadata(
                        style=style
                    ),
                )
            ],
        )
    ]

    config = types.GenerateContentConfig(
        response_modalities=["AUDIO"],
        speech_config=types.SpeechConfig(
            language_code=LANGUAGE_CODES.get(
                language,
                "en-IN",
            ),
            voice_config=types.VoiceConfig(
                prebuilt_voice_config=types.PrebuiltVoiceConfig(
                    voice_name=VOICE_NAME
                )
            ),
        ),
    )

    return content, config


def convert_to_wav(audio_data: bytes, mime_type: str) -> bytes:
    bits_per_sample = 16
    sample_rate = SAMPLE_RATE

    for parameter in mime_type.split(";"):
        parameter = parameter.strip()

        if parameter.lower().startswith("rate="):
            try:
                sample_rate = int(parameter.split("=", 1)[1])
            except ValueError:
                pass

        if parameter.startswith("audio/L"):
            try:
                bits_per_sample = int(parameter.split("L", 1)[1])
            except (ValueError, IndexError):
                pass

    channels = 1
    bytes_per_sample = bits_per_sample // 8
    block_align = channels * bytes_per_sample
    byte_rate = sample_rate * block_align
    data_size = len(audio_data)

    header = struct.pack(
        "<4sI4s4sIHHIIHH4sI",
        b"RIFF",
        36 + data_size,
        b"WAVE",
        b"fmt ",
        16,
        1,
        channels,
        sample_rate,
        byte_rate,
        block_align,
        bits_per_sample,
        b"data",
        data_size,
    )

    return header + audio_data


def generate_lumi_audio(
    text: str,
    language: str = "తెలుగు",
) -> bytes:
    """Generate a complete WAV file as a fallback."""

    if not client:
        raise ValueError("GEMINI_API_KEY is missing from backend/.env")

    clean_text = text.strip()

    if not clean_text:
        raise ValueError("There is no text to convert into speech.")

    content, config = build_tts_request(clean_text, language)

    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=content,
        config=config,
    )

    for candidate in response.candidates or []:
        if not candidate.content:
            continue

        for part in candidate.content.parts or []:
            if part.inline_data and part.inline_data.data:
                audio_data = bytes(part.inline_data.data)
                mime_type = part.inline_data.mime_type or ""

                if mime_type.lower().startswith("audio/wav"):
                    return audio_data

                return convert_to_wav(audio_data, mime_type)

    raise ValueError("Lumi did not return audio. Please try again.")


def stream_lumi_audio(
    text: str,
    language: str = "తెలుగు",
) -> Iterator[bytes]:
    """
    Stream raw 16-bit PCM audio from Gemini.

    Each request should contain a reasonably short speech segment
    to reduce the amount of text Gemini must process at once.
    """

    if not client:
        raise ValueError("GEMINI_API_KEY is missing from backend/.env")

    clean_text = text.strip()

    if not clean_text:
        raise ValueError("There is no text to convert into speech.")

    content, config = build_tts_request(clean_text, language)

    started_at = time.perf_counter()
    first_audio = True
    received_audio = False

    response_stream = client.models.generate_content_stream(
        model=MODEL_NAME,
        contents=content,
        config=config,
    )

    for chunk in response_stream:
        for candidate in chunk.candidates or []:
            if not candidate.content:
                continue

            for part in candidate.content.parts or []:
                if part.inline_data and part.inline_data.data:
                    audio_data = bytes(part.inline_data.data)

                    if audio_data:
                        received_audio = True

                        if first_audio:
                            first_audio = False
                            elapsed = time.perf_counter() - started_at
                            print(
                                f"Lumi first audio received in "
                                f"{elapsed:.2f} seconds"
                            )

                        yield audio_data

    if not received_audio:
        raise ValueError("Lumi did not return streaming audio.")
