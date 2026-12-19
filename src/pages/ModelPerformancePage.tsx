import { useEffect, useState } from 'react';
import { BarChart3, Clock, Cpu, Gauge, RefreshCw, Target } from 'lucide-react';
import { ConfusionMatrixView } from '../charts/ConfusionMatrixView';
import { ModelComparisonBarChart } from '../charts/ModelComparisonBarChart';
import { RocPrCurveChart } from '../charts/RocPrCurveChart';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { MetricTile } from '../components/MetricTile';
import { SkeletonBlock } from '../components/SkeletonBlock';
import { useApiQuery } from '../hooks/useApiQuery';
import { useBackendStatus } from '../hooks/useBackendStatus';
import { cicshieldApi } from '../services/cicshieldApi';

export function ModelPerformancePage() {
  const { status } = useBackendStatus();
  const { data, isLoading, refetch } = useApiQuery(
    () => cicshieldApi.getModelPerformance(),
    [status.baseUrl, status.connected, status.modelLoaded, status.checkedAt]
  );

  const models = data?.models ?? [];
  const [selectedModelId, setSelectedModelId] = useState<string>('');

  useEffect(() => {
    if (models.length > 0 && !models.some((m) => m.modelId === selectedModelId)) {
      const primary = models.find((m) => m.isPrimary) ?? models[0];
      setSelectedModelId(primary.modelId);
    }
  }, [models, selectedModelId]);

  const selectedModel = models.find((m) => m.modelId === selectedModelId) ?? null;

  const formatPct = (val: number | undefined | null) =>
    val !== undefined && val !== null ? `${(val * 100).toFixed(2)}%` : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-white/[0.06]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F1F5]">
            Model Performance & Benchmarking
          </h1>
          <p className="mt-1 text-sm text-[#89838F] max-w-2xl">
            Compare classification metrics, confusion matrices, ROC/PR curves, and execution latency across models trained on CIC-IDS-Collection.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isLoading}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-lg bg-[#17131B] border border-[#27202E] px-3.5 py-2 text-xs font-medium text-[#F3F1F5] hover:border-[#3D3048] transition-colors whitespace-nowrap disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#89838F] ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Benchmarks</span>
        </button>
      </div>

      {/* Model Selection Controls */}
      <Card
        title="Model Selection"
        subtitle={
          models.length > 0
            ? `Inspecting evaluation artifacts for ${selectedModel?.modelName ?? 'selected classifier'}`
            : 'No trained classifier artifacts connected yet'
        }
      >
        {isLoading ? (
          <SkeletonBlock className="h-10 w-full" />
        ) : models.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            {models.map((model) => {
              const active = model.modelId === selectedModel?.modelId;
              return (
                <button
                  key={model.modelId}
                  type="button"
                  onClick={() => setSelectedModelId(model.modelId)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#C8203B] border-[#FF3155] text-white'
                      : 'bg-[#111019] border-[#271F2E] text-[#89838F] hover:text-[#F3F1F5] hover:border-[#3C2F47]'
                  }`}
                >
                  {model.modelName}
                </button>
              );
            })}
          </div>
        ) : (
          <EmptyState
            compact
            icon={<Cpu className="h-5 w-5" />}
            title="No evaluated models loaded"
            description="Trained classifiers (e.g., Random Forest, XGBoost, LightGBM, MLP) and their evaluation scores will appear here once exported from Kaggle."
            artifactHint="GET /api/models/performance"
          />
        )}
      </Card>

      {/* Selected Model Metric Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Accuracy"
          value={formatPct(selectedModel?.accuracy)}
          icon={<Target className="h-4 w-4" />}
          sublabel="Overall correctness"
          tone="neutral"
          isLoading={isLoading}
        />
        <MetricTile
          label="Precision"
          value={formatPct(selectedModel?.precision)}
          icon={<Target className="h-4 w-4" />}
          sublabel="Positive predictive value"
          tone="safe"
          isLoading={isLoading}
        />
        <MetricTile
          label="Recall"
          value={formatPct(selectedModel?.recall)}
          icon={<Target className="h-4 w-4" />}
          sublabel="Detection rate (TPR)"
          tone="amber"
          isLoading={isLoading}
        />
        <MetricTile
          label="F1-Score"
          value={formatPct(selectedModel?.f1Score)}
          icon={<BarChart3 className="h-4 w-4" />}
          sublabel="Harmonic mean"
          tone="crimson"
          isLoading={isLoading}
        />
        <MetricTile
          label="ROC-AUC"
          value={
            selectedModel?.rocAuc != null ? selectedModel.rocAuc.toFixed(4) : null
          }
          icon={<Gauge className="h-4 w-4" />}
          sublabel="Area under ROC curve"
          tone="crimson"
          isLoading={isLoading}
        />
        <MetricTile
          label="Training Time"
          value={
            selectedModel?.trainingTimeSec != null
              ? selectedModel.trainingTimeSec.toFixed(2)
              : null
          }
          unit={selectedModel?.trainingTimeSec != null ? 's' : undefined}
          icon={<Clock className="h-4 w-4" />}
          sublabel="Notebook fit duration"
          tone="neutral"
          isLoading={isLoading}
        />
        <MetricTile
          label="Inference Time"
          value={
            selectedModel?.inferenceTimeMs != null
              ? selectedModel.inferenceTimeMs.toFixed(3)
              : null
          }
          unit={selectedModel?.inferenceTimeMs != null ? 'ms' : undefined}
          icon={<Clock className="h-4 w-4" />}
          sublabel="Per-flow prediction latency"
          tone="safe"
          isLoading={isLoading}
        />
      </div>

      {/* Multi-model Comparison Chart */}
      <Card
        title="Cross-Model Metric Comparison"
        subtitle="Accuracy, Precision, Recall, F1-Score, and ROC-AUC side-by-side"
      >
        <ModelComparisonBarChart models={models} isLoading={isLoading} />
      </Card>

      {/* Confusion Matrix + ROC & PR Curves */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card
          title="Confusion Matrix"
          subtitle={
            selectedModel
              ? `Classification matrix for ${selectedModel.modelName}`
              : 'Waiting for model evaluation matrix'
          }
          className="lg:col-span-4"
        >
          <ConfusionMatrixView
            data={selectedModel?.confusionMatrix}
            isLoading={isLoading}
          />
        </Card>

        <Card
          title="ROC Curve"
          subtitle="True Positive Rate vs. False Positive Rate"
          className="lg:col-span-4"
        >
          <RocPrCurveChart
            mode="roc"
            points={selectedModel?.rocCurve}
            modelName={selectedModel?.modelName}
            isLoading={isLoading}
          />
        </Card>

        <Card
          title="Precision-Recall Curve"
          subtitle="Precision vs. Recall across probability thresholds"
          className="lg:col-span-4"
        >
          <RocPrCurveChart
            mode="pr"
            points={selectedModel?.prCurve}
            modelName={selectedModel?.modelName}
            isLoading={isLoading}
          />
        </Card>
      </div>

      {/* Comparison Table */}
      <Card
        title="Classifier Benchmark Table"
        subtitle="Complete tabular summary of evaluated model artifacts"
      >
        {isLoading ? (
          <SkeletonBlock rows={4} />
        ) : models.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-[#89838F]">
                  <th className="py-2.5 pr-4 font-medium">Model</th>
                  <th className="py-2.5 pr-4 font-medium">Family</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Accuracy</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Precision</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Recall</th>
                  <th className="py-2.5 pr-4 font-medium text-right">F1-Score</th>
                  <th className="py-2.5 pr-4 font-medium text-right">ROC-AUC</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Train (s)</th>
                  <th className="py-2.5 font-medium text-right">Infer (ms)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {models.map((m) => (
                  <tr
                    key={m.modelId}
                    onClick={() => setSelectedModelId(m.modelId)}
                    className={`cursor-pointer transition-colors ${
                      m.modelId === selectedModel?.modelId
                        ? 'bg-[#C8203B]/10'
                        : 'hover:bg-white/[0.02]'
                    }`}
                  >
                    <td className="py-3 pr-4 font-medium text-[#F3F1F5] whitespace-nowrap">
                      {m.modelName}
                    </td>
                    <td className="py-3 pr-4 text-[#89838F] whitespace-nowrap">
                      {m.algorithmFamily}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#F3F1F5]">
                      {(m.accuracy * 100).toFixed(2)}%
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#27D69B]">
                      {(m.precision * 100).toFixed(2)}%
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#F4B544]">
                      {(m.recall * 100).toFixed(2)}%
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#F3F1F5]">
                      {(m.f1Score * 100).toFixed(2)}%
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#FF3155]">
                      {m.rocAuc != null ? m.rocAuc.toFixed(4) : '—'}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#89838F]">
                      {m.trainingTimeSec != null ? m.trainingTimeSec.toFixed(2) : '—'}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-[#89838F]">
                      {m.inferenceTimeMs != null ? m.inferenceTimeMs.toFixed(3) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            compact
            icon={<BarChart3 className="h-5 w-5" />}
            title="Benchmark table empty"
            description="Export evaluation JSON from your Kaggle training notebook and serve it via FastAPI to populate the model leaderboard."
            artifactHint="GET /api/models/performance -> models[]"
          />
        )}
      </Card>
    </div>
  );
}
