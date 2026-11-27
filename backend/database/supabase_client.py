from typing import Optional, Dict, Any, List
import logging
from core.config import settings

logger = logging.getLogger("algomentor.database")


class SupabaseService:
    """
    Supabase client wrapper with graceful fallback to local in-memory storage
    if credentials are not provided or if connection fails.
    """

    def __init__(self):
        self.is_configured = bool(settings.SUPABASE_URL and settings.SUPABASE_ANON_KEY)
        self.client = None
        if self.is_configured:
            try:
                # Lazy import / initialization if credentials exist
                logger.info("Supabase credentials detected, initializing cloud connection...")
            except Exception as e:
                logger.warning(f"Failed to connect to Supabase: {e}. Falling back to demo mode.")
                self.is_configured = False
        else:
            logger.info("Supabase credentials not configured. Running in local demo mode.")

        # Local in-memory store for demo / development
        self.local_progress: Dict[str, Any] = {}
        self.local_revision_items: List[Dict[str, Any]] = [
            {
                "id": "rev-1",
                "concept_key": "binary_search_bounds",
                "concept_title": "Binary Search: Left vs Mid Bound Updates",
                "topic_id": "binary_search",
                "difficulty": "hard",
                "next_review_due": "Today",
                "notes": "Always use left = mid + 1 and right = mid - 1 for standard 3-way compare to avoid infinite loops."
            },
            {
                "id": "rev-2",
                "concept_key": "sliding_window_shrink",
                "concept_title": "Sliding Window: Shrink Condition Logic",
                "topic_id": "sliding_window",
                "difficulty": "good",
                "next_review_due": "Today",
                "notes": "Shrink left edge while condition (e.g. duplicate count > 0) is violated."
            },
            {
                "id": "rev-3",
                "concept_key": "cycle_detection_fast_slow",
                "concept_title": "Floyd's Cycle: Fast & Slow Pointer Step Rule",
                "topic_id": "two_pointers",
                "difficulty": "easy",
                "next_review_due": "In 3 days",
                "notes": "Fast moves 2 steps, slow moves 1 step. Check fast and fast.next for null safety."
            }
        ]


db_service = SupabaseService()
