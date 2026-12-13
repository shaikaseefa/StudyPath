
from io import BytesIO

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.services.tts import (
    generate_lumi_audio,
    stream_lumi_audio,
)


router = APIRouter(prefix="/api/tts", tags=["Lumi Voice"])


class SpeakRequest(BaseModel):
    text: str = Field(min_length=1, max_length=12000)
    language: str = "తెలుగు"


@router.post("/speak")
def speak_with_lumi(request: SpeakRequest):
    """Existing complete WAV endpoint. Keep as fallback."""

    text = request.text.strip()

    if not text:
        raise HTTPException(
            status_code=400,
            detail="There is no text to speak.",
        )

    try:
        audio_data = generate_lumi_audio(
            text=text,
            language=request.language,
        )

        return StreamingResponse(
            BytesIO(audio_data),
            media_type="audio/wav",
            headers={
                "Content-Disposition": 'inline; filename="lumi-speech.wav"',
                "Cache-Control": "no-store",
            },
        )

    except ValueError as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        ) from error

    except Exception as error:
        print(f"Lumi TTS error: {error}")

        raise HTTPException(
            status_code=502,
            detail="Lumi could not generate speech. Please try again.",
        ) from error


@router.post("/stream")
def stream_speech_with_lumi(request: SpeakRequest):
    """New streaming endpoint. Returns raw PCM audio chunks."""

    text = request.text.strip()

    if not text:
        raise HTTPException(
            status_code=400,
            detail="There is no text to speak.",
        )

    try:
        audio_iterator = stream_lumi_audio(
            text=text,
            language=request.language,
        )

        return StreamingResponse(
            audio_iterator,
            media_type="audio/l16",
            headers={
                "X-Audio-Sample-Rate": "24000",
                "X-Audio-Channels": "1",
                "X-Audio-Format": "s16le",
                "Cache-Control": "no-store",
                "X-Accel-Buffering": "no",
            },
        )

    except ValueError as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        ) from error

    except Exception as error:
        print(f"Lumi streaming error: {error}")

        raise HTTPException(
            status_code=502,
            detail="Lumi could not start streaming. Please try again.",
        ) from error
