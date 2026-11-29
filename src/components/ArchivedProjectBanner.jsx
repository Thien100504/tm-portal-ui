import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Archive, Loader2, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import projectService from '@/services/projectService';
import { Button } from '@/components/ui/Button';
import { getApiError } from '@/lib/apiError';

/**
 * Above every page of an archived project: it can only be viewed (the API
 * refuses changes), and the owner or a Project Manager can restore it here.
 */
export default function ArchivedProjectBanner({ projectId }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectService.getProject(projectId),
    enabled: !!projectId,
    staleTime: 30_000,
  });

  const restore = useMutation({
    mutationFn: () => projectService.unarchiveProject(projectId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', projectId] });
      qc.invalidateQueries({ queryKey: ['projects'] });
      toast.success(t('project.archive.restored'));
    },
    onError: (error) => toast.error(t('common.error'), { description: getApiError(error) }),
  });

  if (project?.status !== 'archived') return null;

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/50 px-4 py-2.5">
      <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
        <Archive className="w-4 h-4 shrink-0" />
        {t('project.archive.banner')}
      </p>
      <Button
        size="sm"
        variant="outline"
        onClick={() => restore.mutate()}
        disabled={restore.isPending}
      >
        {restore.isPending ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
        ) : (
          <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
        )}
        {t('project.archive.restore')}
      </Button>
    </div>
  );
}
