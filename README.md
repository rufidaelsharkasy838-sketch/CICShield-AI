# CICShield AI — Intelligent Network Intrusion Detection System

**CICShield AI** is a full-stack Machine Learning cybersecurity platform built with **React 19 + TypeScript + Vite + Tailwind CSS v4** on the frontend and **FastAPI + LightGBM + scikit-learn** on the backend, serving real Kaggle training artifacts trained on **CIC-IDS-Collection** (9,167,581 rows, 57 numeric flow features, 33 traffic classes).

---

## Repository Structure

```text
CICShield-AI/
├── backend/                          # Python FastAPI inference & analytics API
│   ├── artifacts/
│   │   ├── models/
│   │   │   ├── cicshield_models.joblib
│   │   │   └── model_metadata.json
│   │   ├── reports/
│   │   │   ├── global_feature_importance.csv
│   │   │   └── permutation_importance.csv
│   │   ├── evaluation_metrics.json
│   │   └── run_summary.json
│   ├── routers/                      # /health, /api/overview, /api/features/schema, /api/predict, ...
│   ├── services/                     # ArtifactService & PredictionService
│   ├── tests/                        # Unit & FastAPI integration tests
│   ├── .env.example
│   ├── main.py
│   └── requirements.txt
├── src/                              # React + TypeScript + Vite dashboard (7 pages)
├── .env.example                      # Frontend environment template (VITE_API_BASE_URL)
├── package.json
└── README.md
```

---

## Prerequisites (Windows)

- **Python**: 3.10, 3.11, or 3.12 (`python --version`)
- **Node.js**: 18 LTS or 20+ (`node --version` and `npm --version`)

---

## One-Click Startup on Windows 10 / Windows 11

- **Full Stack (Recommended)**: Double-click **`start_project.bat`** in the project root. It automatically creates `.env` if needed, opens **Backend (port 8000)** and **Frontend (port 3000)** in separate terminal windows, installs missing dependencies on first run, and keeps both terminals open.
- **Backend Only**: Double-click **`backend\start_backend.bat`** to activate/create `backend\.venv`, verify `backend\artifacts`, and launch FastAPI on port `8000`.

---

## Manual Windows Startup (Two Terminals)

Open two **Windows PowerShell** terminals from the project root (`CICShield-AI`).

### Terminal 1 — Start the FastAPI Backend (`http://localhost:8000`)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

> **Using Command Prompt (`cmd.exe`) instead of PowerShell?**
> Replace `.venv\Scripts\Activate.ps1` with `.venv\Scripts\activate.bat` and `Copy-Item .env.example .env` with `copy .env.example .env`.
> If PowerShell blocks `.ps1` execution, run once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

### Terminal 2 — Start the React / Vite Frontend (`http://localhost:3000`)

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Confirm `.env` in the project root contains:

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_API_TIMEOUT_MS=30000
```

Then open **`http://localhost:3000`** in your browser.

---

## Production Build & Automated Verification

### Verify Frontend TypeScript & Production Bundle

```powershell
npm run lint
npm run build
```

You can preview the compiled production bundle locally with:

```powershell
npm run preview -- --port 3000 --host 0.0.0.0
```

### Run Backend Test Suite

From `backend\` with `.venv` activated:

```powershell
pytest tests -v
```

---

## How to Verify Successful End-to-End Operation

1. **Backend Health Endpoint**: Visit `http://localhost:8000/health` (or `http://localhost:8000/docs`) and confirm:
   - `"status": "ok"`
   - `"modelLoaded": true`
   - `"binaryModelLoaded": true`
   - `"multiclassModelLoaded": true`
   - `"featureSchemaLoaded": true`
2. **Header Health-Check Indicator**: In the top bar (and sidebar footer) of `http://localhost:3000`, confirm the green **`Backend & ML Ready (2)`** badge appears. Clicking it opens the diagnostics modal confirming Binary Model (`Loaded`), Multiclass Model (`Loaded`), and Feature Schema (`Ready`).
3. **Check All 7 Dashboard Pages**:
   - **Overview**: Shows 4 evaluated classifiers, `9,167,581` dataset records, and live session telemetry as predictions run.
   - **Live Prediction**: Syncs all **57** exact features from `/api/features/schema`. Click **Fill 0s**, adjust flow values, select **Auto**, **LightGBM (Multiclass)**, or **LightGBM (Binary)**, and click **Predict Traffic** to see the real verdict, confidence breakdown, severity, and TreeSHAP local feature impacts.
   - **Model Performance**: Displays `evaluation_metrics.json` benchmarks for `LightGBM (Multiclass)`, `LightGBM (Binary)`, `SGDClassifier (Multiclass)`, and `SGDClassifier (Binary)` (unexported confusion matrices and ROC/PR curve arrays remain cleanly unavailable).
   - **Dataset Analytics**: Displays `9,167,581` rows, `57` features, `7,334,064 / 1,833,517` train/holdout split, and all `33` target labels.
   - **Explainable AI**: Renders Top 15 Global Feature Importance (`global_feature_importance.csv`), Top 15 Permutation Importance (`permutation_importance.csv`), and the latest live TreeSHAP local explanation after submitting a prediction.
   - **Threat Investigation**: Automatically logs and displays real `Attack` verdicts submitted through Live Prediction.
   - **About Project**: Documents the pipeline architecture and live REST endpoints.

---

## Troubleshooting

- **Port `8000` already in use**: Start FastAPI on another port (`uvicorn main:app --host 0.0.0.0 --port 8001 --reload`), then click **Connect Backend / API Settings** in the dashboard header and set `http://localhost:8001`.
- **CORS blocked**: Verify `CORS_ORIGINS` in `backend/.env` includes `http://localhost:3000` (default in `.env.example`).
- **`ML model not connected yet`**: Confirm `backend/artifacts/models/cicshield_models.joblib` and `backend/artifacts/models/model_metadata.json` exist and check the backend terminal logs at startup.
