
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.database import Base, engine
from app.models import entities

# Import API routers
from app.api.profile import router as profile_router
from app.api.learning import router as learning_router
from app.api.ai_teacher import router as ai_teacher_router
from app.api.tts import router as tts_router
from app.api.mock_tests import router as mock_tests_router


# Create database tables
Base.metadata.create_all(bind=engine)


# Initialize FastAPI application
app = FastAPI(
    title="StudyPath API",
    description="Backend API for personalized student learning",
    version="1.0.0",
)


# Configure frontend connection
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://study-path-three.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Register API routes
app.include_router(profile_router)
app.include_router(learning_router)
app.include_router(ai_teacher_router)
app.include_router(tts_router)
app.include_router(mock_tests_router)


# Home endpoint
@app.get("/")
def home():
    return {
        "message": "Welcome to StudyPath API",
        "status": "running",
    }


# Health check endpoint
@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "application": "StudyPath",
        "database": "connected",
        "ai": "Gemini configured",
        "voice": "Lumi TTS available",
    }
