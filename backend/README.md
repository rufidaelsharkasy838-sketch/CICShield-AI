# CICShield AI — FastAPI Backend

Modular Python inference and analytics API for **CICShield AI**, designed to serve Machine Learning models trained on the **CIC-IDS-Collection** dataset (up to 5 million rows in the Kaggle training notebook).

## Project Structure

```text
backend/
├── main.py                 # FastAPI app, lifespan artifact loading, CORS, error handlers
├── config.py               # Environment settings, artifact paths, logging configuration
├── schemas.py              # Pydantic v2 schemas matching the React TypeScript contracts
├── model_loader.py         # ArtifactRegistry loading Kaggle models, metadata, and JSON reports
├── inference.py            # Metadata-driven feature validation & binary/multiclass inference
├── requirements.txt        # Python runtime and test dependencies
├── .env.example            # Environment variable template
├── artifacts/              # Drop exported Kaggle models & JSON metadata files here
├── routers/                # Modular FastAPI routers (/health, /api/*)
├── services/               # ArtifactService and PredictionService business logic
└── tests/                  # Core unit tests and FastAPI integration tests
```

## Installation

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

## Running the Server

```bash
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Or directly via Python:

```bash
python main.py
```

Interactive OpenAPI documentation will be available at:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

## Connecting Kaggle Training Artifacts

Place exported files from the Kaggle training notebook inside `backend/artifacts/` (or set `ARTIFACTS_DIR` in `backend/.env`):

| File | Purpose |
| :--- | :--- |
| `feature_metadata.json` | **Required for live prediction.** Ordered feature keys, labels, `integer`/`float` types, and min/max bounds. |
| `binary_model.joblib` | Trained binary classifier (`Benign` vs `Attack`), optionally with `binary_label_encoder.joblib`. |
| `multiclass_model.joblib` | Trained multiclass intrusion classifier, optionally with `multiclass_label_encoder.joblib`. |
| `model_manifest.json` | Optional manifest to register multiple named classifiers and custom filenames. |
| `preprocessor.joblib` | Optional shared scikit-learn scaler/transformer pipeline if not embedded inside the model pipeline. |
| `shap_explainer.joblib` | Optional fitted SHAP explainer for live local feature attribution. |
| `overview_summary.json` | Optional precomputed overview KPIs and traffic summaries. |
| `model_performance.json` | Evaluation metrics, confusion matrices, ROC/PR curves, and latency benchmarks. |
| `dataset_analytics.json` | CIC-IDS-Collection class counts, attack distributions, histograms, and missing-value stats. |
| `xai_global.json` | Global SHAP feature importance and summary plot points. |
| `threats.json` | Optional historical threat detections exported from evaluation. |

When artifacts are missing, the backend **never invents predictions or metrics**:
- `GET /health` reports `modelLoaded: false`
- `GET /api/overview`, `GET /api/models/performance`, `GET /api/dataset/analytics`, `GET /api/xai/global`, and `GET /api/threats` return clean unavailable/empty structures
- `POST /api/predict` returns HTTP `503` with `"ML model not connected yet — waiting for trained model artifacts."`

## Running Tests

```bash
# Pure Python syntax & core loader checks
python3 -m compileall -q .
python3 -m unittest discover -s tests -v

# Full FastAPI integration test suite (after pip install -r requirements.txt)
pytest
```
