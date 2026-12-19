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
        response, _ = engine.predict(
            PredictionRequest(features={"f_int": 5, "f_float": 12.5}),
            registry,
        )
        assert response.verdict == "Attack"
        assert response.predictedClass == "DDoS"
        assert response.confidence == pytest.approx(0.92)
        assert response.severity == "Critical"


def test_real_kaggle_endpoints_and_binary_multiclass_predictions() -> None:
    bundle_path = BACKEND_DIR / "artifacts" / "models" / "cicshield_models.joblib"
    if not bundle_path.exists():
        pytest.skip("Real Kaggle bundle not present in backend/artifacts.")

    app = create_app()
    with TestClient(app) as client:
        # 1. Health check
        health = client.get("/health")
        assert health.status_code == 200
        h_json = health.json()
        assert h_json["modelLoaded"] is True
        assert h_json["binaryModelLoaded"] is True
        assert h_json["multiclassModelLoaded"] is True
        assert h_json["featureSchemaLoaded"] is True
        assert len(h_json["availableModelSlots"]) == 2

        # 2. Feature schema check (exact 57 features)
        schema_res = client.get("/api/features/schema")
        assert schema_res.status_code == 200
        schema_json = schema_res.json()
        assert schema_json["featureCount"] == 57
        assert len(schema_json["features"]) == 57
        feature_keys = [f["key"] for f in schema_json["features"]]
        assert feature_keys[0] == "Flow Duration"
        assert feature_keys[-1] == "Idle Min"

        # 3. Model performance check (4 models, null-safe ROC_AUC for SGDClassifier)
        perf_res = client.get("/api/models/performance")
        assert perf_res.status_code == 200
        perf_json = perf_res.json()
        assert perf_json["artifactSource"] == "evaluation_metrics.json"
        assert len(perf_json["models"]) == 4
        lgbm_multi = next(m for m in perf_json["models"] if m["modelId"] == "lgbm-multiclass")
        sgd_multi = next(m for m in perf_json["models"] if m["modelId"] == "sgd-multiclass")
        assert lgbm_multi["accuracy"] > 0.98
        assert lgbm_multi["rocAuc"] > 0.99
        assert lgbm_multi["trainingTimeSec"] > 0
        assert lgbm_multi["confusionMatrix"] is None
        assert sgd_multi["rocAuc"] is None

        # 4. Dataset analytics check
        ds_res = client.get("/api/dataset/analytics")
        assert ds_res.status_code == 200
        ds_json = ds_res.json()
        assert ds_json["totalRows"] == 9167581
        assert ds_json["totalFeatures"] == 57
        assert ds_json["developmentRows"] == 7334064
        assert ds_json["holdoutRows"] == 1833517
        assert ds_json["attackCategoriesCount"] == 32
        assert len(ds_json["classNames"]) == 33
        assert ds_json["benignCount"] is None  # not fabricated

        # 5. XAI global reports check
        xai_res = client.get("/api/xai/global")
        assert xai_res.status_code == 200
        xai_json = xai_res.json()
        assert len(xai_json["globalImportance"]) == 57
        assert xai_json["globalImportance"][0]["featureKey"] == "Flow IAT Min"
        assert len(xai_json["permutationImportance"]) == 57
        assert xai_json["permutationImportance"][0]["featureKey"] == "Packet Length Mean"
        assert xai_json["shapSummaryPoints"] == []

        # 6. Validation error check (missing features -> 422)
        bad_pred = client.post("/api/predict", json={"features": {"Flow Duration": 100.0}})
        assert bad_pred.status_code == 422

        # 7. Binary + Multiclass + Auto live predictions with real TreeSHAP contributions
        base_features = {k: 0.0 for k in feature_keys}
        base_features.update(
            {
                "Flow Duration": 120000.0,
                "Total Fwd Packets": 12.0,
                "Total Backward Packets": 10.0,
                "Fwd Packet Length Max": 512.0,
                "Flow IAT Min": 10.0,
                "Init Fwd Win Bytes": 65535.0,
                "Init Bwd Win Bytes": 65535.0,
            }
        )

        # Explicit binary prediction
        bin_res = client.post(
            "/api/predict",
            json={"modelId": "binary", "features": base_features},
        )
        assert bin_res.status_code == 200
        bin_json = bin_res.json()
        assert bin_json["verdict"] in ("Benign", "Attack")
        assert bin_json["modelName"] == "LightGBM (Binary)"
        assert len(bin_json["probabilities"]) == 2
        assert len(bin_json["topContributions"]) == 10

        # Explicit multiclass prediction
        multi_res = client.post(
            "/api/predict",
            json={"modelId": "multiclass", "features": base_features},
        )
        assert multi_res.status_code == 200
        multi_json = multi_res.json()
        assert multi_json["verdict"] in ("Benign", "Attack")
        assert multi_json["modelName"] == "LightGBM (Multiclass)"
        assert len(multi_json["probabilities"]) >= 1
        assert len(multi_json["topContributions"]) == 10

        # Auto routing prediction with high-rate attack-like vector
        attack_probe = {k: 0.0 for k in feature_keys}
        attack_probe.update(
            {
                "Flow Duration": 5000000.0,
                "Total Fwd Packets": 5000.0,
                "Total Backward Packets": 0.0,
                "Fwd Packets Length Total": 2500000.0,
                "Fwd Packet Length Max": 1460.0,
                "Fwd Packet Length Mean": 500.0,
                "Flow Bytes/s": 500000.0,
                "Flow Packets/s": 1000.0,
                "Flow IAT Mean": 1000.0,
                "Flow IAT Min": 1.0,
                "SYN Flag Count": 1.0,
                "Init Fwd Win Bytes": 29200.0,
                "Fwd Seg Size Min": 20.0,
            }
        )
        auto_res = client.post("/api/predict", json={"features": attack_probe})
        assert auto_res.status_code == 200
        auto_json = auto_res.json()
        assert auto_json["verdict"] in ("Benign", "Attack")
        assert len(auto_json["topContributions"]) == 10

        # 8. Verify overview & xai local explanation updated after live inference
        ov_res = client.get("/api/overview")
        assert ov_res.status_code == 200
        ov_json = ov_res.json()
        assert ov_json["totalAnalyzedTraffic"] == 3
        assert len(ov_json["modelOverview"]) == 4
        assert ov_json["datasetSummary"]["totalRecords"] == 9167581

        xai_after = client.get("/api/xai/global")
        assert xai_after.status_code == 200
        assert xai_after.json()["latestLocalExplanation"] is not None
        assert len(xai_after.json()["latestLocalExplanation"]["contributions"]) == 10
