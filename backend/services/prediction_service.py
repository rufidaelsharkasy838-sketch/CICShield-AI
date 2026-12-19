from __future__ import annotations

import logging
from collections import Counter, deque
from typing import Deque, Dict, List, Optional

from inference import InferenceEngine
from model_loader import ArtifactRegistry
from schemas import LocalExplanation, PredictionRequest, PredictionResponse, ThreatRecord

logger = logging.getLogger("cicshield.services.prediction")


class PredictionService:
    """Coordinates live traffic inference and tracks real runtime detections & telemetry."""

    def __init__(
        self,
        registry: ArtifactRegistry,
        engine: InferenceEngine | None = None,
        max_history: int = 100,
    ) -> None:
        self.registry = registry
        self.engine = engine or InferenceEngine()
        self._runtime_threats: Deque[ThreatRecord] = deque(maxlen=max_history)
        self._total_predictions: int = 0
        self._attack_predictions: int = 0
        self._benign_predictions: int = 0
        self._attack_category_counts: Counter[str] = Counter()
        self._latest_local_explanation: Optional[LocalExplanation] = None

    def predict(self, request: PredictionRequest) -> PredictionResponse:
        response, local_explanation = self.engine.predict(request, self.registry)

        self._total_predictions += 1
        if response.verdict == "Attack":
            self._attack_predictions += 1
            self._attack_category_counts[response.predictedClass] += 1
            record = ThreatRecord(
                id=response.predictionId,
                timestamp=response.timestamp,
                attackCategory=response.predictedClass,
                predictedLabel=response.predictedClass,
                severity=response.severity or "Medium",
                confidence=response.confidence,
                modelName=response.modelName,
                sourceDescriptor=request.metadata.source if request.metadata else "Live API",
                explanation=response.explanationSummary,
                featureSnapshot=request.features,
                topContributions=response.topContributions,
            )
            self._runtime_threats.appendleft(record)
        else:
            self._benign_predictions += 1

        if local_explanation is not None:
            self._latest_local_explanation = local_explanation

        logger.info(
            "Prediction %s | model=%s | verdict=%s | class=%s | confidence=%.4f | latency=%.2fms",
            response.predictionId,
            response.modelName,
            response.verdict,
            response.predictedClass,
            response.confidence,
            response.inferenceTimeMs or 0.0,
        )
        return response

    def get_runtime_threats(self) -> List[ThreatRecord]:
        return list(self._runtime_threats)

    def get_latest_local_explanation(self) -> Optional[LocalExplanation]:
        return self._latest_local_explanation

    def get_runtime_stats(self) -> Dict[str, object]:
        return {
            "total": self._total_predictions,
            "attacks": self._attack_predictions,
            "benign": self._benign_predictions,
            "attackCategories": dict(self._attack_category_counts),
        }
