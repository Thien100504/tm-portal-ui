import { useTranslation } from 'react-i18next';

/** The key under a Gantt: planned bar, actual bar, finished late, overdue. */
export default function PlanActualLegend({ className = '' }) {
  const { t } = useTranslation();
  const items = [
    { key: 'plan', swatch: 'h-2.5 w-5 rounded-sm bg-muted-foreground/30' },
    { key: 'actual', swatch: 'h-1 w-5 rounded-full bg-[color:var(--color-success)]' },
    { key: 'late', swatch: 'h-1 w-5 rounded-full bg-[color:var(--color-destructive)]' },
    { key: 'overdue', swatch: 'h-1 w-5 rounded-full bg-[color:var(--color-warning)]' },
  ];
  return (
    <div
      className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-normal normal-case tracking-normal text-muted-foreground ${className}`}
    >
      {items.map(({ key, swatch }) => (
        <span key={key} className="flex items-center gap-1.5">
          <span className={swatch} />
          {t(`planActual.legend.${key}`)}
        </span>
      ))}
    </div>
  );
}
