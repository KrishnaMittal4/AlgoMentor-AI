from typing import List, Dict, Any
from schemas.progress import UserProgressResponse, TopicProgressItem, ProgressUpdateRequest, RevisionItem
from database.supabase_client import db_service

# Predefined mastery state & topics with deterministic scoring
DEFAULT_TOPICS: List[TopicProgressItem] = [
    TopicProgressItem(topic_id="arrays", topic_name="Arrays & Hashing", mastery_score=92, problems_solved=24, total_problems=26, status="mastered"),
    TopicProgressItem(topic_id="binary_search", topic_name="Binary Search", mastery_score=84, problems_solved=18, total_problems=22, status="mastered"),
    TopicProgressItem(topic_id="two_pointers", topic_name="Two Pointers", mastery_score=80, problems_solved=15, total_problems=18, status="mastered"),
    TopicProgressItem(topic_id="sliding_window", topic_name="Sliding Window", mastery_score=78, problems_solved=14, total_problems=18, status="practicing"),
    TopicProgressItem(topic_id="linked_lists", topic_name="Linked Lists", mastery_score=76, problems_solved=16, total_problems=20, status="practicing"),
    TopicProgressItem(topic_id="stack_queue", topic_name="Stacks & Queues", mastery_score=72, problems_solved=12, total_problems=16, status="practicing"),
    TopicProgressItem(topic_id="trees", topic_name="Trees & BST", mastery_score=61, problems_solved=14, total_problems=24, status="practicing"),
    TopicProgressItem(topic_id="graphs", topic_name="Graphs (BFS/DFS/Dijkstra)", mastery_score=48, problems_solved=9, total_problems=22, status="learning"),
    TopicProgressItem(topic_id="recursion", topic_name="Recursion & Backtracking", mastery_score=55, problems_solved=8, total_problems=15, status="learning"),
    TopicProgressItem(topic_id="dynamic_programming", topic_name="Dynamic Programming", mastery_score=32, problems_solved=5, total_problems=25, status="learning"),
]


class ProgressService:
    def __init__(self):
        self.user_xp = 1420
        self.streak_days = 5
        self.daily_goal_target = 5
        self.daily_goal_current = 3
        self.topics = list(DEFAULT_TOPICS)

    def get_user_progress(self) -> UserProgressResponse:
        from learning.store import learning_store

        topic_profiles = learning_store.get_topic_profiles()
        raw_mastery = learning_store.get_mastery()
        attempts = learning_store.get_attempts()

        active_topics = []
        for t in self.topics:
            t_data = TopicProgressItem(**t.dict())
            t_key = t.topic_id
            if t_key in topic_profiles:
                p = topic_profiles[t_key]
                t_data.mastery_score = int(round(p.get("mastery_score", t.mastery_score)))
                t_data.problems_solved = max(t.problems_solved, p.get("independent_solves", 0) + p.get("hinted_solves", 0))
            elif f"algo:{t_key}" in raw_mastery:
                t_data.mastery_score = int(round(raw_mastery[f"algo:{t_key}"]))

            if t_data.mastery_score >= 80:
                t_data.status = "mastered"
            elif t_data.mastery_score >= 60:
                t_data.status = "practicing"
            else:
                t_data.status = "learning"
            active_topics.append(t_data)

        # Sort topics to find weak areas
        sorted_by_mastery = sorted(active_topics, key=lambda t: t.mastery_score)
        weak_topics = [t.topic_name for t in sorted_by_mastery[:3]]
        recommended = sorted_by_mastery[0].topic_name

        xp_bonus = len(attempts) * 25
        return UserProgressResponse(
            user_id="demo-learner-01",
            xp=self.user_xp + xp_bonus,
            streak_days=self.streak_days,
            topics=active_topics,
            weak_topics=weak_topics,
            recommended_topic=recommended,
            daily_goal_target=self.daily_goal_target,
            daily_goal_current=min(self.daily_goal_target, self.daily_goal_current + len(attempts)),
        )

    def _bkt_update(self, current_score: int, correct: bool) -> int:
        """
        Bayesian Knowledge Tracing (BKT) posterior mastery update:
        - P(T) = 0.15 learning transition rate
        - P(G) = 0.20 guess probability
        - P(S) = 0.10 slip probability
        """
        p_l = max(0.05, min(0.99, current_score / 100.0))
        p_t, p_g, p_s = 0.15, 0.20, 0.10
        if correct:
            num = p_l * (1.0 - p_s)
            den = num + (1.0 - p_l) * p_g
            p_post = num / den if den > 0 else p_l
            p_new = p_post + (1.0 - p_post) * p_t
        else:
            num = p_l * p_s
            den = num + (1.0 - p_l) * (1.0 - p_g)
            p_post = num / den if den > 0 else p_l
            p_new = p_post + (1.0 - p_post) * (p_t * 0.4)
        return max(0, min(100, round(p_new * 100)))

    def update_progress(self, req: ProgressUpdateRequest) -> Dict[str, Any]:
        self.user_xp += req.xp_earned
        if self.daily_goal_current < self.daily_goal_target:
            self.daily_goal_current += 1

        updated_mastery = None
        for topic in self.topics:
            if topic.topic_id == req.topic_id:
                if req.prediction_correct is True:
                    topic.mastery_score = self._bkt_update(topic.mastery_score, True)
                elif req.prediction_correct is False:
                    topic.mastery_score = self._bkt_update(topic.mastery_score, False)
                updated_mastery = topic.mastery_score

                if req.step_completed:
                    topic.problems_solved += 1

                if topic.mastery_score >= 80:
                    topic.status = "mastered"
                elif topic.mastery_score >= 60:
                    topic.status = "practicing"
                else:
                    topic.status = "learning"
                break

        return {
            "status": "updated",
            "xp_earned": req.xp_earned,
            "total_xp": self.user_xp,
            "daily_goal_current": self.daily_goal_current,
            "bkt_mastery_score": updated_mastery,
        }

    def get_revision_items(self) -> List[RevisionItem]:
        return [RevisionItem(**item) for item in db_service.local_revision_items]

    def record_revision_result(self, concept_key: str, rating: str) -> Dict[str, Any]:
        for item in db_service.local_revision_items:
            if item["concept_key"] == concept_key:
                item["difficulty"] = rating
                if rating == "easy":
                    item["next_review_due"] = "In 7 days"
                elif rating == "good":
                    item["next_review_due"] = "In 3 days"
                else:
                    item["next_review_due"] = "Tomorrow"
                return {"status": "success", "updated_item": item}
        return {"status": "item_not_found"}


progress_service = ProgressService()
