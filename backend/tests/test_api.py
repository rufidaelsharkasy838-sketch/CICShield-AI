from __future__ import annotations

import json
import sys
import tempfile
from pathlib import Path

import pytest

fastapi = pytest.importorskip("fastapi")
from fastapi.testclient import TestClient  # noqa: E402

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from config import Settings  # noqa: E402
from inference import InferenceEngine  # noqa: E402
from main import create_app  # noqa: E402
from model_loader import ArtifactRegistry, LoadedModelSlot  # noqa: E402
from schemas import PredictionRequest  # noqa: E402
from services import ArtifactService, PredictionService  # noqa: E402


class _DummyEstimator:
    classes_ = ["Benign", "DDoS"]

    def predict(self, X):
        return ["DDoS"]

    def predict_proba(self, X):
        return [[0.08, 0.92]]


def test_endpoints_return_unavailable_when_artifacts_missing() -> None:
    app = create_app()
    with TestClient(app) as client:
        with tempfile.TemporaryDirectory() as tmpdir:
            registry = ArtifactRegistry(Settings(artifacts_dir=Path(tmpdir)))
            registry.load_all()
            app.state.registry = registry
            app.state.artifact_service = ArtifactService(registry)
            app.state.prediction_service = PredictionService(registry, InferenceEngine())

            health = client.get("/health")
            assert health.status_code == 200
            assert health.json()["modelLoaded"] is False

            schema = client.get("/api/features/schema")
            assert schema.status_code == 200
            assert schema.json()["features"] == []

            overview = client.get("/api/overview")
            assert overview.status_code == 200
            assert overview.json()["totalAnalyzedTraffic"] is None

            perf = client.get("/api/models/performance")
            assert perf.status_code == 200
            assert perf.json()["models"] == []

            dataset = client.get("/api/dataset/analytics")
            assert dataset.status_code == 200
            assert dataset.json()["totalRows"] is None

            xai = client.get("/api/xai/global")
            assert xai.status_code == 200
            assert xai.json()["globalImportance"] == []

            threats = client.get("/api/threats")
            assert threats.status_code == 200
            assert threats.json() == []

            pred = client.post("/api/predict", json={"features": {"x": 1}})
            assert pred.status_code == 503


def test_dynamic_feature_validation_and_prediction_with_loaded_model() -> None:
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_path = Path(tmpdir)
        (tmp_path / "feature_metadata.json").write_text(
            json.dumps(
                {
                    "features": [
                        {"key": "f_int", "inputType": "integer", "min": 0},
                        {"key": "f_float", "inputType": "float", "min": 0},
                    ]
                }
            ),
            encoding="utf-8",
        )
        registry = ArtifactRegistry(Settings(artifacts_dir=tmp_path))
        registry.load_all()
        registry.state.models["multiclass"] = LoadedModelSlot(
            model_id="multiclass",
            model_name="Test Classifier",
            task_type="multiclass",
            estimator=_DummyEstimator(),
            is_primary=True,
        )

        engine = InferenceEngine()
        response = engine.predict(
            PredictionRequest(features={"f_int": 5, "f_float": 12.5}),
            registry,
        )
        assert response.verdict == "Attack"
        assert response.predictedClass == "DDoS"
        assert response.confidence == pytest.approx(0.92)
        assert response.severity == "Critical"
