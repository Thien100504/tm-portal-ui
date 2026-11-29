import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Tag } from 'lucide-react';
import { Tooltip } from '@/components/ui/Tooltip';
import systemService from '@/services/systemService';

/**
 * The running version of the app, e.g. "Phiên bản v1.0.16" (the web app's
 * release). Hover shows the web and API versions; a release may change only one.
 */
export default function VersionBadge() {
  const { t } = useTranslation();
  const { data: api } = useQuery({
    queryKey: ['api-version'],
    queryFn: systemService.getApiVersion,
    staleTime: 5 * 60_000,
  });
  const ui = import.meta.env.VITE_APP_VERSION || 'dev';
  return (
    <Tooltip content={t('common.version_tooltip', { ui, api: api || '…' })} position="bottom">
      <span className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
        <Tag className="w-3 h-3" />
        {t('common.version_label', { version: ui })}
      </span>
    </Tooltip>
  );
}
