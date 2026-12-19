import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BrainCircuit } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { SkeletonBlock } from '../components/SkeletonBlock';
import type { GlobalFeatureImportanceItem, LocalFeatureContribution } from '../types';
import { ChartTooltip } from './ChartTooltip';

export function GlobalFeatureImportanceChart({
  data,
  isLoading = false,
  seriesName = 'Importance',
  barColor = '#C8203B',
  emptyTitle = 'Global feature importance not loaded',
  emptyDescription = 'Feature importance scores across the trained classifier will appear here once XAI artifacts are connected.',
  decimals = 2,
}: {
  data: GlobalFeatureImportanceItem[];
  isLoading?: boolean;
  seriesName?: string;
  barColor?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  decimals?: number;
}) {
  if (isLoading) {
    return <SkeletonBlock className="h-80 w-full" />;
  }

  if (!data || data.length === 0) {
    return (
      <EmptyState
        compact
        icon={<BrainCircuit className="h-5 w-5" />}
        title={emptyTitle}
        description={emptyDescription}
        artifactHint="GET /api/xai/global -> globalImportance[]"
      />
    );
  }

  const topItems = data.slice(0, 15);

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={topItems} layout="vertical" margin={{ top: 4, right: 16, left: 20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
          <XAxis
            type="number"
            tick={{ fill: '#89838F', fontSize: 11 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="featureLabel"
            width={160}
            tick={{ fill: '#F3F1F5', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            content={
              <ChartTooltip
                valueFormatter={(v) => (typeof v === 'number' ? v.toFixed(decimals) : String(v))}
              />
            }
            cursor={{ fill: 'rgba(255, 49, 85, 0.08)' }}
          />
          <Bar
            dataKey="meanAbsShap"
            name={seriesName}
            fill={barColor}
            radius={[0, 4, 4, 0]}
            maxBarSize={18}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LocalContributionChart({
  contributions,
  isLoading = false,
  emptyTitle = 'No local explanation available',
  emptyDescription = 'Run a prediction or connect SHAP local explanation outputs to inspect how individual features pushed the verdict.',
}: {
  contributions: LocalFeatureContribution[] | undefined | null;
  isLoading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (isLoading) {
    return <SkeletonBlock className="h-64 w-full" />;
  }

  if (!contributions || contributions.length === 0) {
    return (
      <EmptyState
        compact
        icon={<BrainCircuit className="h-5 w-5" />}
        title={emptyTitle}
        description={emptyDescription}
        artifactHint="topContributions[]"
      />
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={contributions} layout="vertical" margin={{ top: 4, right: 16, left: 20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
          <XAxis
            type="number"
            tick={{ fill: '#89838F', fontSize: 11 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="featureLabel"
            width={145}
            tick={{ fill: '#F3F1F5', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <ReferenceLine x={0} stroke="rgba(255,255,255,0.22)" />
          <Tooltip
            content={
              <ChartTooltip
                valueFormatter={(v) =>
                  typeof v === 'number' ? `${v >= 0 ? '+' : ''}${v.toFixed(4)}` : String(v)
                }
              />
            }
          />
          <Bar dataKey="shapValue" name="SHAP Impact" radius={[0, 4, 4, 0]} maxBarSize={18}>
            {contributions.map((entry, idx) => (
              <Cell
                key={entry.featureKey ?? idx}
                fill={entry.shapValue >= 0 ? '#FF3155' : '#27D69B'}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
