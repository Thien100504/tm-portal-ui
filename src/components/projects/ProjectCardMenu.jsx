import { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Archive, Loader2, MoreHorizontal, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import projectService from '@/services/projectService';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { getApiError } from '@/lib/apiError';

function Item({ icon: Icon, label, onClick, danger = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[12px] transition-colors hover:bg-muted ${
        danger ? 'text-[color:var(--color-destructive)]' : 'text-foreground'
      }`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      {label}
    </button>
  );
}

/**
 * "⋮" on a project card: archive / restore it, or move it to the trash. The API
 * checks the rights (archiving: owner or Project Manager; trash: owner or a
 * workspace admin) and its refusal is shown as a toast.
 */
export default function ProjectCardMenu({ project }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [confirmTrash, setConfirmTrash] = useState(false);
  const archived = project.status === 'archived';

  const done = (message) => {
    qc.invalidateQueries({ queryKey: ['projects'] });
    qc.invalidateQueries({ queryKey: ['project', project.id] });
    qc.invalidateQueries({ queryKey: ['projects-trash'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
    toast.success(message);
  };
  const failed = (error) => toast.error(t('common.error'), { description: getApiError(error) });

  const archive = useMutation({
    mutationFn: () =>
      archived
        ? projectService.unarchiveProject(project.id)
        : projectService.archiveProject(project.id),
    onSuccess: () => done(archived ? t('project.archive.restored') : t('project.archive.done')),
    onError: failed,
  });

  const trash = useMutation({
    mutationFn: () => projectService.deleteProject(project.id),
    onSuccess: () => {
      setConfirmTrash(false);
      done(t('project.trash.moved', { name: project.name }));
    },
    onError: failed,
  });

  return (
    <>
      <DropdownMenu
        align="right"
        trigger={
          <button
            type="button"
            aria-label={t('project.menu.label', { name: project.name })}
            className="w-7 h-7 -mr-1 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            {archive.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <MoreHorizontal className="w-4 h-4" />
            )}
          </button>
        }
        content={({ close }) => (
          <div className="w-48 p-1">
            <Item
              icon={archived ? RotateCcw : Archive}
              label={archived ? t('project.archive.restore') : t('project.archive.action')}
              onClick={() => {
                close();
                archive.mutate();
              }}
            />
            <Item
              icon={Trash2}
              label={t('project.trash.action')}
              danger
              onClick={() => {
                close();
                setConfirmTrash(true);
              }}
            />
          </div>
        )}
      />

      <AnimatePresence>
        {confirmTrash && (
          <Modal
            title={t('project.trash.confirm_title')}
            onClose={() => setConfirmTrash(false)}
            footer={
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={() => setConfirmTrash(false)}>
                  {t('common.cancel')}
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => trash.mutate()}
                  disabled={trash.isPending}
                >
                  {trash.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  {t('project.trash.action')}
                </Button>
              </div>
            }
          >
            <p className="px-5 py-4 text-[13px] text-foreground leading-relaxed">
              {t('project.trash.confirm_body', { name: project.name })}
            </p>
          </Modal>
        )}
      </AnimatePresence>
    </>
  );
}
