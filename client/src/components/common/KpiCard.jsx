import GlassEdge from './GlassEdge.jsx';

const TONE_MAP = {
  emerald: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/15',
  amber: 'text-amber-600 dark:text-amber-400 bg-amber-500/15',
  sky: 'text-sky-600 dark:text-sky-400 bg-sky-500/15',
  rose: 'text-rose-600 dark:text-rose-400 bg-rose-500/15',
};

export default function KpiCard({ title, value, subtitle, icon: Icon, tone = 'emerald' }) {
  const toneClasses = TONE_MAP[tone] || TONE_MAP.emerald;

  return (
    <div className="glass-card relative isolate overflow-hidden rounded-2xl p-4 transition-transform duration-200 hover:-translate-y-0.5">
      <GlassEdge diagonal />
      <span aria-hidden="true" className="glass-grain pointer-events-none absolute inset-0 opacity-10" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-600 dark:text-slate-400">
            {title}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums truncate">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              {subtitle}
            </p>
          )}
        </div>
        {Icon && (
          <div className={`shrink-0 rounded-xl p-2.5 ${toneClasses}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>
    </div>
  );
}
