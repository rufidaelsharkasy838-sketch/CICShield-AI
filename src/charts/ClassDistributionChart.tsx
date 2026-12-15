import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Database } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { SkeletonBlock } from '../components/SkeletonBlock';
import type { ClassDistributionItem, FeatureDistributionBin } from '../types';
import { ChartTooltip } from './ChartTooltip';

export function ClassDistributionChart({
  data,
  isLoading = false,
}: {
  data: ClassDistributionItem[];
  isLoading?: boolean;
}) {
  if (isLoading) {
    return <SkeletonBlock className="h-64 w-full" />;
  }

  if (!data || data.length === 0) {
    return (
      <EmptyState
        compact
        icon={<Database className="h-5 w-5" />}
        title="Class distribution unavailable"
        description="Record counts across Benign and intrusion classes will render here once CIC-IDS-Collection dataset statistics are connected."
        artifactHint="GET /api/dataset/analytics -> classDistribution[]"
      />
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: '#F3F1F5', fontSize: 11 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: '#89838F', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
          <Bar dataKey="count" name="Records" radius={[4, 4, 0, 0]} maxBarSize={38}>
            {data.map((item, idx) => (
              <Cell key={item.label ?? idx} fill={item.isBenign ? '#27D69B' : '#C8203B'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function FeatureHistogramChart({
  bins,
  isLoading = false,
}: {
  bins: FeatureDistributionBin[];
  isLoading?: boolean;
}) {
  if (isLoading) {
    return <SkeletonBlock className="h-64 w-full" />;
  }

  if (!bins || bins.length === 0) {
    return (
      <EmptyState
        compact
        icon={<Database className="h-5 w-5" />}
        title="Feature distribution unavailable"
        description="Select a feature once dataset analytics are loaded to inspect Benign vs. Attack histogram density."
        artifactHint="GET /api/dataset/analytics -> featureDistributions[]"
      />
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={bins} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis
            dataKey="binLabel"
            tick={{ fill: '#89838F', fontSize: 11 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: '#89838F', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
          <Legend wrapperStyle={{ fontSize: 12, color: '#89838F', paddingTop: 8 }} />
          <Bar dataKey="benignCount" name="Benign" fill="#27D69B" radius={[3, 3, 0, 0]} />
          <Bar dataKey="attackCount" name="Attack" fill="#FF3155" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
