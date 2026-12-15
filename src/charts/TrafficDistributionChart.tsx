import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { SkeletonBlock } from '../components/SkeletonBlock';
import type { TrafficDistributionPoint } from '../types';
import { ChartTooltip } from './ChartTooltip';

interface TrafficDistributionChartProps {
  data: TrafficDistributionPoint[];
  isLoading?: boolean;
}

export function TrafficDistributionChart({ data, isLoading = false }: TrafficDistributionChartProps) {
  if (isLoading) {
    return <SkeletonBlock className="h-64 w-full" />;
  }

  if (!data || data.length === 0) {
    return (
      <EmptyState
        compact
        icon={<Activity className="h-5 w-5" />}
        title="Traffic distribution unavailable"
        description="Flow-level benign and malicious volume timelines will render here once inference telemetry or evaluation logs are connected."
        artifactHint="GET /api/overview -> trafficDistribution[]"
      />
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="benignGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#27D69B" stopOpacity={0.32} />
              <stop offset="95%" stopColor="#27D69B" stopOpacity={0.0} />
            </linearGradient>
            <linearGradient id="attackGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#FF3155" stopOpacity={0.38} />
              <stop offset="95%" stopColor="#FF3155" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fill: '#89838F', fontSize: 11 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: '#89838F', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<ChartTooltip />} />
          <Legend wrapperStyle={{ fontSize: 12, color: '#89838F', paddingTop: 8 }} />
          <Area
            type="monotone"
            dataKey="benign"
            name="Benign"
            stroke="#27D69B"
            strokeWidth={2}
            fill="url(#benignGrad)"
          />
          <Area
            type="monotone"
            dataKey="attack"
            name="Attack"
            stroke="#FF3155"
            strokeWidth={2}
            fill="url(#attackGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
