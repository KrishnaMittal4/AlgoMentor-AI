import os
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from core.config import settings
from routes import health, ai, progress, revision, learning, nlp

app = FastAPI(
    title="AlgoMentor AI Backend",
    description="Backend API powering AlgoMentor AI - Visual, Interactive, Adaptive DSA Learning Platform",
    version="1.0.0"
)

# Configure CORS
origins = [
    settings.FRONTEND_URL,
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "https://algomentor-ai.vercel.app"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$|^https://[a-zA-Z0-9-]+\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount routes
app.include_router(health.router)
app.include_router(ai.router)
app.include_router(progress.router)
app.include_router(revision.router)
app.include_router(learning.router)
app.include_router(nlp.router)


@app.get("/")
async def root():
    return {
        "message": "Welcome to AlgoMentor AI API",
        "docs_url": "/docs",
        "health_check": "/health"
    }


if __name__ == "__main__":
    # Render assigns the PORT dynamically via environment variable
    port = int(os.environ.get("PORT", settings.PORT))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
