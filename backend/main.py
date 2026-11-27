import os
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from core.config import settings
from routes import health, ai, progress, revision, learning, nlp, intelligence, code

app = FastAPI(
    title="AlgoMentor AI Backend",
    description="Backend API powering AlgoMentor AI - Visual, Interactive, Adaptive DSA Learning Platform",
    version="1.0.0"
)

# Configure CORS - allow all Vercel preview deployments + localhost
# Using allow_origins=["*"] is safe for a public read API; credentials are not sent cross-origin.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,   # must be False when allow_origins=["*"]
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount routes
app.include_router(health.router)
app.include_router(ai.router)
app.include_router(progress.router)
app.include_router(revision.router)
app.include_router(learning.router)
app.include_router(learning.router, prefix="/api")
app.include_router(nlp.router)
app.include_router(intelligence.router)
app.include_router(code.router)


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
