from __future__ import annotations

import logging
from collections import deque
from typing import Deque, List

from inference import InferenceEngine
from model_loader import ArtifactRegistry
from schemas import PredictionRequest, PredictionResponse, ThreatRecord

logger = logging.getLogger("cicshield.services.prediction")


class PredictionService:
    """Coordinates live traffic inference and records real detected threats."""

    def __init__(
        self,
        registry: ArtifactRegistry,
        engine: InferenceEngine | None = None,
        max_history: int = 100,
    ) -> None:
        self.registry = registry
        self.engine = engine or InferenceEngine()
        self._runtime_threats: Deque[ThreatRecord] = deque(maxlen=max_history)

    def predict(self, request: PredictionRequest) -> PredictionResponse:
        response = self.engine.predict(request, self.registry)

        if response.verdict == "Attack":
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

        logger.info(
            "Prediction %s | model=%s | verdict=%s | class=%s | confidence=%.4f",
            response.predictionId,
            response.modelName,
            response.verdict,
            response.predictedClass,
            response.confidence,
        )
        return response

    def get_runtime_threats(self) -> List[ThreatRecord]:
        return list(self._runtime_threats)
