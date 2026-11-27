"""
Phase 4 — Local Learning Store
In-memory persistence layer with clean interface.
Designed to be replaced by Supabase in Phase 5 without touching UI components.
"""
from __future__ import annotations

import json
import os
from datetime import datetime
from typing import Any, Dict, List

from learning.state import Weakness, RevisionPlanItem


_STORE_DIR = os.path.join(os.path.dirname(__file__), "..", ".learning_data")


def _ensure_dir() -> None:
    os.makedirs(_STORE_DIR, exist_ok=True)


def _path(filename: str) -> str:
    return os.path.join(_STORE_DIR, filename)


def _load_json(filename: str, default: Any) -> Any:
    try:
        with open(_path(filename), "r", encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def _save_json(filename: str, data: Any) -> None:
    _ensure_dir()
    with open(_path(filename), "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, default=str)


class LearningStore:
    """
    Repository layer for all learning persistence.
    Replace _load_json/_save_json with Supabase calls in Phase 5.
    """

    # ------------------------------------------------------------------
    # Learning Events
    # ------------------------------------------------------------------

    def append_event(self, event_dict: Dict[str, Any]) -> None:
        events = _load_json("events.json", [])
        event_dict.setdefault("timestamp", datetime.utcnow().isoformat())
        events.append(event_dict)
        # Keep last 500 events
        _save_json("events.json", events[-500:])

    def get_events(self) -> List[Dict[str, Any]]:
        return _load_json("events.json", [])

    # ------------------------------------------------------------------
    # Mastery
    # ------------------------------------------------------------------

    def get_mastery(self) -> Dict[str, float]:
        return _load_json("mastery.json", {})

    def save_mastery(self, updates: Dict[str, float]) -> None:
        current = self.get_mastery()
        current.update(updates)
        _save_json("mastery.json", current)

    # ------------------------------------------------------------------
    # Weaknesses
    # ------------------------------------------------------------------

    def save_weaknesses(self, weaknesses: List[Weakness]) -> None:
        _save_json("weaknesses.json", [w.dict() for w in weaknesses])

    def get_weaknesses(self) -> List[Dict[str, Any]]:
        return _load_json("weaknesses.json", [])

    # ------------------------------------------------------------------
    # Recommendations
    # ------------------------------------------------------------------

    def save_recommendations(self, recs: List[Dict[str, Any]]) -> None:
        _save_json("recommendations.json", recs)

    def get_recommendations(self) -> List[Dict[str, Any]]:
        return _load_json("recommendations.json", [])

    # ------------------------------------------------------------------
    # Revision Plan
    # ------------------------------------------------------------------

    def save_revision_plan(self, plan: List[RevisionPlanItem]) -> None:
        _save_json("revision_plan.json", [item.dict() for item in plan])

    def get_revision_plan(self) -> List[Dict[str, Any]]:
        return _load_json("revision_plan.json", [])

    def get_revision_history(self) -> List[Dict[str, Any]]:
        return _load_json("revision_history.json", [])

    def record_revision_completion(self, topic: str, action: str) -> None:
        history = _load_json("revision_history.json", [])
        history.append({"topic": topic, "action": action, "timestamp": datetime.utcnow().isoformat()})
        _save_json("revision_history.json", history[-200:])

    # ------------------------------------------------------------------
    # Activity History
    # ------------------------------------------------------------------

    def append_activity(self, activity: Dict[str, Any]) -> None:
        activities = _load_json("activity_history.json", [])
        activity.setdefault("timestamp", datetime.utcnow().isoformat())
        activities.append(activity)
        _save_json("activity_history.json", activities[-200:])

    def get_activity_history(self) -> List[Dict[str, Any]]:
        return _load_json("activity_history.json", [])

    # ------------------------------------------------------------------
    # Reset (testing)
    # ------------------------------------------------------------------

    def reset(self) -> None:
        """Clear all in-memory / file state. Used in tests."""
        for fname in ["events.json", "mastery.json", "weaknesses.json",
                      "recommendations.json", "revision_plan.json",
                      "revision_history.json", "activity_history.json"]:
            try:
                os.remove(_path(fname))
            except FileNotFoundError:
                pass


# Singleton
learning_store = LearningStore()
