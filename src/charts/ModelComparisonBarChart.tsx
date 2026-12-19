import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { SkeletonBlock } from '../components/SkeletonBlock';
import type { ModelMetrics } from '../types';
import { ChartTooltip } from './ChartTooltip';

interface ModelComparisonBarChartProps {
  models: ModelMetrics[];
  isLoading?: boolean;
}

export function ModelComparisonBarChart({ models, isLoading = false }: ModelComparisonBarChartProps) {
  if (isLoading) {
    return <SkeletonBlock className="h-72 w-full" />;
  }

  if (!models || models.length === 0) {
    return (
      <EmptyState
        compact
        icon={<BarChart3 className="h-5 w-5" />}
        title="Model benchmark metrics unavailable"
        description="Accuracy, precision, recall, F1-score, and ROC-AUC comparisons will render after importing Kaggle evaluation results."
        artifactHint="GET /api/models/performance -> models[]"
      />
    );
  }

  const chartData = models.map((m) => ({
    name: m.modelName,
    accuracy: Number((m.accuracy * 100).toFixed(2)),
    precision: Number((m.precision * 100).toFixed(2)),
    recall: Number((m.recall * 100).toFixed(2)),
    f1Score: Number((m.f1Score * 100).toFixed(2)),
    rocAuc: m.rocAuc != null ? Number((m.rocAuc * 100).toFixed(2)) : null,
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fill: '#F3F1F5', fontSize: 11 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fill: '#89838F', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            unit="%"
          />
          <Tooltip
            content={
              <ChartTooltip valueFormatter={(val) => `${val}%`} />
            }
            cursor={{ fill: 'rgba(255,255,255,0.03)' }}
          />
          <Legend wrapperStyle={{ fontSize: 12, color: '#89838F', paddingTop: 8 }} />
          <Bar dataKey="accuracy" name="Accuracy" fill="#F3F1F5" radius={[3, 3, 0, 0]} />
          <Bar dataKey="precision" name="Precision" fill="#27D69B" radius={[3, 3, 0, 0]} />
          <Bar dataKey="recall" name="Recall" fill="#F4B544" radius={[3, 3, 0, 0]} />
          <Bar dataKey="f1Score" name="F1-Score" fill="#C8203B" radius={[3, 3, 0, 0]} />
          <Bar dataKey="rocAuc" name="ROC-AUC" fill="#FF3155" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
