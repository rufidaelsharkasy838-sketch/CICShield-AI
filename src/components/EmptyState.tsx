import type { ReactNode } from 'react';
import { FileQuestion } from 'lucide-react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  artifactHint?: string;
  action?: ReactNode;
  compact?: boolean;
}

export function EmptyState({
  icon,
  title,
  description,
  artifactHint,
  action,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center rounded-lg border border-dashed border-[#2F2538] bg-[#111019]/70 ${
        compact ? 'px-4 py-7' : 'px-6 py-12'
      }`}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#17131B] border border-[#2D2335] text-[#C8203B] mb-3.5">
        {icon ?? <FileQuestion className="h-5 w-5" aria-hidden="true" />}
      </div>
      <h3 className="text-sm font-semibold text-[#F3F1F5]">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs text-[#89838F] leading-relaxed">{description}</p>
      {artifactHint && (
        <p className="mt-3 font-mono text-[11px] text-[#89838F]/90 bg-[#0B0B10] border border-white/[0.06] rounded-md px-2.5 py-1">
          {artifactHint}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
