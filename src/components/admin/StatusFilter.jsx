import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/Badge';

/** One-of filter buttons (all / active / archived by default). */
export function StatusFilter({ value, onChange, options = ['all', 'active', 'archived'] }) {
  const { t } = useTranslation();
  return (
    <div role="radiogroup" className="flex rounded-lg border border-border p-0.5 text-[11px]">
      {options.map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`px-3 py-1 rounded-md transition-colors ${
            value === v
              ? 'bg-[color:var(--color-ai)]/15 text-[color:var(--color-ai)] font-semibold'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {t(`admin.filter_${v}`)}
        </button>
      ))}
    </div>
  );
}

export function ProjectStatus({ status }) {
  const { t } = useTranslation();
  return status === 'archived' ? (
    <Badge variant="secondary" className="text-[9px]">
      {t('workspaces.archived_badge')}
    </Badge>
  ) : (
    <Badge variant="outline" className="text-[9px] text-[color:var(--color-success)]">
      {t('admin.filter_active')}
    </Badge>
  );
}
