from fastapi import APIRouter
from schemas.progress import UserProgressResponse, ProgressUpdateRequest
from services.progress_service import progress_service

router = APIRouter(prefix="/api/progress", tags=["progress"])


@router.get("", response_model=UserProgressResponse)
async def get_progress():
    return progress_service.get_user_progress()


@router.post("/update")
async def update_progress(req: ProgressUpdateRequest):
    return progress_service.update_progress(req)


@router.get("/recommendations")
async def get_recommendations():
    progress = progress_service.get_user_progress()
    return {
        "recommended_topic": progress.recommended_topic,
        "weak_topics": progress.weak_topics,
        "recommended_action": f"Focus on {progress.recommended_topic} to bring your mastery above 60%."
    }
