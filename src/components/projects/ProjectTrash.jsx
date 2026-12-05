import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { differenceInCalendarDays, format } from 'date-fns';
import { vi, enUS } from 'date-fns/locale';
import projectService from '@/services/projectService';
import { Button } from '@/components/ui/Button';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { getApiError } from '@/lib/apiError';
import { Pagination } from '@/components/ui/Pagination';
import { useClientPage } from '@/hooks/usePager';

/**
 * Trash tab of the Projects page: deleted projects the user may restore or
 * delete for good (their own, or any in a workspace they administer). Each is
 * deleted for good automatically 30 days after it was deleted.
 */
export default function ProjectTrash({ workspaceId }) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [forever, setForever] = useState(null); // the project to delete for good
  const locale = i18n.language === 'vi' ? vi : enUS;

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects-trash', workspaceId],
    queryFn: () => projectService.getTrash(workspaceId),
  });

  const { pageItems, pagination } = useClientPage(projects, workspaceId, 10);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['projects-trash'] });
    qc.invalidateQueries({ queryKey: ['projects'] });
  };
  const failed = (error) => toast.error(t('common.error'), { description: getApiError(error) });

  const restore = useMutation({
    mutationFn: (project) => projectService.restoreProject(project.id),
    onSuccess: (_, project) => {
      refresh();
      toast.success(t('project.trash.restored', { name: project.name }));
    },
    onError: failed,
  });

  const remove = useMutation({
    mutationFn: (project) => projectService.deleteProjectForever(project.id, project.name),
    onSuccess: (_, project) => {
      setForever(null);
      refresh();
      toast.success(t('project.trash.deleted', { name: project.name }));
    },
    onError: failed,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-[color:var(--color-ai)] animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-[12px] text-muted-foreground">{t('project.trash.hint')}</p>
      {projects.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Trash2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">{t('project.trash.empty')}</p>
        </div>
      ) : (
        <div className="divide-y divide-border rounded-xl border border-border bg-card">
          {pageItems.map((p) => {
            const daysLeft = Math.max(
              0,
              differenceInCalendarDays(new Date(p.purge_at), new Date())
            );
            return (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-foreground truncate">{p.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {t('project.trash.deleted_on', {
                      date: format(new Date(p.deleted_at), 'dd/MM/yyyy HH:mm', { locale }),
                      name: p.deleted_by_name || '—',
                    })}
                    {' · '}
                    <span className={daysLeft <= 3 ? 'text-[color:var(--color-destructive)]' : ''}>
                      {t('project.trash.days_left', { count: daysLeft })}
                    </span>
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => restore.mutate(p)}
                    disabled={restore.isPending}
                  >
                    <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                    {t('project.trash.restore')}
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => setForever(p)}>
                    <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                    {t('project.trash.delete_forever')}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Pagination {...pagination} />

      <ConfirmDeleteDialog
        isOpen={!!forever}
        onClose={() => setForever(null)}
        onConfirm={() => forever && remove.mutate(forever)}
        title={t('project.trash.delete_forever')}
        description={forever ? t('project.trash.forever_body', { name: forever.name }) : ''}
        confirmWord={forever?.name || ''}
        isDeleting={remove.isPending}
      />
    </div>
  );
}
