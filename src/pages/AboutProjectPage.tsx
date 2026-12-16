import { Cpu, Database, GitBranch, Layers, Server, Shield, Sparkles } from 'lucide-react';
import { Card } from '../components/Card';
import { API_ENDPOINTS } from '../config/apiConfig';
import { useBackendStatus } from '../hooks/useBackendStatus';

const ARCHITECTURE_STAGES = [
  {
    step: '01. Dataset Ingestion & Cleaning',
    title: 'CIC-IDS-Collection Preprocessing',
    description:
      'Flow records from the CIC-IDS-Collection benchmark are audited for missing or infinite values, normalized, and stratified into Benign and attack taxonomy classes inside the Kaggle training workflow.',
    icon: Database,
  },
  {
    step: '02. Classifier Training & Evaluation',
    title: 'Multi-Model Benchmarking',
    description:
      'Supervised machine learning classifiers are trained and evaluated across Accuracy, Precision, Recall, F1-Score, ROC-AUC, confusion matrices, and inference latency.',
    icon: Cpu,
  },
  {
    step: '03. Explainability & Artifact Export',
    title: 'SHAP Attribution & Metadata',
    description:
      'Trained model artifacts, exact feature schema metadata, evaluation curves, and global/local SHAP explainers are exported for reproducible serving.',
    icon: Sparkles,
  },
  {
    step: '04. FastAPI & React Security Console',
    title: 'Real-Time Inference Interface',
    description:
      'A centralized FastAPI service exposes typed REST endpoints consumed by this React + TypeScript dashboard for live prediction, model comparison, and threat triage.',
    icon: Server,
  },
];

const TECH_STACK = [
  {
    layer: 'Frontend Interface',
    items: ['React 19', 'TypeScript', 'Vite', 'Tailwind CSS', 'React Router', 'Recharts', 'Lucide Icons'],
  },
  {
    layer: 'Inference & API Layer',
    items: ['FastAPI (Python)', 'Pydantic Validation', 'REST JSON Contracts', 'CORS & Environment Config'],
  },
  {
    layer: 'ML & Explainability Pipeline',
    items: ['CIC-IDS-Collection Dataset', 'Scikit-Learn / Gradient Boosting', 'SHAP Feature Attribution', 'Kaggle Training Artifacts'],
  },
];

export function AboutProjectPage() {
  const { openConfigModal } = useBackendStatus();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-2 border-b border-white/[0.06]">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F1F5]">
          About CICShield AI
        </h1>
        <p className="mt-1 text-sm text-[#89838F] max-w-3xl">
          University Machine Learning engineering project for intelligent network intrusion detection and explainable security analytics.
        </p>
      </div>

      {/* Mission & Core Purpose */}
      <Card>
        <div className="flex flex-col md:flex-row items-start gap-5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#C8203B] to-[#7D1125] text-white crimson-glow-subtle">
            <Shield className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-[#F3F1F5]">
              Intelligent Network Intrusion Detection System
            </h2>
            <p className="text-sm text-[#89838F] leading-relaxed max-w-3xl">
              CICShield AI is a Machine Learning-based network intrusion detection system using the{' '}
              <span className="text-[#F3F1F5] font-medium">CIC-IDS-Collection</span> dataset. Its purpose is to analyze network traffic, identify benign and malicious activity, compare machine learning classifiers, and provide explainable predictions.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#89838F]">
              <a
                href="https://github.com/rufidaelsharkasy838-sketch/CICShield-AI"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-[#FF3155] hover:underline font-medium"
              >
                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                <span>GitHub Repository</span>
              </a>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={openConfigModal}
                className="inline-flex items-center gap-1.5 text-[#F3F1F5] hover:text-[#FF3155] transition-colors font-medium"
              >
                <Server className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Configure FastAPI Connection</span>
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Architecture Stages */}
      <Card
        title="System Architecture"
        subtitle="End-to-end workflow from Kaggle dataset preparation to live FastAPI inference"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ARCHITECTURE_STAGES.map((stage) => {
            const Icon = stage.icon;
            return (
              <div
                key={stage.step}
                className="rounded-lg bg-[#111019] border border-white/[0.06] p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#FF3155]">{stage.step}</span>
                  <Icon className="h-4 w-4 text-[#89838F]" aria-hidden="true" />
                </div>
                <h3 className="text-sm font-semibold text-[#F3F1F5]">{stage.title}</h3>
                <p className="text-xs text-[#89838F] leading-relaxed">{stage.description}</p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Technology Stack & API Contract */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card
          title="Technology Stack"
          subtitle="Core libraries and runtime layers"
          className="lg:col-span-6"
        >
          <div className="divide-y divide-white/[0.06]">
            {TECH_STACK.map((group) => (
              <div key={group.layer} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F3F1F5]">
                  <Layers className="h-3.5 w-3.5 text-[#C8203B]" aria-hidden="true" />
                  <span>{group.layer}</span>
                </div>
                <p className="text-xs text-[#89838F] leading-relaxed">
                  {group.items.join(' · ')}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title="FastAPI Integration Endpoints"
          subtitle="Typed REST contract expected by the frontend service layer"
          className="lg:col-span-6"
        >
          <dl className="divide-y divide-white/[0.06] text-xs font-mono">
            <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
              <dt className="text-[#F3F1F5]">GET {API_ENDPOINTS.health}</dt>
              <dd className="text-[#89838F] font-sans">Backend & model readiness check</dd>
            </div>
            <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
              <dt className="text-[#F3F1F5]">GET {API_ENDPOINTS.overview}</dt>
              <dd className="text-[#89838F] font-sans">KPI totals & overview charts</dd>
            </div>
            <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
              <dt className="text-[#F3F1F5]">GET {API_ENDPOINTS.featureSchema}</dt>
              <dd className="text-[#89838F] font-sans">Exact trained feature metadata</dd>
            </div>
            <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
              <dt className="text-[#FF3155]">POST {API_ENDPOINTS.predict}</dt>
              <dd className="text-[#89838F] font-sans">Live flow classification & confidence</dd>
            </div>
            <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
              <dt className="text-[#F3F1F5]">GET {API_ENDPOINTS.modelPerformance}</dt>
              <dd className="text-[#89838F] font-sans">Metrics, confusion matrices & curves</dd>
            </div>
            <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
              <dt className="text-[#F3F1F5]">GET {API_ENDPOINTS.datasetAnalytics}</dt>
              <dd className="text-[#89838F] font-sans">CIC-IDS distributions & missingness</dd>
            </div>
            <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
              <dt className="text-[#F3F1F5]">GET {API_ENDPOINTS.explainableAi}</dt>
              <dd className="text-[#89838F] font-sans">Global & local SHAP attributions</dd>
            </div>
            <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
              <dt className="text-[#F3F1F5]">GET {API_ENDPOINTS.threats}</dt>
              <dd className="text-[#89838F] font-sans">Logged threat investigation records</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
