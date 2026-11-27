from typing import Dict, List, Tuple
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression


PATTERN_METADATA: Dict[str, Dict[str, str]] = {
    "Sliding Window": {
        "time": "O(n)",
        "space": "O(k)",
        "reason": "Contiguous subarray or substring constraint allows expanding/shrinking a window in linear time."
    },
    "Two Pointers": {
        "time": "O(n)",
        "space": "O(1)",
        "reason": "Sorted sequence or pair/triplet search allows converging left and right pointers without nested loops."
    },
    "Binary Search": {
        "time": "O(log n)",
        "space": "O(1)",
        "reason": "Monotonic or sorted search space can be halved on every step."
    },
    "Dynamic Programming": {
        "time": "O(n * k)",
        "space": "O(n)",
        "reason": "Overlapping subproblems and optimal substructure allow memoization or bottom-up tabulation."
    },
    "Trees / BFS & DFS": {
        "time": "O(V + E)",
        "space": "O(V)",
        "reason": "Hierarchical tree or level-order/depth traversal naturally maps to BFS queue or DFS recursion."
    },
    "Graphs / Shortest Path": {
        "time": "O((V + E) log V)",
        "space": "O(V + E)",
        "reason": "Connected components, cycles, or weighted shortest paths require graph traversal or Dijkstra."
    },
    "Stacks & Monotonic Stack": {
        "time": "O(n)",
        "space": "O(n)",
        "reason": "LIFO matching or finding next greater/smaller element uses a monotonic stack."
    },
    "Hash Map / Frequency Counting": {
        "time": "O(n)",
        "space": "O(n)",
        "reason": "O(1) average lookup for complements, duplicates, anagrams, or element frequencies."
    },
}

# Curated training corpus covering paraphrased DSA problem descriptions
TRAINING_DATA: List[Tuple[str, str]] = [
    # Sliding Window
    ("longest contiguous substring without repeating characters", "Sliding Window"),
    ("maximum sum subarray of size k consecutive elements", "Sliding Window"),
    ("minimum size subarray sum greater than or equal to target", "Sliding Window"),
    ("longest subarray with at most k distinct integers", "Sliding Window"),
    ("find all anagrams in a string fixed window", "Sliding Window"),
    ("fruit into baskets contiguous window at most two types", "Sliding Window"),
    ("max consecutive ones with at most k flips", "Sliding Window"),
    ("sliding window maximum over array of size k", "Sliding Window"),

    # Two Pointers
    ("two sum in a sorted array return indices", "Two Pointers"),
    ("find triplets that sum to zero sorted array", "Two Pointers"),
    ("container with most water left and right boundaries", "Two Pointers"),
    ("remove duplicates from sorted array in place", "Two Pointers"),
    ("valid palindrome ignoring non alphanumeric characters", "Two Pointers"),
    ("move zeroes to end maintaining relative order", "Two Pointers"),
    ("squares of a sorted array converging pointers", "Two Pointers"),
    ("trapping rain water two pointers left right max", "Two Pointers"),

    # Binary Search
    ("search target in a sorted array in logarithmic time", "Binary Search"),
    ("search in rotated sorted array find pivot", "Binary Search"),
    ("find first and last position of element in sorted array", "Binary Search"),
    ("koko eating bananas minimum eating speed monotonic", "Binary Search"),
    ("capacity to ship packages within d days minimize maximum", "Binary Search"),
    ("find peak element logarithmic complexity", "Binary Search"),
    ("median of two sorted arrays", "Binary Search"),
    ("allocate minimum number of pages binary search on answer", "Binary Search"),

    # Dynamic Programming
    ("climbing stairs number of distinct ways to reach top", "Dynamic Programming"),
    ("coin change fewest number of coins to make amount", "Dynamic Programming"),
    ("longest increasing subsequence length", "Dynamic Programming"),
    ("house robber maximum money without robbing adjacent houses", "Dynamic Programming"),
    ("0 1 knapsack maximum value within weight capacity", "Dynamic Programming"),
    ("edit distance minimum operations convert word1 to word2", "Dynamic Programming"),
    ("longest common subsequence between two strings", "Dynamic Programming"),
    ("unique paths grid from top left to bottom right", "Dynamic Programming"),

    # Trees / BFS & DFS
    ("binary tree level order traversal", "Trees / BFS & DFS"),
    ("maximum depth of binary tree", "Trees / BFS & DFS"),
    ("validate binary search tree bst", "Trees / BFS & DFS"),
    ("lowest common ancestor of two nodes in tree", "Trees / BFS & DFS"),
    ("invert binary tree mirror", "Trees / BFS & DFS"),
    ("diameter of binary tree longest path", "Trees / BFS & DFS"),
    ("serialize and deserialize binary tree", "Trees / BFS & DFS"),

    # Graphs / Shortest Path
    ("number of islands grid connected components", "Graphs / Shortest Path"),
    ("course schedule detect cycle topological sort", "Graphs / Shortest Path"),
    ("shortest path weighted graph dijkstra network delay time", "Graphs / Shortest Path"),
    ("rotting oranges multi source bfs grid", "Graphs / Shortest Path"),
    ("clone graph undirected connected nodes edges", "Graphs / Shortest Path"),
    ("word ladder shortest transformation sequence", "Graphs / Shortest Path"),
    ("cheapest flights within k stops", "Graphs / Shortest Path"),

    # Stacks & Monotonic Stack
    ("valid parentheses matching brackets open close", "Stacks & Monotonic Stack"),
    ("daily temperatures how many days until warmer temperature", "Stacks & Monotonic Stack"),
    ("next greater element in array", "Stacks & Monotonic Stack"),
    ("largest rectangle in histogram", "Stacks & Monotonic Stack"),
    ("evaluate reverse polish notation expression", "Stacks & Monotonic Stack"),
    ("min stack support push pop top getMin in constant time", "Stacks & Monotonic Stack"),

    # Hash Map / Frequency Counting
    ("two sum unsorted array find pair adding to target", "Hash Map / Frequency Counting"),
    ("group anagrams together by character count", "Hash Map / Frequency Counting"),
    ("top k frequent elements in array", "Hash Map / Frequency Counting"),
    ("contains duplicate check if any value appears twice", "Hash Map / Frequency Counting"),
    ("subarray sum equals k prefix sum frequency map", "Hash Map / Frequency Counting"),
    ("longest consecutive sequence unsorted array O(n)", "Hash Map / Frequency Counting"),
]


class PatternMLClassifier:
    def __init__(self):
        texts = [t for t, _ in TRAINING_DATA]
        labels = [y for _, y in TRAINING_DATA]
        self.texts = texts
        self.labels = labels
        self.vectorizer = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, stop_words="english")
        X = self.vectorizer.fit_transform(texts)
        self.clf = LogisticRegression(max_iter=500, C=4.0)
        self.clf.fit(X, labels)
        self._emb_clf = None
        self._emb_ready = False

    def _ensure_embedding_clf(self):
        if self._emb_ready:
            return self._emb_clf
        self._emb_ready = True
        try:
            from services.embedding_service import embedding_service
            X_emb = embedding_service.embed_batch(self.texts)
            if X_emb is not None:
                clf = LogisticRegression(max_iter=500, C=6.0)
                clf.fit(X_emb, self.labels)
                self._emb_clf = clf
        except Exception:
            self._emb_clf = None
        return self._emb_clf

    def predict(self, text: str, selected_signals: List[str] = None) -> Dict:
        combined = text
        if selected_signals:
            combined = combined + " " + " ".join(selected_signals)

        emb_clf = self._ensure_embedding_clf()
        used_transformer = False
        if emb_clf is not None:
            from services.embedding_service import embedding_service
            q_vec = embedding_service.embed_text(combined)
            if q_vec is not None:
                probs = emb_clf.predict_proba(q_vec.reshape(1, -1))[0]
                classes = emb_clf.classes_
                used_transformer = True

        if not used_transformer:
            X_test = self.vectorizer.transform([combined])
            probs = self.clf.predict_proba(X_test)[0]
            classes = self.clf.classes_
        else:
            X_test = self.vectorizer.transform([combined])
        best_idx = int(probs.argmax())
        pattern = str(classes[best_idx])
        confidence = round(float(probs[best_idx]), 2)
        ranked = sorted(
            [{"pattern": str(classes[i]), "confidence": round(float(probs[i]), 3)} for i in range(len(classes))],
            key=lambda item: item["confidence"], reverse=True
        )[:3]

        # Boost confidence slightly when explicit user signals were provided
        if selected_signals:
            confidence = min(0.97, round(confidence + 0.12, 2))

        # Extract top contributing n-grams present in input
        feature_names = self.vectorizer.get_feature_names_out()
        vec_arr = X_test.toarray()[0]
        top_indices = [i for i in vec_arr.argsort()[::-1] if vec_arr[i] > 0][:4]
        matched_tokens = [str(feature_names[i]) for i in top_indices]

        meta = PATTERN_METADATA.get(pattern, {
            "time": "O(n)",
            "space": "O(n)",
            "reason": "Structural cues in the problem statement align with this algorithmic paradigm."
        })

        return {
            "recommended_pattern": pattern,
            "confidence": confidence,
            "reasoning_steps": [
                f"TF-IDF + LogisticRegression classifier matched n-grams: {', '.join(matched_tokens) or 'semantic context'}.",
                meta["reason"],
                f"Target complexity: {meta['time']} time, {meta['space']} space."
            ],
            "signals_matched": (selected_signals or []) + [f"Token: {t}" for t in matched_tokens[:2]],
            "time_complexity_target": meta["time"],
            "space_complexity_target": meta["space"],
            "top_predictions": ranked,
        }


pattern_ml_classifier = PatternMLClassifier()
