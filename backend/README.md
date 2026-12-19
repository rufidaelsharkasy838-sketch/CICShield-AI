# CICShield AI — FastAPI Backend

Modular Python inference and analytics API for **CICShield AI**, serving real Machine Learning models and evaluation reports exported from Kaggle on the **CIC-IDS-Collection** dataset.

## Project Structure

```text
backend/
├── main.py                 # FastAPI app, lifespan artifact loading, CORS, error handlers
├── config.py               # Environment settings, artifact paths, logging configuration
├── schemas.py              # Pydantic v2 schemas matching the React TypeScript contracts
├── model_loader.py         # ArtifactRegistry loading Kaggle models, metadata, and CSV/JSON reports
├── inference.py            # Metadata-driven 57-feature validation, LightGBM inference & TreeSHAP
├── requirements.txt        # Python runtime and test dependencies
├── .env.example            # Environment variable template
├── artifacts/
│   ├── models/
│   │   ├── cicshield_models.joblib   # Trained LightGBM binary & multiclass bundle + LabelEncoder
│   │   └── model_metadata.json       # Exact 57 feature names, order, and 33 class labels
│   ├── reports/
│   │   ├── global_feature_importance.csv
│   │   └── permutation_importance.csv
│   ├── evaluation_metrics.json       # Accuracy, Precision, Recall, F1, ROC-AUC, training times
│   └── run_summary.json              # Dataset split & run metadata
├── routers/                # Modular FastAPI routers (/health, /api/*)
├── services/               # ArtifactService and PredictionService business logic
└── tests/                  # Core unit tests and FastAPI integration tests
```

## Windows Setup (PowerShell)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
```

> If PowerShell blocks script activation, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` or activate using Command Prompt (`cmd.exe`): `.venv\Scripts\activate.bat`.

## Running the Server

```powershell
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Or without reload:

```powershell
python main.py
```

Interactive OpenAPI documentation will be available at:
- Swagger UI: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/health`

## Running Tests

```powershell
pytest tests -v
```
