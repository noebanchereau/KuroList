import React from 'react';
import { BellRing, Clock, Sparkles } from 'lucide-react';

export default function NewsBadge({ alert, compact = false }) {
  if (!alert) return null;

  const styles = {
    episode_aired: {
      className: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35',
      Icon: BellRing,
    },
    episode_upcoming: {
      className: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/35',
      Icon: Clock,
    },
    sequel_available: {
      className: 'bg-neon-violet/25 text-purple-200 border-purple-400/40',
      Icon: Sparkles,
    },
    sequel_announced: {
      className: 'bg-amber-500/20 text-amber-200 border-amber-400/35',
      Icon: Sparkles,
    },
  };

  const cfg = styles[alert.type] || styles.sequel_announced;
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-semibold backdrop-blur-md ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
      } ${cfg.className}`}
    >
      <Icon className={compact ? 'h-2.5 w-2.5 shrink-0' : 'h-3 w-3 shrink-0'} />
      <span className="truncate">{alert.badge}</span>
    </span>
  );
}
