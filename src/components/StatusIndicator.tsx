import { AlertTriangle, CheckCircle2, Info, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { ThreatSeverity, TrafficVerdict } from '../types';

interface SeverityLabelProps {
  severity: ThreatSeverity;
}

const SEVERITY_CONFIG: Record<
  ThreatSeverity,
  { colorClass: string; icon: typeof AlertTriangle; label: string }
> = {
  Critical: {
    colorClass: 'text-[#FF3155]',
    icon: ShieldAlert,
    label: 'Critical',
  },
  High: {
    colorClass: 'text-[#C8203B]',
    icon: AlertTriangle,
    label: 'High',
  },
  Medium: {
    colorClass: 'text-[#F4B544]',
    icon: AlertTriangle,
    label: 'Medium',
  },
  Low: {
    colorClass: 'text-[#27D69B]',
    icon: Info,
    label: 'Low',
  },
};

export function SeverityLabel({ severity }: SeverityLabelProps) {
  const cfg = SEVERITY_CONFIG[severity];
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cfg.colorClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function VerdictIndicator({ verdict }: { verdict: TrafficVerdict }) {
  if (verdict === 'Attack') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF3155] whitespace-nowrap">
        <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Attack Detected</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#27D69B] whitespace-nowrap">
      <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Benign Traffic</span>
    </span>
  );
}

export function ConnectionIndicator({
  connected,
  modelLoaded,
  isChecking = false,
  modelCount,
}: {
  connected: boolean;
  modelLoaded: boolean;
  isChecking?: boolean;
  modelCount?: number;
}) {
  if (isChecking) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#89838F] whitespace-nowrap">
        <span className="h-2 w-2 rounded-full bg-[#F4B544] animate-pulse shrink-0" aria-hidden="true" />
        <span>Checking Backend...</span>
      </span>
    );
  }

  if (connected && modelLoaded) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#27D69B] whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Backend &amp; ML Ready{modelCount && modelCount > 0 ? ` (${modelCount})` : ''}
        </span>
      </span>
    );
  }

  if (connected && !modelLoaded) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F4B544] whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Backend Online · Models Missing</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FF3155] whitespace-nowrap">
      <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Backend Disconnected</span>
    </span>
  );
}
