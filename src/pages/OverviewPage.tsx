import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Cpu,
  Database,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { AttackCategoriesChart } from '../charts/AttackCategoriesChart';
import { ModelComparisonBarChart } from '../charts/ModelComparisonBarChart';
import { TrafficDistributionChart } from '../charts/TrafficDistributionChart';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { MetricTile } from '../components/MetricTile';
import { SkeletonBlock } from '../components/SkeletonBlock';
import { SeverityLabel } from '../components/StatusIndicator';
import { useApiQuery } from '../hooks/useApiQuery';
import { useBackendStatus } from '../hooks/useBackendStatus';
import { cicshieldApi } from '../services/cicshieldApi';

export function OverviewPage() {
  const { status, openConfigModal } = useBackendStatus();
  const { data, isLoading, error, refetch } = useApiQuery(
    () => cicshieldApi.getOverview(),
    [status.baseUrl, status.connected, status.modelLoaded, status.checkedAt]
  );

  return (
    <div className="space-y-6">
      {/* Page Intro Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-white/[0.06]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F1F5]">
            Security Operations Overview
          </h1>
          <p className="mt-1 text-sm text-[#89838F] max-w-2xl">
            Unified telemetry for CIC-IDS-Collection traffic analysis, intrusion detection classifiers, and recent threat verdicts.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#17131B] border border-[#27202E] px-3.5 py-2 text-xs font-medium text-[#F3F1F5] hover:border-[#3D3048] transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#89838F] ${isLoading ? 'animate-spin' : ''}`} />
            <span>Sync Telemetry</span>
          </button>
          <Link
            to="/live-prediction"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8203B] hover:bg-[#FF3155] px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap"
          >
            <span>Open Live Prediction</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Artifact Readiness Notice when backend is not connected */}
      {!status.connected && (
        <div className="rounded-xl bg-[#17131B] border border-[#C8203B]/35 px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#F3F1F5]">
              Awaiting Trained Model Artifacts & FastAPI Backend
            </p>
            <p className="text-xs text-[#89838F]">
              {error?.message ??
                'Metrics and charts display an explicit unavailable state until your Kaggle training artifacts and FastAPI service are connected.'}
            </p>
          </div>
          <button
            type="button"
            onClick={openConfigModal}
            className="self-start md:self-auto px-3.5 py-2 text-xs font-medium text-[#F3F1F5] bg-[#111019] border border-[#32263B] hover:border-[#C8203B] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Configure API Endpoint
          </button>
        </div>
      )}

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricTile
          label="Total Analyzed Traffic"
          value={
            data?.totalAnalyzedTraffic !== null && data?.totalAnalyzedTraffic !== undefined
              ? data.totalAnalyzedTraffic.toLocaleString()
              : null
          }
          unit={data?.totalAnalyzedTraffic != null ? 'flows' : undefined}
          icon={<Activity className="h-4 w-4" />}
          sublabel="Cumulative network flows evaluated"
          tone="neutral"
          isLoading={isLoading}
        />
        <MetricTile
          label="Detected Attacks"
          value={
            data?.detectedAttacks !== null && data?.detectedAttacks !== undefined
              ? data.detectedAttacks.toLocaleString()
              : null
          }
          unit={data?.detectedAttacks != null ? 'alerts' : undefined}
          icon={<ShieldAlert className="h-4 w-4" />}
          sublabel="Flows classified as malicious"
          tone="crimson"
          isLoading={isLoading}
        />
        <MetricTile
          label="Benign Traffic"
          value={
            data?.benignTraffic !== null && data?.benignTraffic !== undefined
              ? data.benignTraffic.toLocaleString()
              : null
          }
          unit={data?.benignTraffic != null ? 'flows' : undefined}
          icon={<ShieldCheck className="h-4 w-4" />}
          sublabel="Flows verified as normal activity"
          tone="safe"
          isLoading={isLoading}
        />
        <MetricTile
          label="Trained Models"
          value={
            data?.trainedModelsCount !== null && data?.trainedModelsCount !== undefined
              ? data.trainedModelsCount
              : null
          }
          unit={data?.trainedModelsCount != null ? 'artifacts' : undefined}
          icon={<Cpu className="h-4 w-4" />}
          sublabel="Registered classifiers ready for comparison"
          tone="amber"
          isLoading={isLoading}
        />
      </div>

      {/* Traffic & Attack Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card
          title="Traffic Distribution"
          subtitle="Benign vs. malicious flow volume across evaluated batches"
          className="lg:col-span-7"
        >
          <TrafficDistributionChart
            data={data?.trafficDistribution ?? []}
            isLoading={isLoading}
          />
        </Card>

        <Card
          title="Attack Categories"
          subtitle="Breakdown by intrusion taxonomy"
          className="lg:col-span-5"
        >
          <AttackCategoriesChart
            data={data?.attackCategories ?? []}
            isLoading={isLoading}
          />
        </Card>
      </div>

      {/* Model Performance Overview & Dataset Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card
          title="Model Performance Overview"
          subtitle="Side-by-side classifier metrics from evaluation artifacts"
          className="lg:col-span-8"
          action={
            <Link
              to="/model-performance"
              className="text-xs font-medium text-[#FF3155] hover:underline whitespace-nowrap"
            >
              View Full Comparison
            </Link>
          }
        >
          <ModelComparisonBarChart
            models={data?.modelOverview ?? []}
            isLoading={isLoading}
          />
        </Card>

        <Card
          title="Dataset Summary"
          subtitle="CIC-IDS-Collection metadata"
          className="lg:col-span-4"
          action={
            <Link
              to="/dataset-analytics"
              className="text-xs font-medium text-[#FF3155] hover:underline whitespace-nowrap"
            >
              Explore Analytics
            </Link>
          }
        >
          {isLoading ? (
            <SkeletonBlock rows={4} />
          ) : data?.datasetSummary ? (
            <dl className="divide-y divide-white/[0.06] text-sm">
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-xs text-[#89838F]">Dataset</dt>
                <dd className="font-mono text-xs text-[#F3F1F5] text-right">
                  {data.datasetSummary.datasetName}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-xs text-[#89838F]">Total Records</dt>
                <dd className="font-mono text-xs text-[#F3F1F5] tabular-nums">
                  {data.datasetSummary.totalRecords != null
                    ? data.datasetSummary.totalRecords.toLocaleString()
                    : 'Unavailable'}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-xs text-[#89838F]">Feature Dimensions</dt>
                <dd className="font-mono text-xs text-[#F3F1F5] tabular-nums">
                  {data.datasetSummary.featureCount != null
                    ? data.datasetSummary.featureCount
                    : 'Unavailable'}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-xs text-[#89838F]">Attack Families</dt>
                <dd className="font-mono text-xs text-[#F3F1F5] tabular-nums">
                  {data.datasetSummary.attackFamiliesCount != null
                    ? data.datasetSummary.attackFamiliesCount
                    : 'Unavailable'}
                </dd>
              </div>
            </dl>
          ) : (
            <EmptyState
              compact
              icon={<Database className="h-5 w-5" />}
              title="Dataset summary unavailable"
              description="Connect your preprocessing metadata to inspect CIC-IDS-Collection record counts and feature dimensions."
              artifactHint="GET /api/overview -> datasetSummary"
            />
          )}
        </Card>
      </div>

      {/* Recent Detection History */}
      <Card
        title="Recent Detection History"
        subtitle="Latest flow evaluations recorded by the inference pipeline"
        action={
          <Link
            to="/threat-investigation"
            className="text-xs font-medium text-[#FF3155] hover:underline whitespace-nowrap"
          >
            Open Threat Workspace
          </Link>
        }
      >
        {isLoading ? (
          <SkeletonBlock rows={4} />
        ) : data?.recentDetections && data.recentDetections.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-[#89838F]">
                  <th className="py-2.5 pr-4 font-medium">Timestamp</th>
                  <th className="py-2.5 pr-4 font-medium">Predicted Class</th>
                  <th className="py-2.5 pr-4 font-medium">Category</th>
                  <th className="py-2.5 pr-4 font-medium">Severity</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Confidence</th>
                  <th className="py-2.5 font-medium text-right">Model</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {data.recentDetections.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3 pr-4 font-mono text-[#89838F] whitespace-nowrap tabular-nums">
                      {new Date(item.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 pr-4 font-medium text-[#F3F1F5] whitespace-nowrap">
                      {item.predictedLabel}
                    </td>
                    <td className="py-3 pr-4 text-[#89838F] whitespace-nowrap">
                      {item.attackCategory}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <SeverityLabel severity={item.severity} />
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-[#F3F1F5] tabular-nums">
                      {(item.confidence * 100).toFixed(2)}%
                    </td>
                    <td className="py-3 text-right font-mono text-[#89838F] whitespace-nowrap">
                      {item.modelName}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            compact
            icon={<ShieldAlert className="h-5 w-5" />}
            title="No detection history recorded yet"
            description="Once live inference requests are processed by the backend, recent threat and benign flow verdicts will appear in this log."
            artifactHint="GET /api/overview -> recentDetections[]"
          />
        )}
      </Card>
    </div>
  );
}
