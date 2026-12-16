from __future__ import annotations

import logging
import math
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from model_loader import ArtifactRegistry, LoadedModelSlot
from schemas import (
    ClassProbability,
    LocalFeatureContribution,
    PredictionRequest,
    PredictionResponse,
    ThreatSeverity,
    TrafficVerdict,
)

try:
    import numpy as np
except ImportError:  # pragma: no cover
    np = None

try:
    import pandas as pd
except ImportError:  # pragma: no cover
    pd = None

logger = logging.getLogger("cicshield.inference")


class ModelNotReadyError(Exception):
    """Raised when live inference is requested before Kaggle artifacts are loaded."""


class FeatureValidationError(Exception):
    """Raised when input features violate the exported Kaggle feature metadata."""

    def __init__(self, message: str, field_errors: Optional[Dict[str, str]] = None) -> None:
        super().__init__(message)
        self.message = message
        self.field_errors = field_errors or {}


def is_benign_label(label: str) -> bool:
    normalized = label.strip().lower()
    return normalized in {"benign", "normal", "0", "false", "non-attack"}


def derive_severity(verdict: TrafficVerdict, confidence: float) -> Optional[ThreatSeverity]:
    if verdict == "Benign":
        return None
    if confidence >= 0.90:
        return "Critical"
    if confidence >= 0.75:
        return "High"
    if confidence >= 0.50:
        return "Medium"
    return "Low"


class InferenceEngine:
    """Executes metadata-validated inference across loaded binary/multiclass classifiers."""

    @staticmethod
    def validate_and_order_features(
        raw_features: Dict[str, float],
        feature_schema: List[Dict[str, Any]],
    ) -> Tuple[List[float], Dict[str, float]]:
        if not feature_schema:
            raise ModelNotReadyError(
                "ML model not connected yet — waiting for trained model artifacts."
            )

        field_errors: Dict[str, str] = {}
        ordered_vector: List[float] = []
        cleaned_map: Dict[str, float] = {}

        for meta in feature_schema:
            key = meta["key"]
            required = bool(meta.get("required", True))
            input_type = meta.get("inputType", "float")
            min_val = meta.get("min")
            max_val = meta.get("max")

            if key not in raw_features or raw_features[key] is None:
                if required:
                    field_errors[key] = f"Missing required feature '{key}'."
                continue

            val = raw_features[key]
            if isinstance(val, bool) or not isinstance(val, (int, float)):
                field_errors[key] = f"Feature '{key}' must be numeric."
                continue

            numeric_val = float(val)
            if not math.isfinite(numeric_val):
                field_errors[key] = f"Feature '{key}' must be a finite number."
                continue

            if input_type == "integer" and not numeric_val.is_integer():
                field_errors[key] = f"Feature '{key}' must be an integer."
                continue

            if min_val is not None and numeric_val < float(min_val):
                field_errors[key] = f"Feature '{key}' must be >= {min_val}."
                continue

            if max_val is not None and numeric_val > float(max_val):
                field_errors[key] = f"Feature '{key}' must be <= {max_val}."
                continue

            ordered_vector.append(numeric_val)
            cleaned_map[key] = numeric_val

        if field_errors:
            raise FeatureValidationError(
                message=f"Input validation failed for {len(field_errors)} feature(s).",
                field_errors=field_errors,
            )

        return ordered_vector, cleaned_map

    def predict(
        self,
        request: PredictionRequest,
        registry: ArtifactRegistry,
    ) -> PredictionResponse:
        if not registry.has_any_model() or not registry.has_feature_schema():
            raise ModelNotReadyError(
                "ML model not connected yet — waiting for trained model artifacts."
            )

        feature_schema = registry.state.feature_list
        ordered_vector, cleaned_map = self.validate_and_order_features(
            request.features,
            feature_schema,
        )

        selected_slot = registry.get_model(request.modelId)
        if selected_slot is None:
            raise FeatureValidationError(
                message=f"Requested model '{request.modelId}' is not loaded.",
                field_errors={"modelId": "Unknown or unloaded model identifier."},
            )

        start_ns = time.perf_counter_ns()

        model_input = self._prepare_model_input(ordered_vector, feature_schema, registry.state.preprocessor)

        # Dual binary + multiclass routing when no explicit modelId is forced
        binary_slot = registry.get_binary_model()
        multiclass_slot = registry.get_multiclass_model()

        if request.modelId is None and binary_slot is not None and multiclass_slot is not None:
            bin_label, bin_conf, bin_probs = self._infer_slot(binary_slot, model_input)
            if is_benign_label(bin_label):
                active_slot = binary_slot
                predicted_label = "Benign"
                confidence = bin_conf
                probabilities = bin_probs
            else:
                active_slot = multiclass_slot
                predicted_label, confidence, probabilities = self._infer_slot(
                    multiclass_slot, model_input
                )
        else:
            active_slot = selected_slot
            predicted_label, confidence, probabilities = self._infer_slot(active_slot, model_input)

        verdict: TrafficVerdict = "Benign" if is_benign_label(predicted_label) else "Attack"
        if verdict == "Benign" and predicted_label.strip() in {"0", "false", "False"}:
            predicted_label = "Benign"
        elif verdict == "Attack" and predicted_label.strip() in {"1", "true", "True"}:
            predicted_label = "Attack"

        elapsed_ms = (time.perf_counter_ns() - start_ns) / 1_000_000.0
        severity = derive_severity(verdict, confidence)

        top_contributions = self._compute_local_shap(
            registry.state.shap_explainer,
            model_input,
            feature_schema,
            cleaned_map,
        )

        return PredictionResponse(
            predictionId=f"pred-{uuid.uuid4().hex[:12]}",
            verdict=verdict,
            predictedClass=predicted_label,
            confidence=confidence,
            severity=severity,
            modelName=active_slot.model_name,
            modelVersion=active_slot.model_version,
            inferenceTimeMs=round(elapsed_ms, 3),
            timestamp=datetime.now(timezone.utc).isoformat(),
            probabilities=probabilities,
            topContributions=top_contributions,
            explanationSummary=(
                f"Classified as {predicted_label} ({verdict}) with {confidence * 100:.2f}% confidence using {active_slot.model_name}."
            ),
        )

    @staticmethod
    def _prepare_model_input(
        ordered_vector: List[float],
        feature_schema: List[Dict[str, Any]],
        preprocessor: Any,
    ) -> Any:
        feature_keys = [meta["key"] for meta in feature_schema]
        if pd is not None:
            row_df = pd.DataFrame([ordered_vector], columns=feature_keys)
            if preprocessor is not None:
                return preprocessor.transform(row_df)
            return row_df

        matrix = np.asarray([ordered_vector], dtype=float) if np is not None else [ordered_vector]
        if preprocessor is not None:
            return preprocessor.transform(matrix)
        return matrix

    @staticmethod
    def _infer_slot(
        slot: LoadedModelSlot,
        model_input: Any,
    ) -> Tuple[str, float, List[ClassProbability]]:
        estimator = slot.estimator
        raw_pred = estimator.predict(model_input)[0]
        predicted_label = InferenceEngine._decode_label(raw_pred, slot)

        probabilities: List[ClassProbability] = []
        confidence = 1.0

        if hasattr(estimator, "predict_proba"):
            proba_row = estimator.predict_proba(model_input)[0]
            raw_classes = getattr(estimator, "classes_", None)

            for idx, prob_val in enumerate(proba_row):
                prob_float = float(prob_val)
                if raw_classes is not None and idx < len(raw_classes):
                    lbl = InferenceEngine._decode_label(raw_classes[idx], slot)
                elif slot.class_names and idx < len(slot.class_names):
                    lbl = slot.class_names[idx]
                else:
                    lbl = f"Class {idx}"

                probabilities.append(
                    ClassProbability(
                        label=lbl,
                        probability=prob_float,
                        isAttack=not is_benign_label(lbl),
                    )
                )

            probabilities.sort(key=lambda item: item.probability, reverse=True)
            matching = next((p for p in probabilities if p.label == predicted_label), None)
            confidence = matching.probability if matching else (
                probabilities[0].probability if probabilities else 1.0
            )
        else:
            probabilities.append(
                ClassProbability(
                    label=predicted_label,
                    probability=1.0,
                    isAttack=not is_benign_label(predicted_label),
                )
            )

        return predicted_label, confidence, probabilities

    @staticmethod
    def _decode_label(raw_label: Any, slot: LoadedModelSlot) -> str:
        if slot.label_encoder is not None:
            try:
                decoded = slot.label_encoder.inverse_transform([raw_label])[0]
                return str(decoded)
            except Exception:
                pass
        if slot.class_names is not None and isinstance(raw_label, (int,)):
            if 0 <= raw_label < len(slot.class_names):
                return str(slot.class_names[raw_label])
        return str(raw_label)

    @staticmethod
    def _compute_local_shap(
        explainer: Any,
        model_input: Any,
        feature_schema: List[Dict[str, Any]],
        cleaned_map: Dict[str, float],
    ) -> Optional[List[LocalFeatureContribution]]:
        if explainer is None:
            return None
        try:
            shap_vals = explainer.shap_values(model_input)
            if isinstance(shap_vals, list):
                row_vals = shap_vals[-1][0]
            elif getattr(shap_vals, "ndim", 0) == 3:
                row_vals = shap_vals[0, :, -1]
            else:
                row_vals = shap_vals[0]

            contributions: List[LocalFeatureContribution] = []
            for idx, meta in enumerate(feature_schema):
                if idx >= len(row_vals):
                    break
                key = meta["key"]
                shap_float = float(row_vals[idx])
                contributions.append(
                    LocalFeatureContribution(
                        featureKey=key,
                        featureLabel=str(meta.get("label") or key),
                        featureValue=cleaned_map.get(key, 0.0),
                        shapValue=shap_float,
                        direction="increases_risk" if shap_float >= 0 else "decreases_risk",
                    )
                )

            contributions.sort(key=lambda item: abs(item.shapValue), reverse=True)
            return contributions[:10]
        except Exception as exc:
            logger.warning("Local SHAP explanation skipped due to explainer mismatch: %s", exc)
            return None
