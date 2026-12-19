import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Layers,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { AttackCategoriesChart } from '../charts/AttackCategoriesChart';
import { ClassDistributionChart, FeatureHistogramChart } from '../charts/ClassDistributionChart';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { MetricTile } from '../components/MetricTile';
import { SkeletonBlock } from '../components/SkeletonBlock';
import { useApiQuery } from '../hooks/useApiQuery';
import { useBackendStatus } from '../hooks/useBackendStatus';
import { cicshieldApi } from '../services/cicshieldApi';

export function DatasetAnalyticsPage() {
  const { status } = useBackendStatus();
  const { data, isLoading, refetch } = useApiQuery(
    () => cicshieldApi.getDatasetAnalytics(),
    [status.baseUrl, status.connected, status.modelLoaded, status.checkedAt]
  );

  const featureDistributions = data?.featureDistributions ?? [];
  const [selectedFeatureKey, setSelectedFeatureKey] = useState<string>('');

  useEffect(() => {
    if (
      featureDistributions.length > 0 &&
      !featureDistributions.some((f) => f.featureKey === selectedFeatureKey)
    ) {
      setSelectedFeatureKey(featureDistributions[0].featureKey);
    }
  }, [featureDistributions, selectedFeatureKey]);

  const activeFeature =
    featureDistributions.find((f) => f.featureKey === selectedFeatureKey) ?? null;

  const benignRatio =
    data?.benignCount != null && data?.totalRows
      ? `${((data.benignCount / data.totalRows) * 100).toFixed(1)}% of dataset`
      : 'Share of normal flows';

  const attackRatio =
    data?.attackCount != null && data?.totalRows
      ? `${((data.attackCount / data.totalRows) * 100).toFixed(1)}% of dataset`
      : 'Share of malicious flows';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-white/[0.06]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F1F5]">
            Dataset Analytics (CIC-IDS-Collection)
          </h1>
          <p className="mt-1 text-sm text-[#89838F] max-w-2xl">
            Inspect class balance, attack taxonomy distribution, feature histograms, and missing-value diagnostics from dataset preprocessing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isLoading}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-lg bg-[#17131B] border border-[#27202E] px-3.5 py-2 text-xs font-medium text-[#F3F1F5] hover:border-[#3D3048] transition-colors whitespace-nowrap disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#89838F] ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Analytics</span>
        </button>
      </div>

      {/* Dataset Statistics Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <MetricTile
          label="Total Records"
          value={data?.totalRows != null ? data.totalRows.toLocaleString() : null}
          icon={<Database className="h-4 w-4" />}
          sublabel="Total dataset rows"
          tone="neutral"
          isLoading={isLoading}
        />
        <MetricTile
          label="Feature Count"
          value={data?.totalFeatures != null ? data.totalFeatures : null}
          icon={<Layers className="h-4 w-4" />}
          sublabel="Numeric flow columns"
          tone="neutral"
          isLoading={isLoading}
        />
        <MetricTile
          label="Benign Traffic"
          value={data?.benignCount != null ? data.benignCount.toLocaleString() : null}
          icon={<ShieldCheck className="h-4 w-4" />}
          sublabel={benignRatio}
          tone="safe"
          isLoading={isLoading}
        />
        <MetricTile
          label="Attack Traffic"
          value={data?.attackCount != null ? data.attackCount.toLocaleString() : null}
          icon={<ShieldAlert className="h-4 w-4" />}
          sublabel={attackRatio}
          tone="crimson"
          isLoading={isLoading}
        />
        <MetricTile
          label="Attack Categories"
          value={data?.attackCategoriesCount != null ? data.attackCategoriesCount : null}
          icon={<ShieldAlert className="h-4 w-4" />}
          sublabel="Distinct threat labels"
          tone="amber"
          isLoading={isLoading}
        />
        <MetricTile
          label="Missing Values"
          value={data?.missingValuesTotal != null ? data.missingValuesTotal.toLocaleString() : null}
          icon={<AlertTriangle className="h-4 w-4" />}
          sublabel="Null / NaN entries found"
          tone="amber"
          isLoading={isLoading}
        />
      </div>

      {/* Exported Kaggle Split & Target Class Taxonomy */}
      {(data?.developmentRows != null ||
        data?.holdoutRows != null ||
        (data?.classNames && data.classNames.length > 0)) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card
            title="Train / Holdout Split Summary"
            subtitle="Dataset partitioning exported in evaluation_metrics.json & run_summary.json"
            className="lg:col-span-5"
          >
            <dl className="divide-y divide-white/[0.06] text-xs">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#89838F]">Development Split</dt>
                <dd className="font-mono text-[#F3F1F5] tabular-nums">
                  {data?.developmentRows != null
                    ? `${data.developmentRows.toLocaleString()} rows`
                    : 'Unavailable'}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#89838F]">Holdout Split</dt>
                <dd className="font-mono text-[#F3F1F5] tabular-nums">
                  {data?.holdoutRows != null
                    ? `${data.holdoutRows.toLocaleString()} rows${
                        data.holdoutFraction != null
                          ? ` (${(data.holdoutFraction * 100).toFixed(0)}%)`
                          : ''
                      }`
                    : 'Unavailable'}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#89838F]">Total Target Labels</dt>
                <dd className="font-mono text-[#F3F1F5] tabular-nums">
                  {data?.classNames?.length ?? 'Unavailable'}
                </dd>
              </div>
              {data?.datasetSource && (
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-[#89838F]">Kaggle Source</dt>
                  <dd className="font-mono text-[#89838F] truncate max-w-[240px]">
                    {data.datasetSource}
                  </dd>
                </div>
              )}
            </dl>
          </Card>

          <Card
            title="Target Label Taxonomy"
            subtitle={`${data?.classNames?.length ?? 0} exported classes in model_metadata.json`}
            className="lg:col-span-7"
          >
            {data?.classNames && data.classNames.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pr-1">
                {data.classNames.map((cls) => {
                  const isBenign = cls.toLowerCase().includes('benign');
                  return (
                    <span
                      key={cls}
                      className={`px-2 py-1 rounded-md font-mono text-[11px] border ${
                        isBenign
                          ? 'bg-[#27D69B]/10 border-[#27D69B]/30 text-[#27D69B]'
                          : 'bg-[#111019] border-white/[0.08] text-[#F3F1F5]'
                      }`}
                    >
                      {cls}
                    </span>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                compact
                icon={<Layers className="h-5 w-5" />}
                title="Target class list unavailable"
                description="Class names will appear here once model_metadata.json is connected."
              />
            )}
          </Card>
        </div>
      )}

      {/* Class Distribution & Attack Type Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card
          title="Class Distribution"
          subtitle="Record counts across Benign and malicious label classes"
          className="lg:col-span-6"
        >
          <ClassDistributionChart
            data={data?.classDistribution ?? []}
            isLoading={isLoading}
          />
        </Card>

        <Card
          title="Attack Type Distribution"
          subtitle="Frequency breakdown across specific attack families"
          className="lg:col-span-6"
        >
          <AttackCategoriesChart
            data={data?.attackCategoryDistribution ?? []}
            isLoading={isLoading}
            emptyHint="GET /api/dataset/analytics -> attackCategoryDistribution[]"
          />
        </Card>
      </div>

      {/* Feature Distributions & Missing Values */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card
          title="Feature Distribution Explorer"
          subtitle={
            activeFeature
              ? `${activeFeature.featureLabel} (${activeFeature.featureKey})`
              : 'Benign vs. Attack density histogram'
          }
          className="lg:col-span-7"
          action={
            featureDistributions.length > 0 ? (
              <select
                value={selectedFeatureKey}
                onChange={(e) => setSelectedFeatureKey(e.target.value)}
                aria-label="Select feature distribution"
                className="rounded-lg bg-[#111019] border border-[#2A2133] px-3 py-1.5 text-xs text-[#F3F1F5] focus:outline-none focus:border-[#C8203B]"
              >
                {featureDistributions.map((f) => (
                  <option key={f.featureKey} value={f.featureKey}>
                    {f.featureLabel}
                  </option>
                ))}
              </select>
            ) : null
          }
        >
          <FeatureHistogramChart
            bins={activeFeature?.bins ?? []}
            isLoading={isLoading}
          />
          {activeFeature && (
            <dl className="mt-4 pt-4 border-t border-white/[0.06] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <dt className="text-[#89838F]">Mean</dt>
                <dd className="mt-0.5 font-mono text-[#F3F1F5] tabular-nums">
                  {activeFeature.mean != null ? activeFeature.mean.toFixed(3) : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[#89838F]">Std Dev</dt>
                <dd className="mt-0.5 font-mono text-[#F3F1F5] tabular-nums">
                  {activeFeature.stdDev != null ? activeFeature.stdDev.toFixed(3) : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[#89838F]">Min</dt>
                <dd className="mt-0.5 font-mono text-[#F3F1F5] tabular-nums">
                  {activeFeature.min != null ? activeFeature.min.toFixed(3) : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[#89838F]">Max</dt>
                <dd className="mt-0.5 font-mono text-[#F3F1F5] tabular-nums">
                  {activeFeature.max != null ? activeFeature.max.toFixed(3) : '—'}
                </dd>
              </div>
            </dl>
          )}
        </Card>

        <Card
          title="Missing Values & Data Quality"
          subtitle="Feature-level null and infinity audit"
          className="lg:col-span-5"
        >
          {isLoading ? (
            <SkeletonBlock rows={5} />
          ) : data?.missingValuesByFeature && data.missingValuesByFeature.length > 0 ? (
            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[#89838F]">
                    <th className="py-2 pr-3 font-medium">Feature</th>
                    <th className="py-2 pr-3 font-medium text-right">Missing Count</th>
                    <th className="py-2 font-medium text-right">Ratio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {data.missingValuesByFeature.map((row) => (
                    <tr key={row.featureKey}>
                      <td className="py-2.5 pr-3 font-mono text-[#F3F1F5]">{row.featureKey}</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#F4B544]">
                        {row.missingCount.toLocaleString()}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-[#89838F]">
                        {row.missingPercentage.toFixed(3)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              compact
              icon={<AlertTriangle className="h-5 w-5" />}
              title="Missing value diagnostics unavailable"
              description="Per-column missing value counts and preprocessing audit logs will appear once dataset profiling JSON is connected."
              artifactHint="GET /api/dataset/analytics -> missingValuesByFeature[]"
            />
          )}
        </Card>
      </div>
    </div>
  );
}
