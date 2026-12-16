import type { ReactNode } from 'react';
import { SkeletonBlock } from './SkeletonBlock';

interface MetricTileProps {
  label: string;
  value: string | number | null;
  unit?: string;
  icon: ReactNode;
  sublabel: string;
  tone?: 'neutral' | 'crimson' | 'safe' | 'amber';
  isLoading?: boolean;
}

const TONE_ICON_STYLES: Record<NonNullable<MetricTileProps['tone']>, string> = {
  neutral: 'text-[#F3F1F5] bg-[#1F1A26] border-[#2E2638]',
  crimson: 'text-[#FF3155] bg-[#C8203B]/15 border-[#C8203B]/35',
  safe: 'text-[#27D69B] bg-[#27D69B]/10 border-[#27D69B]/30',
  amber: 'text-[#F4B544] bg-[#F4B544]/10 border-[#F4B544]/30',
};

export function MetricTile({
  label,
  value,
  unit,
  icon,
  sublabel,
  tone = 'neutral',
  isLoading = false,
}: MetricTileProps) {
  const isAvailable = value !== null && value !== undefined;

  return (
    <div className="bg-[#17131B] border border-[#261E2D] rounded-xl p-5 transition-colors duration-200 hover:border-[#392B43]">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-[#89838F]">{label}</span>
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${TONE_ICON_STYLES[tone]}`}
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>

      {isLoading ? (
        <div className="mt-3 space-y-2">
          <SkeletonBlock className="h-8 w-28" />
          <SkeletonBlock className="h-3.5 w-40" />
        </div>
      ) : (
        <>
          <div className="mt-3 flex items-baseline gap-1.5 min-w-0">
            <span
              className={`font-mono font-semibold tracking-tight tabular-nums truncate ${
                isAvailable ? 'text-2xl text-[#F3F1F5]' : 'text-lg text-[#89838F]'
              }`}
            >
              {isAvailable ? value : 'Unavailable'}
            </span>
            {isAvailable && unit && (
              <span className="text-xs font-mono text-[#89838F] shrink-0">{unit}</span>
            )}
          </div>
          <p className="mt-1.5 text-xs text-[#89838F]">{sublabel}</p>
        </>
      )}
    </div>
  );
}
