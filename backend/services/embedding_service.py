"""
Reusable Embedding & Semantic Similarity Service.
Uses `sentence-transformers/all-MiniLM-L6-v2` with in-memory caching.
Falls back gracefully to TF-IDF cosine similarity if the transformer model
cannot be loaded (e.g., offline environment without cached weights).
"""
from __future__ import annotations

import logging
import os
from typing import Any, Callable, Dict, List, Optional, Tuple

import httpx
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

logger = logging.getLogger("algomentor.embeddings")

DEFAULT_MODEL_NAME = os.getenv("EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2")
LIGHTWEIGHT_MODE = os.getenv("LIGHTWEIGHT_NLP_MODE", "false").strip().lower() in ("1", "true", "yes")


class EmbeddingService:
    """Singleton embedding service with caching, Gemini HTTP option, and TF-IDF fallback."""

    def __init__(self, model_name: str = DEFAULT_MODEL_NAME) -> None:
        self.model_name = model_name
        self._model: Any = None
        self._load_attempted = False
        self._cache: Dict[str, np.ndarray] = {}
        self.backend_used: str = "uninitialized"

    def _gemini_embed(self, text: str) -> Optional[np.ndarray]:
        api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
        if not api_key:
            return None
        url = f"https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key={api_key}"
        try:
            res = httpx.post(
                url,
                json={"model": "models/text-embedding-004", "content": {"parts": [{"text": text}]}},
                timeout=4.0,
            )
            if res.status_code == 200:
                values = res.json().get("embedding", {}).get("values")
                if values:
                    arr = np.asarray(values, dtype=np.float32)
                    norm = np.linalg.norm(arr)
                    return arr / norm if norm > 0 else arr
        except Exception as exc:
            logger.debug("Gemini embedding fallback: %s", exc)
        return None

    def _ensure_model(self) -> Any:
        if self._load_attempted:
            return self._model
        self._load_attempted = True
        if LIGHTWEIGHT_MODE:
            self._model = None
            self.backend_used = "lightweight-gemini-or-tfidf"
            logger.info("LIGHTWEIGHT_NLP_MODE enabled; skipping local PyTorch/SentenceTransformer load.")
            return None
        try:
            from sentence_transformers import SentenceTransformer
            # Try loading cached weights first without network hanging
            try:
                self._model = SentenceTransformer(self.model_name, local_files_only=True)
            except Exception:
                # If not cached locally and in offline mode, fall straight back to TF-IDF
                if LIGHTWEIGHT_MODE or not os.getenv("GEMINI_API_KEY"):
                    self._model = None
                    self.backend_used = "tfidf-fallback"
                    return None
                self._model = SentenceTransformer(self.model_name, local_files_only=False)
            self.backend_used = f"sentence-transformers:{self.model_name}"
            logger.info("Loaded SentenceTransformer model: %s", self.model_name)
        except Exception as exc:
            logger.warning("SentenceTransformer unavailable (%s); using TF-IDF fallback.", exc)
            self._model = None
            self.backend_used = "tfidf-fallback"
        return self._model

    def embed_text(self, text: str) -> Optional[np.ndarray]:
        """Return normalized embedding vector for `text` (or None if TF-IDF fallback)."""
        key = text.strip()
        if not key:
            return None
        if key in self._cache:
            return self._cache[key]

        model = self._ensure_model()
        if model is None:
            if LIGHTWEIGHT_MODE:
                g_vec = self._gemini_embed(key)
                if g_vec is not None:
                    self.backend_used = "gemini:text-embedding-004"
                    if len(self._cache) < 2048:
                        self._cache[key] = g_vec
                    return g_vec
            return None

        vec = model.encode([key], normalize_embeddings=True, show_progress_bar=False)[0]
        arr = np.asarray(vec, dtype=np.float32)
        if len(self._cache) < 2048:
            self._cache[key] = arr
        return arr

    def embed_batch(self, texts: List[str]) -> Optional[np.ndarray]:
        """Embed a batch of texts, reusing cache where possible."""
        model = self._ensure_model()
        if model is None:
            return None

        missing_idx: List[int] = []
        missing_texts: List[str] = []
        for i, t in enumerate(texts):
            k = t.strip()
            if k not in self._cache:
                missing_idx.append(i)
                missing_texts.append(k)

        if missing_texts:
            vecs = model.encode(missing_texts, normalize_embeddings=True, show_progress_bar=False)
            for idx, v in zip(missing_idx, vecs):
                arr = np.asarray(v, dtype=np.float32)
                if len(self._cache) < 2048:
                    self._cache[texts[idx].strip()] = arr

        return np.vstack([self._cache[t.strip()] for t in texts])

    @staticmethod
    def cosine_similarity(a: np.ndarray, b: np.ndarray) -> float:
        denom = float(np.linalg.norm(a) * np.linalg.norm(b))
        if denom == 0.0:
            return 0.0
        return float(np.dot(a, b) / denom)

    def semantic_search(
        self,
        query: str,
        items: List[Dict[str, Any]],
        text_fn: Callable[[Dict[str, Any]], str],
        top_k: int = 4,
    ) -> List[Tuple[Dict[str, Any], float]]:
        """
        Rank `items` by semantic similarity to `query`.
        Uses SentenceTransformer embeddings when available, else TF-IDF cosine.
        """
        if not items or not query.strip():
            return []

        corpus = [text_fn(item) for item in items]
        q_vec = self.embed_text(query)
        doc_vecs = self.embed_batch(corpus)

        if q_vec is not None and doc_vecs is not None:
            scores = np.dot(doc_vecs, q_vec)
            ranked_idx = np.argsort(scores)[::-1][:top_k]
            return [(items[int(i)], round(float(scores[int(i)]), 4)) for i in ranked_idx]

        # TF-IDF cosine fallback
        vectorizer = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")
        matrix = vectorizer.fit_transform([query] + corpus)
        q_tfidf = matrix[0].toarray()[0]
        d_tfidf = matrix[1:].toarray()
        norms = np.linalg.norm(d_tfidf, axis=1) * (np.linalg.norm(q_tfidf) or 1e-9)
        scores = np.where(norms > 0, np.dot(d_tfidf, q_tfidf) / norms, 0.0)
        ranked_idx = np.argsort(scores)[::-1][:top_k]
        return [(items[int(i)], round(float(scores[int(i)]), 4)) for i in ranked_idx]


embedding_service = EmbeddingService()
