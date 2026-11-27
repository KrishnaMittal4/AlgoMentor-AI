from fastapi import APIRouter
import os

router = APIRouter(tags=["health"])


@router.get("/health")
async def health_check():
    return {
        "status": "ok",
        "service": "AlgoMentor AI Backend",
        "environment": os.getenv("ENVIRONMENT", "development")
    }
