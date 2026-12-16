from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional

from config import Settings, settings

try:
    import joblib
except ImportError:  # pragma: no cover - allows syntax/unit checks before pip install
    joblib = None

logger = logging.getLogger("cicshield.model_loader")


@dataclass
class LoadedModelSlot:
    model_id: str
    model_name: str
    task_type: Literal["binary", "multiclass"]
    estimator: Any
    label_encoder: Any = None
    class_names: Optional[List[str]] = None
    model_version: Optional[str] = None
    is_primary: bool = False


@dataclass
class ArtifactState:
    feature_schema_raw: Optional[Dict[str, Any]] = None
    feature_list: List[Dict[str, Any]] = field(default_factory=list)
    preprocessor: Any = None
    shap_explainer: Any = None
    models: Dict[str, LoadedModelSlot] = field(default_factory=dict)
    overview_summary: Optional[Dict[str, Any]] = None
    model_performance: Optional[Dict[str, Any]] = None
    dataset_analytics: Optional[Dict[str, Any]] = None
    xai_global: Optional[Dict[str, Any]] = None
    threats: List[Dict[str, Any]] = field(default_factory=list)


class ArtifactRegistry:
    """Loads and holds real Kaggle-exported model artifacts and metadata."""

    def __init__(self, app_settings: Settings = settings) -> None:
        self.settings = app_settings
        self.state = ArtifactState()

    def load_all(self) -> ArtifactState:
        artifacts_dir = self.settings.artifacts_dir
        state = ArtifactState()

        if not artifacts_dir.exists():
            logger.warning(
                "Artifacts directory %s does not exist yet. Waiting for Kaggle artifacts.",
                artifacts_dir,
            )
            self.state = state
            return state

        logger.info("Scanning artifacts directory: %s", artifacts_dir)

        # 1. Load metadata-driven feature schema
        state.feature_schema_raw, state.feature_list = self._load_feature_metadata(
            artifacts_dir / self.settings.feature_metadata_file
        )

        # 2. Load optional shared preprocessor / scaler
        state.preprocessor = self._load_joblib_optional(
            artifacts_dir / self.settings.preprocessor_file,
            label="shared preprocessor",
        )

        # 3. Load optional SHAP explainer
        state.shap_explainer = self._load_joblib_optional(
            artifacts_dir / self.settings.shap_explainer_file,
            label="SHAP explainer",
        )

        # 4. Load binary & multiclass models (either via model_manifest.json or standard filenames)
        manifest_path = artifacts_dir / self.settings.model_manifest_file
        if manifest_path.exists():
            self._load_models_from_manifest(manifest_path, artifacts_dir, state)
        else:
            self._load_standard_models(artifacts_dir, state)

        # 5. Load optional precomputed analytics & evaluation JSON reports
        state.overview_summary = self._load_json_dict(
            artifacts_dir / self.settings.overview_summary_file, "overview summary"
        )
        state.model_performance = self._load_json_dict(
            artifacts_dir / self.settings.model_performance_file, "model performance"
        )
        state.dataset_analytics = self._load_json_dict(
            artifacts_dir / self.settings.dataset_analytics_file, "dataset analytics"
        )
        state.xai_global = self._load_json_dict(
            artifacts_dir / self.settings.xai_global_file, "XAI global"
        )
        threats_payload = self._load_json_any(
            artifacts_dir / self.settings.threats_file, "threats"
        )
        if isinstance(threats_payload, list):
            state.threats = [item for item in threats_payload if isinstance(item, dict)]

        self.state = state
        logger.info(
            "Artifact load complete | models=%d | features=%d | preprocessor=%s | shap=%s",
            len(state.models),
            len(state.feature_list),
            state.preprocessor is not None,
            state.shap_explainer is not None,
        )
        return state

    def has_any_model(self) -> bool:
        return len(self.state.models) > 0

    def has_feature_schema(self) -> bool:
        return len(self.state.feature_list) > 0

    def get_binary_model(self) -> Optional[LoadedModelSlot]:
        for slot in self.state.models.values():
            if slot.task_type == "binary":
                return slot
        return None

    def get_multiclass_model(self) -> Optional[LoadedModelSlot]:
        for slot in self.state.models.values():
            if slot.task_type == "multiclass":
                return slot
        return None

    def get_model(self, model_id: Optional[str] = None) -> Optional[LoadedModelSlot]:
        if not self.state.models:
            return None
        if model_id:
            if model_id in self.state.models:
                return self.state.models[model_id]
            lowered = model_id.strip().lower()
            for slot in self.state.models.values():
                if slot.model_id.lower() == lowered or slot.model_name.lower() == lowered:
                    return slot
                if lowered in ("binary", "multiclass") and slot.task_type == lowered:
                    return slot
            return None

        for slot in self.state.models.values():
            if slot.is_primary:
                return slot
        return self.get_multiclass_model() or self.get_binary_model() or next(
            iter(self.state.models.values())
        )

    def get_active_model_name(self) -> Optional[str]:
        slot = self.get_model()
        return slot.model_name if slot else None

    def list_model_names(self) -> List[str]:
        return [slot.model_name for slot in self.state.models.values()]

    def _load_standard_models(self, artifacts_dir: Path, state: ArtifactState) -> None:
        binary_est = self._load_joblib_optional(
            artifacts_dir / self.settings.binary_model_file,
            label="binary classifier",
        )
        if binary_est is not None:
            binary_enc = self._load_joblib_optional(
                artifacts_dir / self.settings.binary_label_encoder_file,
                label="binary label encoder",
            )
            state.models["binary"] = LoadedModelSlot(
                model_id="binary",
                model_name="Binary Intrusion Classifier",
                task_type="binary",
                estimator=binary_est,
                label_encoder=binary_enc,
                is_primary=False,
            )

        multi_est = self._load_joblib_optional(
            artifacts_dir / self.settings.multiclass_model_file,
            label="multiclass classifier",
        )
        if multi_est is not None:
            multi_enc = self._load_joblib_optional(
                artifacts_dir / self.settings.multiclass_label_encoder_file,
                label="multiclass label encoder",
            )
            state.models["multiclass"] = LoadedModelSlot(
                model_id="multiclass",
                model_name="Multiclass Attack Classifier",
                task_type="multiclass",
                estimator=multi_est,
                label_encoder=multi_enc,
                is_primary=True,
            )

        if "binary" in state.models and "multiclass" not in state.models:
            state.models["binary"].is_primary = True

    def _load_models_from_manifest(
        self, manifest_path: Path, artifacts_dir: Path, state: ArtifactState
    ) -> None:
        manifest = self._load_json_dict(manifest_path, "model manifest")
        if not manifest or not isinstance(manifest.get("models"), list):
            logger.warning("Invalid model_manifest.json structure; falling back to standard model names.")
            self._load_standard_models(artifacts_dir, state)
            return

        for entry in manifest["models"]:
            if not isinstance(entry, dict):
                continue
            model_id = str(entry.get("modelId") or entry.get("id") or "").strip()
            rel_path = str(entry.get("path") or entry.get("file") or "").strip()
            if not model_id or not rel_path:
                continue
            estimator = self._load_joblib_optional(artifacts_dir / rel_path, label=f"model {model_id}")
            if estimator is None:
                continue

            enc_rel = entry.get("labelEncoderPath")
            encoder = (
                self._load_joblib_optional(artifacts_dir / str(enc_rel), label=f"encoder {model_id}")
                if enc_rel
                else None
            )
            task_raw = str(entry.get("taskType") or entry.get("task") or "multiclass").lower()
            task_type: Literal["binary", "multiclass"] = (
                "binary" if task_raw == "binary" else "multiclass"
            )
            class_names = entry.get("classNames")
            state.models[model_id] = LoadedModelSlot(
                model_id=model_id,
                model_name=str(entry.get("modelName") or entry.get("name") or model_id),
                task_type=task_type,
                estimator=estimator,
                label_encoder=encoder,
                class_names=[str(c) for c in class_names] if isinstance(class_names, list) else None,
                model_version=str(entry["version"]) if entry.get("version") else None,
                is_primary=bool(entry.get("isPrimary", False)),
            )

    def _load_feature_metadata(
        self, path: Path
    ) -> tuple[Optional[Dict[str, Any]], List[Dict[str, Any]]]:
        raw = self._load_json_any(path, "feature metadata")
        if raw is None:
            return None, []

        raw_features: Any = None
        schema_dict: Dict[str, Any] = {}

        if isinstance(raw, list):
            raw_features = raw
            schema_dict = {
                "schemaVersion": "kaggle-exported",
                "source": "backend_metadata",
                "datasetName": self.settings.dataset_name,
            }
        elif isinstance(raw, dict):
            raw_features = raw.get("features") or raw.get("columns") or raw.get("feature_names")
            schema_dict = dict(raw)
        else:
            logger.error("Unsupported feature_metadata.json root type: %s", type(raw).__name__)
            return None, []

        if not isinstance(raw_features, list):
            logger.error("feature_metadata.json does not contain a valid features list.")
            return None, []

        normalized: List[Dict[str, Any]] = []
        for idx, item in enumerate(raw_features):
            if isinstance(item, str) and item.strip():
                key = item.strip()
                normalized.append(
                    {
                        "key": key,
                        "label": key.replace("_", " ").strip(),
                        "description": f"Kaggle-exported numeric feature '{key}'.",
                        "group": "Flow Features",
                        "inputType": "float",
                        "step": "any",
                        "required": True,
                    }
                )
            elif isinstance(item, dict):
                key = str(item.get("key") or item.get("name") or item.get("column") or "").strip()
                if not key:
                    logger.warning("Skipping feature metadata entry at index %d without key/name.", idx)
                    continue
                dtype_hint = str(item.get("inputType") or item.get("dtype") or "float").lower()
                input_type = "integer" if dtype_hint in ("integer", "int", "int32", "int64") else "float"
                normalized.append(
                    {
                        "key": key,
                        "label": str(item.get("label") or key.replace("_", " ").strip()),
                        "description": str(
                            item.get("description") or f"Model input feature '{key}'."
                        ),
                        "group": str(item.get("group") or "Flow Features"),
                        "inputType": input_type,
                        "unit": item.get("unit"),
                        "min": item.get("min"),
                        "max": item.get("max"),
                        "step": item.get("step", 1 if input_type == "integer" else "any"),
                        "required": bool(item.get("required", True)),
                        "defaultValue": (
                            str(item["defaultValue"]) if item.get("defaultValue") is not None else None
                        ),
                    }
                )

        schema_dict["features"] = normalized
        schema_dict["featureCount"] = len(normalized)
        schema_dict.setdefault("datasetName", self.settings.dataset_name)
        schema_dict["source"] = "backend_metadata" if normalized else "unconfigured_template"
        return schema_dict, normalized

    def _load_joblib_optional(self, path: Path, label: str) -> Any:
        if not path.exists():
            logger.info("Artifact not present yet (%s): %s", label, path.name)
            return None
        if joblib is None:
            logger.warning("joblib is not installed; cannot load %s at %s", label, path)
            return None
        try:
            loaded = joblib.load(path)
            logger.info("Loaded %s from %s", label, path.name)
            return loaded
        except Exception as exc:  # pragma: no cover - defensive runtime handling
            logger.exception("Failed to load %s from %s: %s", label, path, exc)
            return None

    def _load_json_dict(self, path: Path, label: str) -> Optional[Dict[str, Any]]:
        data = self._load_json_any(path, label)
        if data is None:
            return None
        if not isinstance(data, dict):
            logger.warning("Expected JSON object in %s (%s), got %s.", path.name, label, type(data).__name__)
            return None
        return data

    def _load_json_any(self, path: Path, label: str) -> Any:
        if not path.exists():
            logger.info("JSON artifact not present yet (%s): %s", label, path.name)
            return None
        try:
            with path.open("r", encoding="utf-8") as fh:
                return json.load(fh)
        except Exception as exc:
            logger.exception("Failed to parse JSON artifact %s (%s): %s", path.name, label, exc)
            return None
