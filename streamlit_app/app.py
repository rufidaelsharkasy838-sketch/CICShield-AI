from __future__ import annotations

import json
import math
import warnings
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

warnings.filterwarnings("ignore")

ROOT = Path(__file__).resolve().parent.parent

ARTIFACTS = ROOT / "backend" / "artifacts"

MODEL_PATH = ARTIFACTS / "models" / "cicshield_models.joblib"

METRICS_PATH = ARTIFACTS / "evaluation_metrics.json"

METADATA_PATH = ARTIFACTS / "models" / "model_metadata.json"

SUMMARY_PATH = ARTIFACTS / "run_summary.json"

FIGURES_DIR = ARTIFACTS / "reports" / "figures"

st.set_page_config(
    page_title="CICShield AI | Network Defense",
    page_icon="🛡️",
    layout="wide",
    initial_sidebar_state="expanded",
)

# ------------------------------ Visual system ------------------------------
st.markdown("""
<style>
@import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;600;700;800&display=swap');
:root { --bg:#07111f; --panel:#0d1b2c; --panel2:#10243a; --line:rgba(148,178,211,.15);
        --cyan:#42d9f5; --blue:#4f8cff; --purple:#9a7bff; --green:#38d9a9;
        --red:#ff647c; --muted:#8ea6c2; }
html, body, [class*="css"] { font-family:'Manrope',sans-serif; }
.stApp { background: radial-gradient(ellipse at 12% 0%, #122b48 0%, #07111f 42%, #050c16 100%); color:#eaf3ff; }
[data-testid="stHeader"] { background:transparent; }
[data-testid="stSidebar"] { background:linear-gradient(180deg,#0b192a,#081321); border-right:1px solid var(--line); }
[data-testid="stSidebar"] * { color:#eaf3ff; }
/* Keep numeric input text readable on Streamlit's light input background. */
[data-testid="stSidebar"] [data-baseweb="input"],
[data-testid="stSidebar"] [data-baseweb="input"] input,
[data-testid="stSidebar"] input {
    background-color:#f5f8fc !important;
    color:#10243a !important;
    -webkit-text-fill-color:#10243a !important;
    caret-color:#10243a !important;
}
[data-testid="stSidebar"] [data-baseweb="input"] input::placeholder {
    color:#60758d !important;
    -webkit-text-fill-color:#60758d !important;
}
.block-container { padding-top:1.5rem; padding-bottom:3rem; max-width:1500px; }
h1,h2,h3 { color:#f2f7ff !important; letter-spacing:-.035em; }
p, label, .stCaption { color:#a9bdd4; }
.hero { padding:1.4rem 1.6rem; border:1px solid rgba(66,217,245,.22); border-radius:22px;
        background:linear-gradient(115deg,rgba(20,54,83,.92),rgba(13,27,44,.82));
        box-shadow:0 18px 55px rgba(0,0,0,.22); margin-bottom:1.2rem; }
.eyebrow { color:var(--cyan); font:500 11px 'DM Mono',monospace; letter-spacing:.18em; text-transform:uppercase; }
.hero-title { font-size:clamp(28px,4vw,44px); line-height:1.08; font-weight:800; margin:.45rem 0; }
.hero-sub { color:#a9bdd4; font-size:14px; max-width:760px; }
.metric-card { background:linear-gradient(145deg,rgba(17,39,62,.96),rgba(10,25,42,.96));
               border:1px solid var(--line); border-radius:17px; padding:17px 18px; min-height:112px; }
.metric-label { color:#8ea6c2; font-size:11px; letter-spacing:.12em; text-transform:uppercase; }
.metric-value { color:#f4f8ff; font-size:27px; font-weight:800; margin-top:8px; }
.metric-note { color:#7f9ab7; font-size:11px; margin-top:3px; }
.section-head { display:flex; align-items:center; gap:9px; margin:1.2rem 0 .7rem; }
.section-dot { width:8px;height:8px;border-radius:50%;background:var(--cyan);box-shadow:0 0 14px var(--cyan); }
.panel { background:rgba(13,27,44,.82); border:1px solid var(--line); border-radius:17px; padding:16px 18px; }
.result-good { border:1px solid rgba(56,217,169,.42); background:linear-gradient(135deg,rgba(20,86,76,.34),rgba(13,27,44,.92)); border-radius:18px; padding:22px; }
.result-bad { border:1px solid rgba(255,100,124,.5); background:linear-gradient(135deg,rgba(111,35,57,.4),rgba(13,27,44,.92)); border-radius:18px; padding:22px; }
.result-title { font-size:25px; font-weight:800; margin:.2rem 0; }
.small-muted { color:#8ea6c2; font-size:12px; }
div[data-testid="stMetric"] { background:rgba(13,27,44,.8); border:1px solid var(--line); padding:14px 16px; border-radius:15px; }
.stButton>button { border-radius:10px; border:1px solid rgba(66,217,245,.35); background:linear-gradient(90deg,#176b91,#3156a5); color:white; font-weight:700; }
.stButton>button:hover { border-color:var(--cyan); color:white; }
.stTabs [data-baseweb="tab"] { color:#9db4cd; }
.stTabs [aria-selected="true"] { color:#42d9f5 !important; }
hr { border-color:var(--line); }
[data-testid="stDataFrame"] { border:1px solid var(--line); border-radius:12px; }
</style>
""", unsafe_allow_html=True)

PLOT_LAYOUT = dict(
    paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)",
    font=dict(color="#b7c9dd", family="Manrope"),
    margin=dict(l=12, r=12, t=45, b=12),
    xaxis=dict(gridcolor="rgba(148,178,211,.10)", zerolinecolor="rgba(148,178,211,.10)"),
    yaxis=dict(gridcolor="rgba(148,178,211,.10)", zerolinecolor="rgba(148,178,211,.10)"),
    legend=dict(bgcolor="rgba(0,0,0,0)"),
)

# ------------------------------ Data loading ------------------------------
@st.cache_resource(show_spinner="Loading trained CICShield models...")
def load_bundle(path: str):
    p = Path(path)
    if not p.exists():
        return None
    return joblib.load(p)

@st.cache_data(show_spinner=False)
def load_json(path: str) -> dict:
    p = Path(path)
    if not p.exists():
        return {}
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return {}

@st.cache_data(show_spinner=False)
def load_csv(path: str) -> pd.DataFrame:
    p = Path(path)
    if not p.exists():
        return pd.DataFrame()
    try:
        return pd.read_csv(p, index_col=0)
    except Exception:
        return pd.read_csv(p)

bundle = load_bundle(str(MODEL_PATH))
metrics = load_json(str(METRICS_PATH))
metadata = load_json(str(METADATA_PATH))
summary = load_json(str(SUMMARY_PATH))
importance_df = load_csv(str(ARTIFACTS / "reports" / "global_feature_importance.csv"))
permutation_df = load_csv(str(ARTIFACTS / "reports" / "permutation_importance.csv"))
multi_comparison = load_csv(str(ARTIFACTS / "reports" / "multiclass_model_comparison.csv"))
binary_comparison = load_csv(str(ARTIFACTS / "reports" / "binary_model_comparison.csv"))

# Use bundle as authoritative source for feature/class order.
features = list(bundle.get("feature_names", [])) if bundle else list(metadata.get("features", []))
classes = [str(x) for x in bundle.get("class_names", [])] if bundle else [str(x) for x in metadata.get("class_names", [])]

# ------------------------------ Helpers ------------------------------
def fmt_num(value: Any, digits: int = 3) -> str:
    try:
        x = float(value)
        if not math.isfinite(x):
            return "—"
        if abs(x) >= 1_000_000:
            return f"{x/1_000_000:.2f}M"
        if abs(x) >= 1_000:
            return f"{x:,.0f}"
        return f"{x:.{digits}f}"
    except Exception:
        return "—"

def metric_card(label: str, value: str, note: str = ""):
    st.markdown(
        f'<div class="metric-card"><div class="metric-label">{label}</div>'
        f'<div class="metric-value">{value}</div><div class="metric-note">{note}</div></div>',
        unsafe_allow_html=True,
    )

def section(title: str):
    st.markdown(f'<div class="section-head"><span class="section-dot"></span><h3 style="margin:0">{title}</h3></div>', unsafe_allow_html=True)

def metric_rows(task: str) -> pd.DataFrame:
    payload = metrics.get(task, {})
    if isinstance(payload, dict) and payload:
        df = pd.DataFrame(payload).T
        df.index.name = "Model"
        return df.reset_index()
    fallback = multi_comparison if task == "multiclass" else binary_comparison
    if not fallback.empty:
        fallback = fallback.reset_index().rename(columns={"index": "Model"})
    return fallback

def find_metric(df: pd.DataFrame, metric_name: str):
    if df.empty:
        return None
    candidates = [c for c in df.columns if c.lower() == metric_name.lower()]
    if not candidates:
        return None
    vals = pd.to_numeric(df[candidates[0]], errors="coerce")
    return float(vals.max()) if vals.notna().any() else None

def feature_default(name: str) -> tuple[float, float, float]:
    # Safe generic initial values only; adjust using observed training ranges when available.
    n = name.lower()
    if any(k in n for k in ["port", "protocol", "flag", "count", "subflow"]):
        return 0.0, 65535.0, 1.0
    if any(k in n for k in ["length", "bytes", "packet", "size", "header"]):
        return 0.0, 10_000_000.0, 1.0
    if any(k in n for k in ["iat", "duration", "active", "idle", "time", "rate"]):
        return 0.0, 10_000_000.0, 0.1
    return 0.0, 1_000_000.0, 0.1

def run_prediction(values: dict[str, float], mode: str):
    row = pd.DataFrame([[values.get(f, 0.0) for f in features]], columns=features)
    row = row.replace([np.inf, -np.inf], np.nan)
    if mode == "Multiclass":
        model = bundle["multiclass_model"]
        probs = model.predict_proba(row)[0]
        idx = int(np.argmax(probs))
        label_encoder = bundle.get("label_encoder")
        label = str(label_encoder.inverse_transform([idx])[0]) if label_encoder is not None else classes[idx]
        return {"kind": "Multiclass", "label": label, "confidence": float(probs[idx]),
                "probabilities": {str(c): float(p) for c, p in zip(classes, probs)}}
    model = bundle["binary_model"]
    probs = model.predict_proba(row)[0]
    attack_prob = float(probs[1])
    return {"kind": "Binary", "label": "Attack" if attack_prob >= 0.5 else "Benign / Normal",
            "confidence": attack_prob if attack_prob >= 0.5 else 1 - attack_prob,
            "attack_probability": attack_prob,
            "probabilities": {"Benign / Normal": float(probs[0]), "Attack": attack_prob}}

def plotly_theme(fig):
    fig.update_layout(**PLOT_LAYOUT)
    return fig

# ------------------------------ Sidebar ------------------------------
with st.sidebar:
    st.markdown("## 🛡️ CICShield **AI**")
    st.markdown('<div class="eyebrow">NETWORK DEFENSE PLATFORM</div>', unsafe_allow_html=True)
    st.markdown("---")
    page = st.radio(
        "NAVIGATION",
        ["Overview", "Live Prediction", "Model Performance", "Explainable AI", "Dataset Insights"],
        label_visibility="visible",
    )
    # Live controls are placed directly after navigation so they are easy to find.
    sidebar_values = {}
    sidebar_mode = "Binary"
    sidebar_run = False
    if page == "Live Prediction" and bundle and features:
        st.markdown("---")
        st.markdown("### 🎛️ Flow controls")
        st.caption("Edit signals here. The result updates when you press Analyze.")
        sidebar_mode = st.radio("Prediction task", ["Binary", "Multiclass"], horizontal=True)
        primary_features = features[:min(8, len(features))]
        for feature in primary_features:
            lo, hi, step = feature_default(feature)
            sidebar_values[feature] = st.number_input(
                feature, min_value=float(lo), max_value=float(hi),
                value=0.0, step=float(step), format="%.4f", key=f"side_{feature}"
            )
        remaining = features[len(primary_features):]
        if remaining:
            with st.expander(f"Advanced signals · {len(remaining)} more features"):
                for feature in remaining:
                    lo, hi, step = feature_default(feature)
                    sidebar_values[feature] = st.number_input(
                        feature, min_value=float(lo), max_value=float(hi),
                        value=0.0, step=float(step), format="%.4f", key=f"side_adv_{feature}"
                    )
        col_a, col_b = st.columns(2)
        with col_a:
            sidebar_run = st.button("⚡ ANALYZE", use_container_width=True)
        with col_b:
            if st.button("↺ RESET", use_container_width=True):
                for feature in features:
                    st.session_state.pop(f"side_{feature}", None)
                    st.session_state.pop(f"side_adv_{feature}", None)
                st.rerun()

    st.markdown("---")
    st.markdown("**SYSTEM STATUS**")
    if bundle:
        st.success("Trained model bundle loaded")
    else:
        st.warning("Model bundle not found")
    st.caption("Model: `backend/artifacts/models/cicshield_models.joblib`")
    st.markdown("---")
    st.caption("CICShield AI · Academic Network Intrusion Detection")

# ------------------------------ Header ------------------------------
st.markdown("""
<div class="hero">
  <div class="eyebrow">INTELLIGENT NETWORK THREAT DETECTION</div>
  <div class="hero-title">See threats before they spread.</div>
  <div class="hero-sub">An interactive machine-learning security console for network-flow classification,
  model evaluation, and explainable threat investigation.</div>
</div>
""", unsafe_allow_html=True)

if page == "Overview":
    section("Security operations overview")
    rows = int(metrics.get("dataset", {}).get("rows_used", metadata.get("data_rows_used", summary.get("model_rows", 0))) or 0)
    n_features = int(metrics.get("dataset", {}).get("feature_count", len(features)) or len(features))
    n_classes = len(classes)
    mdf = metric_rows("multiclass")
    best_f1 = find_metric(mdf, "F1")
    best_acc = find_metric(mdf, "Accuracy")
    c1,c2,c3,c4,c5 = st.columns(5)
    with c1: metric_card("ROWS USED", fmt_num(rows,0), "Training sample")
    with c2: metric_card("FEATURES", fmt_num(n_features,0), "Model input signals")
    with c3: metric_card("CLASSES", fmt_num(n_classes,0), "Traffic categories")
    with c4: metric_card("BEST ACCURACY", f"{best_acc*100:.2f}%" if best_acc is not None else "—", "From saved evaluation")
    with c5: metric_card("BEST F1", f"{best_f1*100:.2f}%" if best_f1 is not None else "—", "Multiclass macro/weighted as saved")
    section("Model snapshot")
    left, right = st.columns([1.2, 1])
    with left:
        if not mdf.empty and "Model" in mdf.columns:
            metrics_cols = [c for c in ["Accuracy","Precision","Recall","F1"] if c in mdf.columns]
            chart_df = mdf.melt(id_vars="Model", value_vars=metrics_cols, var_name="Metric", value_name="Score")
            fig = px.bar(chart_df, x="Model", y="Score", color="Metric", barmode="group",
                         color_discrete_sequence=["#42d9f5","#9a7bff","#38d9a9","#ffb86b"],
                         title="Multiclass model comparison")
            fig.update_yaxes(range=[0,1])
            st.plotly_chart(plotly_theme(fig), use_container_width=True)
        else:
            st.info("Model comparison metrics will appear here after `backend/artifacts/evaluation_metrics.json` is added.")
    with right:
        if classes:
            class_df = pd.DataFrame({"Traffic class": classes})
            fig = go.Figure(go.Bar(x=class_df["Traffic class"], y=[1]*len(classes),
                                   marker_color=["#42d9f5" if i == 0 else "#9a7bff" for i in range(len(classes))]))
            fig.update_layout(title="Classes available to the classifier", showlegend=False, yaxis_visible=False)
            st.plotly_chart(plotly_theme(fig), use_container_width=True)
        else:
            st.info("Class names are loaded from the trained model bundle.")
    section("Quick actions")
    a,b = st.columns(2)
    with a:
        st.markdown('<div class="panel"><b>🔎 Investigate a network flow</b><p class="small-muted">Adjust flow features and inspect a prediction with confidence scores.</p></div>', unsafe_allow_html=True)
    with b:
        st.markdown('<div class="panel"><b>📊 Review model quality</b><p class="small-muted">Compare trained classifiers, confusion matrices, and feature importance.</p></div>', unsafe_allow_html=True)

elif page == "Live Prediction":
    section("Interactive network-flow analyzer")
    if not bundle:
        st.error("The trained model bundle is missing. Check `backend/artifacts/models/cicshield_models.joblib` in the GitHub repository.")
        st.stop()
    if not features:
        st.error("No feature list found inside the model bundle.")
        st.stop()
    st.markdown("Adjust the flow signals in the **left sidebar**. Your model decision and probability chart appear here.")
    left, right = st.columns([1.05, 1.2], gap="large")
    with left:
        st.markdown('<div class="panel"><div class="eyebrow">INPUT SNAPSHOT</div><h3>Network flow parameters</h3><p class="small-muted">The first eight high-level controls are visible in the sidebar. Open Advanced signals there to edit the remaining model features.</p></div>', unsafe_allow_html=True)
        if sidebar_values:
            preview = pd.DataFrame({"Feature": list(sidebar_values.keys()), "Value": list(sidebar_values.values())})
            st.dataframe(preview, use_container_width=True, hide_index=True, height=340)
        else:
            st.info("Use the left sidebar controls to enter flow values.")
    with right:
        st.markdown('<div class="panel"><div class="eyebrow">LIVE INFERENCE</div><h3>Prediction result</h3><p class="small-muted">The saved Kaggle-trained classifier is used for inference. No training occurs in this dashboard.</p></div>', unsafe_allow_html=True)
        if sidebar_run:
            try:
                result = run_prediction(sidebar_values, sidebar_mode)
                is_attack = (result["label"].lower() == "attack") or ("benign" not in result["label"].lower())
                box_class = "result-bad" if is_attack else "result-good"
                status = "POTENTIAL THREAT DETECTED" if is_attack else "TRAFFIC APPEARS BENIGN"
                st.markdown(f'<div class="{box_class}"><div class="eyebrow">MODEL DECISION · {sidebar_mode.upper()}</div>'
                            f'<div class="result-title">{result["label"]}</div><div>{status}</div></div>',
                            unsafe_allow_html=True)
                k1,k2 = st.columns(2)
                with k1: st.metric("Prediction confidence", f'{result["confidence"]*100:.2f}%')
                with k2: st.metric("Attack probability", f'{result.get("attack_probability", float("nan"))*100:.2f}%' if sidebar_mode=="Binary" else "N/A")
                prob_df = pd.DataFrame({"Class": list(result["probabilities"].keys()),
                                        "Probability": list(result["probabilities"].values())}).sort_values("Probability")
                fig = px.bar(prob_df, x="Probability", y="Class", orientation="h", color="Probability",
                             color_continuous_scale=["#42d9f5","#9a7bff","#ff647c"], range_x=[0,1],
                             title="Class probability distribution")
                st.plotly_chart(plotly_theme(fig), use_container_width=True)
                st.caption("Confidence is a model probability, not a guarantee of correctness.")
            except Exception as exc:
                st.exception(exc)
        else:
            st.markdown('<div class="panel" style="text-align:center;padding:42px 18px"><div style="font-size:42px">🛡️</div><h3>Awaiting network flow</h3><p class="small-muted">Change the values on the left, then press ANALYZE FLOW.</p></div>', unsafe_allow_html=True)
elif page == "Model Performance":
    section("Classifier performance laboratory")
    tab1, tab2 = st.tabs(["Multiclass classification", "Binary classification"])
    for tab, task, title in [(tab1,"multiclass","Multiclass"),(tab2,"binary","Binary")]:
        with tab:
            df = metric_rows(task)
            if df.empty:
                st.info(f"No saved {title.lower()} evaluation metrics found. Add `backend/artifacts/evaluation_metrics.json`.")
            else:
                st.dataframe(df, use_container_width=True, hide_index=True)
                metric_cols = [c for c in ["Accuracy","Precision","Recall","F1","ROC_AUC"] if c in df.columns]
                if metric_cols and "Model" in df.columns:
                    melted = df.melt(id_vars="Model", value_vars=metric_cols, var_name="Metric", value_name="Score")
                    fig = px.bar(melted, x="Metric", y="Score", color="Model", barmode="group",
                                 title=f"{title} model metric comparison",
                                 color_discrete_sequence=["#42d9f5","#9a7bff","#38d9a9","#ffb86b"])
                    fig.update_yaxes(range=[0,1])
                    st.plotly_chart(plotly_theme(fig), use_container_width=True)
    section("Evaluation plots")
    plot_files = [
        ("06_multiclass_confusion_matrix.png","Multiclass confusion matrix"),
        ("07_binary_confusion_matrix.png","Binary confusion matrix"),
        ("08_multiclass_roc_curve.png","Multiclass ROC curve"),
        ("09_binary_roc_curve.png","Binary ROC curve"),
    ]
    available = [(f,t) for f,t in plot_files if (FIGURES_DIR/f).exists()]
    if available:
        cols = st.columns(2)
        for i,(filename,title) in enumerate(available):
            with cols[i%2]:
                st.markdown(f"**{title}**")
                st.image(str(FIGURES_DIR/filename), use_container_width=True)
    else:
        st.info("Saved evaluation figures will appear here when copied from the Kaggle output.")

elif page == "Explainable AI":
    section("Understand why the model made its decision")
    left,right = st.columns([1.15,1])
    with left:
        if not importance_df.empty:
            imp = importance_df.copy()
            imp.columns = [str(c) for c in imp.columns]
            if "importance" in imp.columns:
                imp = imp.sort_values("importance", ascending=False).head(20)
                fig = px.bar(imp.sort_values("importance"), x="importance", y=imp.index,
                             orientation="h", title="Global feature importance · top 20",
                             color="importance", color_continuous_scale=["#42d9f5","#9a7bff"])
                st.plotly_chart(plotly_theme(fig), use_container_width=True)
            else:
                st.dataframe(imp.head(20), use_container_width=True)
        else:
            st.info("`backend/artifacts/reports/global_feature_importance.csv` not found yet.")
    with right:
        if not permutation_df.empty:
            p = permutation_df.copy()
            p.columns = [str(c) for c in p.columns]
            if "importance" in p.columns:
                p = p.sort_values("importance", ascending=False).head(20)
                fig = px.bar(p.sort_values("importance"), x="importance", y=p.index, orientation="h",
                             title="Permutation importance · top 20",
                             color="importance", color_continuous_scale=["#38d9a9","#42d9f5"])
                st.plotly_chart(plotly_theme(fig), use_container_width=True)
            else:
                st.dataframe(p.head(20), use_container_width=True)
        else:
            st.info("`backend/artifacts/reports/permutation_importance.csv` not found yet.")
    st.markdown('<div class="panel"><b>How to read this page</b><p class="small-muted">Global importance summarizes which features the fitted model uses most. Permutation importance estimates how much holdout performance changes when a feature is shuffled. These are model explanations, not proof of causation.</p></div>', unsafe_allow_html=True)

elif page == "Dataset Insights":
    section("Dataset and experiment profile")
    ds = metrics.get("dataset", {})
    rows = int(ds.get("rows_used", metadata.get("data_rows_used", summary.get("model_rows", 0))) or 0)
    loaded = int(ds.get("rows_loaded", metadata.get("data_rows_loaded", summary.get("raw_rows", 0))) or 0)
    holdout = int(metrics.get("split", {}).get("holdout_rows", summary.get("holdout_rows", 0)) or 0)
    train = int(metrics.get("split", {}).get("development_rows", summary.get("development_rows", 0)) or 0)
    a,b,c,d = st.columns(4)
    with a: metric_card("ROWS LOADED",fmt_num(loaded,0),"From source files")
    with b: metric_card("ROWS USED",fmt_num(rows,0),"After cleaning")
    with c: metric_card("DEVELOPMENT",fmt_num(train,0),"Training / validation pool")
    with d: metric_card("HOLDOUT",fmt_num(holdout,0),"Unseen evaluation rows")
    st.markdown("#### Experiment configuration")
    info = {
        "Dataset source": metadata.get("dataset_source","CIC-IDS-Collection"),
        "Target column": ds.get("target_column",metadata.get("target_column","—")),
        "Feature count": ds.get("feature_count",len(features)),
        "Class count": len(classes),
        "Source files": len(ds.get("files",metadata.get("dataset_files",[]))),
        "Random seed": metrics.get("split",{}).get("random_state",metadata.get("seed","—")),
    }
    st.dataframe(pd.DataFrame({"Property":list(info.keys()),"Value":[str(v) for v in info.values()]}),
                 use_container_width=True, hide_index=True)
    if classes:
        class_df = pd.DataFrame({"Class":classes})
        fig = px.bar(class_df, x="Class", y=[1]*len(class_df), title="Available prediction classes",
                     color_discrete_sequence=["#42d9f5"])
        fig.update_layout(showlegend=False, yaxis_visible=False)
        st.plotly_chart(plotly_theme(fig), use_container_width=True)
    files = ds.get("files",metadata.get("dataset_files",[]))
    if files:
        with st.expander("Source file manifest"):
            st.code("\n".join(map(str,files)))

st.markdown("---")
st.markdown('<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;color:#718ba8;font-size:11px"><span>🛡️ CICShield AI · Academic research prototype</span><span>Predictions depend on the trained model bundle and selected feature values.</span></div>', unsafe_allow_html=True)
