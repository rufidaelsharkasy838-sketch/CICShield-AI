import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { BrainCircuit, RefreshCw, Sparkles } from 'lucide-react';
import { ChartTooltip } from '../charts/ChartTooltip';
import { GlobalFeatureImportanceChart, LocalContributionChart } from '../charts/FeatureImportanceChart';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { MetricTile } from '../components/MetricTile';
import { SkeletonBlock } from '../components/SkeletonBlock';
import { useApiQuery } from '../hooks/useApiQuery';
import { useBackendStatus } from '../hooks/useBackendStatus';
import { cicshieldApi } from '../services/cicshieldApi';

export function ExplainableAIPage() {
  const { status } = useBackendStatus();
  const { data, isLoading, refetch } = useApiQuery(
    () => cicshieldApi.getExplainableAi(),
    [status.baseUrl, status.connected, status.modelLoaded, status.checkedAt]
  );

  const summaryPoints = data?.shapSummaryPoints ?? [];
  const local = data?.latestLocalExplanation ?? null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-white/[0.06]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F1F5]">
            Explainable AI (SHAP Attribution)
          </h1>
          <p className="mt-1 text-sm text-[#89838F] max-w-2xl">
            Inspect global feature importance, SHAP summary distributions, and local prediction explanations without black-box opacity.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isLoading}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-lg bg-[#17131B] border border-[#27202E] px-3.5 py-2 text-xs font-medium text-[#F3F1F5] hover:border-[#3D3048] transition-colors whitespace-nowrap disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#89838F] ${isLoading ? 'animate-spin' : ''}`} />
          <span>Sync SHAP Artifacts</span>
        </button>
      </div>

      {/* XAI Artifact Summary Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricTile
          label="Explained Model"
          value={data?.modelName ?? null}
          icon={<BrainCircuit className="h-4 w-4" />}
          sublabel="Classifier artifact under inspection"
          tone="crimson"
          isLoading={isLoading}
        />
        <MetricTile
          label="Attribution Methods"
          value={data?.explainerType ?? null}
          icon={<Sparkles className="h-4 w-4" />}
          sublabel="Exported CSV reports & live TreeSHAP"
          tone="neutral"
          isLoading={isLoading}
        />
        <MetricTile
          label="Holdout Evaluation Rows"
          value={data?.sampleCount != null ? data.sampleCount.toLocaleString() : null}
          icon={<BrainCircuit className="h-4 w-4" />}
          sublabel="Holdout flows for permutation importance"
          tone="safe"
          isLoading={isLoading}
        />
      </div>

      {/* Global Feature Importance & Permutation Importance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card
          title="Global Feature Importance (Top 15)"
          subtitle={
            data?.importanceMetricLabel
              ? `${data.importanceMetricLabel} from global_feature_importance.csv`
              : 'Tree split importance across the trained classifier'
          }
          className="lg:col-span-6"
        >
          <GlobalFeatureImportanceChart
            data={data?.globalImportance ?? []}
            isLoading={isLoading}
            seriesName="Split Importance"
            barColor="#C8203B"
            decimals={0}
          />
        </Card>

        <Card
          title="Permutation Importance (Top 15)"
          subtitle="Mean validation score decrease from permutation_importance.csv"
          className="lg:col-span-6"
        >
          <GlobalFeatureImportanceChart
            data={data?.permutationImportance ?? []}
            isLoading={isLoading}
            seriesName="Permutation Drop"
            barColor="#F4B544"
            decimals={4}
            emptyTitle="Permutation importance not loaded"
            emptyDescription="Exported permutation importance scores will render here once reports/permutation_importance.csv is available."
          />
        </Card>
      </div>

      {/* SHAP Summary Plot (only rendered if genuine SHAP beeswarm points exist) */}
      <Card
        title="SHAP Summary Plot"
        subtitle="Per-sample SHAP beeswarm distribution across evaluated background flows"
      >
          {isLoading ? (
            <SkeletonBlock className="h-72 w-full" />
          ) : summaryPoints.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 8, right: 16, left: 10, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis
                    type="number"
                    dataKey="shapValue"
                    name="SHAP value"
                    tick={{ fill: '#89838F', fontSize: 11 }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="featureLabel"
                    name="Feature"
                    width={130}
                    allowDuplicatedCategory={false}
                    tick={{ fill: '#F3F1F5', fontSize: 11 }}
                  />
                  <ZAxis type="number" dataKey="normalizedFeatureValue" range={[25, 110]} />
                  <Tooltip content={<ChartTooltip />} cursor={{ strokeDasharray: '3 3' }} />
                  <Scatter name="Sample Impact" data={summaryPoints} fill="#FF3155" />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              compact
              icon={<BrainCircuit className="h-5 w-5" />}
              title="Global SHAP summary plot not exported"
              description="Per-sample SHAP beeswarm coordinates were not exported in the Kaggle report bundle. Real LightGBM Split Importance, Holdout Permutation Importance, and live per-flow TreeSHAP explanations are shown on this page."
              artifactHint="GET /api/xai/global -> shapSummaryPoints[]"
            />
          )}
      </Card>

      {/* Local Prediction Explanation & Feature Contribution Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card
          title="Local Prediction Explanation"
          subtitle={
            local
              ? `Prediction ${local.predictionId} · Class: ${local.predictedClass}`
              : 'Individual flow decision breakdown'
          }
          className="lg:col-span-6"
        >
          <LocalContributionChart
            contributions={local?.contributions}
            isLoading={isLoading}
            emptyTitle="No local prediction explanation loaded"
            emptyDescription="Submit a flow on Live Prediction or connect backend local SHAP outputs to visualize how features shifted the prediction from the base value."
          />
          {local && (
            <div className="mt-4 pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs">
              <span className="text-[#89838F]">
                Expected Base Value:{' '}
                <span className="font-mono text-[#F3F1F5] tabular-nums">
                  {local.baseValue.toFixed(4)}
                </span>
              </span>
              <span className="text-[#89838F]">
                Final Output Score:{' '}
                <span className="font-mono text-[#FF3155] tabular-nums">
                  {local.outputValue.toFixed(4)}
                </span>
              </span>
            </div>
          )}
        </Card>

        <Card
          title="Feature Contribution Breakdown"
          subtitle="Signed SHAP magnitude and feature values for the inspected flow"
          className="lg:col-span-6"
        >
          {isLoading ? (
            <SkeletonBlock rows={5} />
          ) : local?.contributions && local.contributions.length > 0 ? (
            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[#89838F]">
                    <th className="py-2 pr-3 font-medium">Feature</th>
                    <th className="py-2 pr-3 font-medium text-right">Input Value</th>
                    <th className="py-2 pr-3 font-medium text-right">SHAP Impact</th>
                    <th className="py-2 font-medium text-right">Direction</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {local.contributions.map((c) => (
                    <tr key={c.featureKey}>
                      <td className="py-2.5 pr-3 text-[#F3F1F5]">{c.featureLabel}</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#89838F]">
                        {c.featureValue}
                      </td>
                      <td
                        className={`py-2.5 pr-3 text-right font-mono tabular-nums ${
                          c.shapValue >= 0 ? 'text-[#FF3155]' : 'text-[#27D69B]'
                        }`}
                      >
                        {c.shapValue >= 0 ? `+${c.shapValue.toFixed(4)}` : c.shapValue.toFixed(4)}
                      </td>
                      <td className="py-2.5 text-right text-[#89838F]">
                        {c.direction === 'increases_risk' ? 'Raises Attack Risk' : 'Supports Benign'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              compact
              icon={<BrainCircuit className="h-5 w-5" />}
              title="Feature contributions awaiting explanation"
              description="Exact numeric input values and signed SHAP impacts will populate this table when local explanation data is available."
              artifactHint="latestLocalExplanation.contributions[]"
            />
          )}
        </Card>
      </div>
    </div>
  );
}
