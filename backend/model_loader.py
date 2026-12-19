from __future__ import annotations

import csv
import json
import logging
import math
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional

from config import Settings, settings

try:
    import joblib
except ImportError:  # pragma: no cover - allows syntax/unit checks before pip install
    joblib = None

logger = logging.getLogger("cicshield.model_loader")


def _sanitize_json_numbers(obj: Any) -> Any:
    """Recursively converts NaN / Inf floats parsed by json.load into None."""
    if isinstance(obj, float):
        return obj if math.isfinite(obj) else None
    if isinstance(obj, dict):
        return {k: _sanitize_json_numbers(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_sanitize_json_numbers(v) for v in obj]
    return obj


def _categorize_cic_feature(feature_key: str) -> str:
    lower = feature_key.lower()
    if "iat" in lower:
        return "IAT Timing"
    if "active" in lower or "idle" in lower:
        return "Active & Idle"
    if "flag" in lower or "header" in lower or "win bytes" in lower:
        return "Flags, Headers & Window"
    if "subflow" in lower:
        return "Subflow Counters"
    if "packet" in lower or "segment" in lower or "length" in lower:
        return "Packet & Segment Stats"
    return "Flow & Rate"


def _normalize_feature_entry(item: Any, idx: int) -> Optional[Dict[str, Any]]:
    if isinstance(item, str) and item.strip():
        key = item.strip()
        return {
            "key": key,
            "label": key.replace("_", " ").strip(),
            "description": f"Kaggle-exported numeric flow feature '{key}'.",
            "group": _categorize_cic_feature(key),
            "inputType": "float",
            "step": "any",
            "required": True,
        }
    if isinstance(item, dict):
        key = str(item.get("key") or item.get("name") or item.get("column") or "").strip()
        if not key:
            logger.warning("Skipping feature metadata entry at index %d without key/name.", idx)
            return None
        dtype_hint = str(item.get("inputType") or item.get("dtype") or "float").lower()
        input_type = "integer" if dtype_hint in ("integer", "int", "int32", "int64") else "float"
        return {
            "key": key,
            "label": str(item.get("label") or key.replace("_", " ").strip()),
            "description": str(item.get("description") or f"Model input feature '{key}'."),
            "group": str(item.get("group") or _categorize_cic_feature(key)),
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
    return None


@dataclass
class LoadedModelSlot:
    model_id: str
    model_name: str
    task_type: Literal["binary", "multiclass"]
    estimator: Any
    label_encoder: Any = None
    label_mapping: Optional[Dict[str, str]] = None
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
    bundle_metadata: Optional[Dict[str, Any]] = None
    model_metadata: Optional[Dict[str, Any]] = None
    evaluation_metrics: Optional[Dict[str, Any]] = None
    run_summary: Optional[Dict[str, Any]] = None
    global_importance_rows: List[Dict[str, Any]] = field(default_factory=list)
    permutation_importance_rows: List[Dict[str, Any]] = field(default_factory=list)
    overview_summary: Optional[Dict[str, Any]] = None
    model_performance: Optional[Dict[str, Any]] = None
    dataset_analytics: Optional[Dict[str, Any]] = None
    xai_global: Optional[Dict[str, Any]] = None
    threats: List[Dict[str, Any]] = field(default_factory=list)


class ArtifactRegistry:
    """Loads and holds real Kaggle-exported model artifacts, metadata, and evaluation reports."""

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

        # 1. Load Kaggle model_metadata.json (if present) and/or legacy feature_metadata.json
        state.model_metadata = self._load_json_dict(
            artifacts_dir / self.settings.model_metadata_file, "model metadata"
        )
        legacy_feature_path = artifacts_dir / self.settings.feature_metadata_file
        if legacy_feature_path.exists():
            state.feature_schema_raw, state.feature_list = self._load_feature_metadata(
                legacy_feature_path
            )
        elif state.model_metadata:
            state.feature_schema_raw, state.feature_list = self._build_schema_from_dict(
                state.model_metadata
            )

        # 2. Load optional shared preprocessor / scaler & external SHAP explainer (for custom/legacy setups)
        state.preprocessor = self._load_joblib_optional(
            artifacts_dir / self.settings.preprocessor_file,
            label="shared preprocessor",
        )
        state.shap_explainer = self._load_joblib_optional(
            artifacts_dir / self.settings.shap_explainer_file,
            label="SHAP explainer",
        )

        # 3. Load Kaggle cicshield_models.joblib bundle if present; otherwise manifest or standard files
        bundle_path = artifacts_dir / self.settings.model_bundle_file
        manifest_path = artifacts_dir / self.settings.model_manifest_file
        if bundle_path.exists():
            self._load_models_from_bundle(bundle_path, state)
        elif manifest_path.exists():
            self._load_models_from_manifest(manifest_path, artifacts_dir, state)
        else:
            self._load_standard_models(artifacts_dir, state)

        # 4. Load real Kaggle evaluation metrics, run summary, and importance CSV reports
        state.evaluation_metrics = self._load_json_dict(
            artifacts_dir / self.settings.evaluation_metrics_file, "evaluation metrics"
        )
        state.run_summary = self._load_json_dict(
            artifacts_dir / self.settings.run_summary_file, "run summary"
        )
        state.global_importance_rows = self._load_importance_csv(
            artifacts_dir / self.settings.global_importance_csv_file,
            label="global feature importance",
        )
        state.permutation_importance_rows = self._load_importance_csv(
            artifacts_dir / self.settings.permutation_importance_csv_file,
            label="permutation importance",
        )

        # 5. Load optional precomputed Phase-2 JSON overrides if provided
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
            "Artifact load complete | models=%d (%s) | features=%d | eval_metrics=%s | global_imp=%d | perm_imp=%d",
            len(state.models),
            ", ".join(state.models.keys()) or "none",
            len(state.feature_list),
            state.evaluation_metrics is not None,
            len(state.global_importance_rows),
            len(state.permutation_importance_rows),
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

    def _load_models_from_bundle(self, bundle_path: Path, state: ArtifactState) -> None:
        bundle = self._load_joblib_optional(bundle_path, label="Kaggle model bundle")
        if not isinstance(bundle, dict):
            logger.error("Expected dict in %s, got %s.", bundle_path, type(bundle).__name__)
            return

        bundle_features = [str(f) for f in (bundle.get("feature_names") or [])]
        if not state.feature_list and bundle_features:
            state.feature_schema_raw, state.feature_list = self._build_schema_from_dict(
                {
                    "project": bundle.get("project"),
                    "features": bundle_features,
                    "class_names": bundle.get("class_names"),
                }
            )
        elif state.feature_list and bundle_features:
            schema_keys = [f["key"] for f in state.feature_list]
            if schema_keys != bundle_features:
                logger.warning(
                    "model_metadata.json features differ from cicshield_models.joblib feature_names; using exact bundle feature_names order (%d features).",
                    len(bundle_features),
                )
                state.feature_schema_raw, state.feature_list = self._build_schema_from_dict(
                    {
                        **(state.model_metadata or {}),
                        "features": bundle_features,
                    }
                )

        created_utc = str(bundle.get("created_utc")) if bundle.get("created_utc") else None
        class_names = [str(c) for c in (bundle.get("class_names") or [])] or None
        label_encoder = bundle.get("label_encoder")

        raw_binary_map = bundle.get("binary_label_mapping")
        binary_mapping: Optional[Dict[str, str]] = (
            {str(k): str(v) for k, v in raw_binary_map.items()}
            if isinstance(raw_binary_map, dict)
            else None
        )

        multi_est = bundle.get("multiclass_model")
        if multi_est is not None:
            state.models["multiclass"] = LoadedModelSlot(
                model_id="multiclass",
                model_name="LightGBM (Multiclass)",
                task_type="multiclass",
                estimator=multi_est,
                label_encoder=label_encoder,
                class_names=class_names,
                model_version=created_utc,
                is_primary=True,
            )

        binary_est = bundle.get("binary_model")
        if binary_est is not None:
            binary_class_names: Optional[List[str]] = None
            if binary_mapping:
                binary_class_names = [
                    binary_mapping[k]
                    for k in sorted(binary_mapping.keys(), key=lambda x: int(x) if x.isdigit() else x)
                ]
            state.models["binary"] = LoadedModelSlot(
                model_id="binary",
                model_name="LightGBM (Binary)",
                task_type="binary",
                estimator=binary_est,
                label_mapping=binary_mapping,
                class_names=binary_class_names,
                model_version=created_utc,
                is_primary="multiclass" not in state.models,
            )

        state.bundle_metadata = {
            "project": bundle.get("project"),
            "created_utc": created_utc,
            "target_column": bundle.get("target_column"),
            "feature_count": len(bundle_features),
            "class_count": len(class_names or []),
            "binary_label_mapping": binary_mapping,
            "has_cluster_model": bundle.get("cluster_model") is not None,
        }
        # Note: Do NOT assign bundle["sgd_scaler"] to state.preprocessor here because
        # LightGBM classifiers were trained on raw (unscaled) 57-column feature DataFrames.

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

    def _build_schema_from_dict(
        self, raw: Dict[str, Any]
    ) -> tuple[Optional[Dict[str, Any]], List[Dict[str, Any]]]:
        raw_features = raw.get("features") or raw.get("columns") or raw.get("feature_names")
        if not isinstance(raw_features, list):
            return None, []

        normalized: List[Dict[str, Any]] = []
        for idx, item in enumerate(raw_features):
            entry = _normalize_feature_entry(item, idx)
            if entry is not None:
                normalized.append(entry)

        schema_dict = dict(raw)
        schema_dict["features"] = normalized
        schema_dict["featureCount"] = len(normalized)
        schema_dict.setdefault("datasetName", self.settings.dataset_name)
        schema_dict["source"] = "backend_metadata" if normalized else "unconfigured_template"
        if not schema_dict.get("schemaVersion") and normalized:
            schema_dict["schemaVersion"] = f"cicshield-{len(normalized)}f"
        return schema_dict, normalized

    def _load_feature_metadata(
        self, path: Path
    ) -> tuple[Optional[Dict[str, Any]], List[Dict[str, Any]]]:
        raw = self._load_json_any(path, "feature metadata")
        if raw is None:
            return None, []

        if isinstance(raw, list):
            return self._build_schema_from_dict(
                {
                    "schemaVersion": "kaggle-exported",
                    "datasetName": self.settings.dataset_name,
                    "features": raw,
                }
            )
        if isinstance(raw, dict):
            return self._build_schema_from_dict(raw)

        logger.error("Unsupported feature metadata root type: %s", type(raw).__name__)
        return None, []

    def _load_importance_csv(self, path: Path, label: str) -> List[Dict[str, Any]]:
        if not path.exists():
            logger.info("CSV report not present yet (%s): %s", label, path.name)
            return []
        rows: List[Dict[str, Any]] = []
        try:
            with path.open("r", encoding="utf-8", newline="") as fh:
                reader = csv.reader(fh)
                header = next(reader, None)
                if header is None:
                    return []
                for idx, row in enumerate(reader, start=1):
                    if len(row) < 2:
                        continue
                    key = row[0].strip()
                    if not key:
                        continue
                    try:
                        val = float(row[1].strip())
                    except ValueError:
                        continue
                    if not math.isfinite(val):
                        continue
                    rows.append(
                        {
                            "featureKey": key,
                            "featureLabel": key.replace("_", " ").strip(),
                            "importance": val,
                            "importanceRank": idx,
                        }
                    )
            logger.info("Loaded %d rows from %s (%s)", len(rows), path.name, label)
        except Exception as exc:
            logger.exception("Failed to parse CSV %s (%s): %s", path.name, label, exc)
        return rows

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
                parsed = json.load(fh)
            return _sanitize_json_numbers(parsed)
        except Exception as exc:
            logger.exception("Failed to parse JSON artifact %s (%s): %s", path.name, label, exc)
            return None
