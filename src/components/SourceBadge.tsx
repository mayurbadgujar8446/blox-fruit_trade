import type { DataSource } from '@/lib/types';

const CONFIG: Record<DataSource, { label: string; dot: string; border: string; bg: string }> = {
  live: {
    label: 'Live Proxy',
    dot: '#90A463',
    border: 'rgba(144, 164, 99, 0.65)',
    bg: 'rgba(144, 164, 99, 0.18)',
  },
  cache: {
    label: 'Cached',
    dot: '#A1991C',
    border: 'rgba(161, 153, 28, 0.65)',
    bg: 'rgba(161, 153, 28, 0.18)',
  },
  manual: {
    label: 'Admin Override',
    dot: '#C49884',
    border: 'rgba(196, 152, 132, 0.65)',
    bg: 'rgba(196, 152, 132, 0.22)',
  },
  fallback: {
    label: 'Fallback Snapshot',
    dot: '#7C3424',
    border: 'rgba(124, 52, 36, 0.72)',
    bg: 'rgba(124, 52, 36, 0.18)',
  },
};

export function SourceBadge({ source, title }: { source: DataSource; title?: string }) {
  const c = CONFIG[source];
  return (
    <span
      title={title}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium tracking-wide border text-ink"
      style={{ borderColor: c.border, backgroundColor: c.bg }}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${source === 'live' ? 'animate-pulse' : ''}`}
        style={{ backgroundColor: c.dot }}
      />
      {c.label}
    </span>
  );
}
