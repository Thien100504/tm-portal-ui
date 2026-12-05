import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/Badge';
import { SegmentedControl } from '@/components/ui/SegmentedControl';

/** All / active / archived (or other) filter of the admin lists. */
export function StatusFilter({ value, onChange, options = ['all', 'active', 'archived'] }) {
  const { t } = useTranslation();
  return (
    <SegmentedControl
      label={t('admin.status_filter')}
      value={value}
      onChange={onChange}
      options={options.map((v) => ({ value: v, label: t(`admin.filter_${v}`) }))}
    />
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
