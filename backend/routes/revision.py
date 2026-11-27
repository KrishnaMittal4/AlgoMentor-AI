from typing import List
from fastapi import APIRouter
from schemas.progress import RevisionItem, RevisionResultRequest
from services.progress_service import progress_service

router = APIRouter(prefix="/api/revision", tags=["revision"])


@router.get("", response_model=List[RevisionItem])
async def list_revision_items():
    return progress_service.get_revision_items()


@router.post("/result")
async def record_revision_result(req: RevisionResultRequest):
    return progress_service.record_revision_result(req.concept_key, req.rating)
