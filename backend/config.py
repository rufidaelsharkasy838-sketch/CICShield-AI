from __future__ import annotations

import logging
import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import List

try:
    from dotenv import load_dotenv
except ImportError:  # pragma: no cover - optional in stdlib-only syntax check environments
    load_dotenv = None


BACKEND_ROOT = Path(__file__).resolve().parent

if load_dotenv is not None:
    env_file = BACKEND_ROOT / ".env"
    if env_file.exists():
        load_dotenv(env_file)


def _parse_cors_origins(raw: str | None) -> List[str]:
    defaults = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]
    if not raw or not raw.strip():
        return defaults
    parsed = [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]
    return parsed or defaults


def _resolve_artifacts_dir(raw: str | None) -> Path:
    if not raw or not raw.strip():
        return BACKEND_ROOT / "artifacts"
    candidate = Path(raw.strip())
    if not candidate.is_absolute():
        return (BACKEND_ROOT / candidate).resolve()
    return candidate.resolve()


@dataclass(frozen=True)
class Settings:
    app_name: str = "CICShield AI Inference API"
    app_description: str = (
        "FastAPI backend for Intelligent Network Intrusion Detection trained on CIC-IDS-Collection."
    )
    host: str = field(default_factory=lambda: os.getenv("HOST", "0.0.0.0"))
    port: int = field(default_factory=lambda: int(os.getenv("PORT", "8000")))
    log_level: str = field(default_factory=lambda: os.getenv("LOG_LEVEL", "INFO").upper())
    dataset_name: str = field(default_factory=lambda: os.getenv("DATASET_NAME", "CIC-IDS-Collection"))
    max_training_rows: int = field(
        default_factory=lambda: int(os.getenv("MAX_TRAINING_ROWS", "5000000"))
    )
    artifacts_dir: Path = field(
        default_factory=lambda: _resolve_artifacts_dir(os.getenv("ARTIFACTS_DIR"))
    )
    cors_origins: List[str] = field(
        default_factory=lambda: _parse_cors_origins(os.getenv("CORS_ORIGINS"))
    )

    # Real Kaggle artifact paths (relative to artifacts_dir)
    model_bundle_file: str = "models/cicshield_models.joblib"
    model_metadata_file: str = "models/model_metadata.json"
    evaluation_metrics_file: str = "evaluation_metrics.json"
    run_summary_file: str = "run_summary.json"
    global_importance_csv_file: str = "reports/global_feature_importance.csv"
    permutation_importance_csv_file: str = "reports/permutation_importance.csv"

    # Legacy / optional artifact filenames
    feature_metadata_file: str = "feature_metadata.json"
    binary_model_file: str = "binary_model.joblib"
    multiclass_model_file: str = "multiclass_model.joblib"
    preprocessor_file: str = "preprocessor.joblib"
    binary_label_encoder_file: str = "binary_label_encoder.joblib"
    multiclass_label_encoder_file: str = "multiclass_label_encoder.joblib"
    shap_explainer_file: str = "shap_explainer.joblib"
    model_manifest_file: str = "model_manifest.json"
    overview_summary_file: str = "overview_summary.json"
    model_performance_file: str = "model_performance.json"
    dataset_analytics_file: str = "dataset_analytics.json"
    xai_global_file: str = "xai_global.json"
    threats_file: str = "threats.json"


settings = Settings()


def configure_logging(level: str | None = None) -> None:
    target_level = getattr(logging, (level or settings.log_level).upper(), logging.INFO)
    logging.basicConfig(
        level=target_level,
        format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    )
