import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ShieldAlert } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { SkeletonBlock } from '../components/SkeletonBlock';
import type { AttackCategoryPoint } from '../types';
import { ChartTooltip } from './ChartTooltip';

interface AttackCategoriesChartProps {
  data: AttackCategoryPoint[];
  isLoading?: boolean;
  emptyHint?: string;
}

export function AttackCategoriesChart({
  data,
  isLoading = false,
  emptyHint = 'GET /api/overview -> attackCategories[]',
}: AttackCategoriesChartProps) {
  if (isLoading) {
    return <SkeletonBlock className="h-64 w-full" />;
  }

  if (!data || data.length === 0) {
    return (
      <EmptyState
        compact
        icon={<ShieldAlert className="h-5 w-5" />}
        title="No attack category breakdown yet"
        description="Detected intrusion families (e.g., DDoS, DoS, PortScan, Brute Force, Botnet) will appear once dataset or model outputs are loaded."
        artifactHint={emptyHint}
      />
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
          <XAxis
            type="number"
            tick={{ fill: '#89838F', fontSize: 11 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="category"
            width={110}
            tick={{ fill: '#F3F1F5', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255, 49, 85, 0.08)' }} />
          <Bar dataKey="count" name="Flows" fill="#C8203B" radius={[0, 4, 4, 0]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
