import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import { AlertTriangle } from 'lucide-react';

import projectService from '@/services/projectService';
import { afterProjectEnd } from '@/lib/projectDates';

/**
 * A note under a deadline that falls after the project's end date. Allowed
 * (plans move), but said, so one of the two dates gets fixed.
 */
export default function AfterProjectEndHint({ projectId, deadline }) {
  const { t } = useTranslation();
  // the same query (and cache) as the project pages
  const { data: project } = useQuery({
    queryKey: ['projects', projectId],
    queryFn: () => projectService.getProject(projectId),
    enabled: !!projectId && !!deadline,
    staleTime: 60_000,
  });
  if (!afterProjectEnd(deadline, project?.end_date)) return null;
  return (
    <p
      role="status"
      className="mt-1 flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400"
    >
      <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
      {t('taskDetail.after_project_end', {
        date: format(new Date(project.end_date), 'dd/MM/yyyy'),
      })}
    </p>
  );
}
