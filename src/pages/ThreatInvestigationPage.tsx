import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import { LocalContributionChart } from '../charts/FeatureImportanceChart';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { SkeletonBlock } from '../components/SkeletonBlock';
import { SeverityLabel } from '../components/StatusIndicator';
import { useApiQuery } from '../hooks/useApiQuery';
import { useBackendStatus } from '../hooks/useBackendStatus';
import { cicshieldApi } from '../services/cicshieldApi';
import type { ThreatSeverity } from '../types';

const SEVERITY_FILTERS: Array<'All' | ThreatSeverity> = ['All', 'Critical', 'High', 'Medium', 'Low'];

export function ThreatInvestigationPage() {
  const { status } = useBackendStatus();
  const { data, isLoading, refetch } = useApiQuery(
    () => cicshieldApi.getThreats(),
    [status.baseUrl, status.connected, status.modelLoaded, status.checkedAt]
  );

  const records = data ?? [];
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [severityFilter, setSeverityFilter] = useState<'All' | ThreatSeverity>('All');
  const [selectedThreatId, setSelectedThreatId] = useState<string>('');

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      const matchesSev = severityFilter === 'All' || rec.severity === severityFilter;
      const matchesQ =
        q.length === 0 ||
        rec.predictedLabel.toLowerCase().includes(q) ||
        rec.attackCategory.toLowerCase().includes(q) ||
        rec.id.toLowerCase().includes(q) ||
        (rec.sourceDescriptor ?? '').toLowerCase().includes(q);
      return matchesSev && matchesQ;
    });
  }, [records, searchQuery, severityFilter]);

  useEffect(() => {
    if (
      filteredRecords.length > 0 &&
      !filteredRecords.some((r) => r.id === selectedThreatId)
    ) {
      setSelectedThreatId(filteredRecords[0].id);
    }
  }, [filteredRecords, selectedThreatId]);

  const selectedThreat =
    filteredRecords.find((r) => r.id === selectedThreatId) ?? null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-white/[0.06]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F1F5]">
            Threat Investigation Workspace
          </h1>
          <p className="mt-1 text-sm text-[#89838F] max-w-2xl">
            Triage classified intrusion events, inspect severity ratings, and review feature-level evidence from live detections.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isLoading}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-lg bg-[#17131B] border border-[#27202E] px-3.5 py-2 text-xs font-medium text-[#F3F1F5] hover:border-[#3D3048] transition-colors whitespace-nowrap disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#89838F] ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Incidents</span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#89838F]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by threat ID, attack class, or category..."
            aria-label="Search detected threats"
            className="w-full rounded-lg bg-[#17131B] border border-[#271F2E] pl-9 pr-3 py-2 text-xs text-[#F3F1F5] placeholder:text-[#89838F]/70 focus:outline-none focus:border-[#C8203B]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {SEVERITY_FILTERS.map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverityFilter(sev)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                severityFilter === sev
                  ? 'bg-[#C8203B] border-[#FF3155] text-white'
                  : 'bg-[#17131B] border-[#271F2E] text-[#89838F] hover:text-[#F3F1F5]'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>
      </div>

      {/* Detection History + Investigation Detail Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Detection History */}
        <Card
          title="Detection History"
          subtitle={`${filteredRecords.length} incident record(s)`}
          className="xl:col-span-7"
        >
          {isLoading ? (
            <SkeletonBlock rows={6} />
          ) : filteredRecords.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[#89838F]">
                    <th className="py-2.5 pr-4 font-medium">Incident ID</th>
                    <th className="py-2.5 pr-4 font-medium">Attack Class</th>
                    <th className="py-2.5 pr-4 font-medium">Severity</th>
                    <th className="py-2.5 pr-4 font-medium text-right">Confidence</th>
                    <th className="py-2.5 font-medium text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {filteredRecords.map((rec) => {
                    const active = rec.id === selectedThreat?.id;
                    return (
                      <tr
                        key={rec.id}
                        onClick={() => setSelectedThreatId(rec.id)}
                        className={`cursor-pointer transition-colors ${
                          active ? 'bg-[#C8203B]/15' : 'hover:bg-white/[0.02]'
                        }`}
                      >
                        <td className="py-3 pr-4 font-mono text-[#F3F1F5] whitespace-nowrap">
                          {rec.id}
                        </td>
                        <td className="py-3 pr-4 font-medium text-[#F3F1F5] whitespace-nowrap">
                          {rec.predictedLabel}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <SeverityLabel severity={rec.severity} />
                        </td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#F3F1F5]">
                          {(rec.confidence * 100).toFixed(2)}%
                        </td>
                        <td className="py-3 text-right font-mono tabular-nums text-[#89838F] whitespace-nowrap">
                          {new Date(rec.timestamp).toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={<ShieldCheck className="h-5 w-5" />}
              title="No threat incidents recorded yet"
              description="No synthetic incidents are invented. Detected network anomalies and attack classifications logged by the FastAPI service will populate this workspace."
              artifactHint="GET /api/threats -> ThreatRecord[]"
            />
          )}
        </Card>

        {/* Investigation Detail Panel */}
        <div className="xl:col-span-5 space-y-5">
          <Card
            title="Investigation Detail Panel"
            subtitle={
              selectedThreat
                ? `Inspecting incident ${selectedThreat.id}`
                : 'Select a detection event to review evidence'
            }
          >
            {isLoading ? (
              <SkeletonBlock rows={5} />
            ) : selectedThreat ? (
              <div className="space-y-5">
                <div className="rounded-lg bg-[#111019] border border-white/[0.06] p-4 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#89838F]">{selectedThreat.attackCategory}</p>
                    <h3 className="mt-0.5 text-lg font-bold text-[#F3F1F5]">
                      {selectedThreat.predictedLabel}
                    </h3>
                  </div>
                  <SeverityLabel severity={selectedThreat.severity} />
                </div>

                <dl className="divide-y divide-white/[0.06] text-xs">
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <dt className="text-[#89838F]">Classifier Confidence</dt>
                    <dd className="font-mono text-[#F3F1F5] tabular-nums">
                      {(selectedThreat.confidence * 100).toFixed(2)}%
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <dt className="text-[#89838F]">Model Used</dt>
                    <dd className="font-mono text-[#F3F1F5]">{selectedThreat.modelName}</dd>
                  </div>
                  {selectedThreat.protocol && (
                    <div className="py-2.5 flex items-center justify-between gap-3">
                      <dt className="text-[#89838F]">Protocol / Port</dt>
                      <dd className="font-mono text-[#F3F1F5]">
                        {selectedThreat.protocol}
                        {selectedThreat.destinationPort != null
                          ? ` : ${selectedThreat.destinationPort}`
                          : ''}
                      </dd>
                    </div>
                  )}
                  {selectedThreat.sourceDescriptor && (
                    <div className="py-2.5 flex items-center justify-between gap-3">
                      <dt className="text-[#89838F]">Flow Descriptor</dt>
                      <dd className="font-mono text-[#F3F1F5]">{selectedThreat.sourceDescriptor}</dd>
                    </div>
                  )}
                </dl>

                <div className="rounded-lg bg-[#111019] border border-white/[0.06] p-3.5">
                  <p className="text-xs font-medium text-[#F3F1F5] mb-1">
                    Explanation & Context
                  </p>
                  <p className="text-xs text-[#89838F] leading-relaxed">
                    {selectedThreat.explanation ??
                      'No textual explanation attached to this threat record.'}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#F3F1F5] mb-2">
                    Contributing Features
                  </p>
                  <LocalContributionChart
                    contributions={selectedThreat.topContributions}
                    emptyTitle="No local SHAP breakdown attached"
                    emptyDescription="Attach topContributions[] in the threat record payload to visualize feature impact."
                  />
                </div>
              </div>
            ) : (
              <EmptyState
                compact
                icon={<ShieldAlert className="h-5 w-5" />}
                title="Awaiting threat record selection"
                description="Attack classification metadata, severity context, and SHAP feature explanations will appear here once threat records are available."
              />
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
