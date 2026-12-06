import { Save, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import projectService from '@/services/projectService';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import MethodologyPicker from '@/components/MethodologyPicker';
import TelegramConnect from '@/components/TelegramConnect';
import { docsUrl } from '@/lib/docs';
import { isFeatureOn, useProjectWorkspace } from '@/hooks/useProjectWorkspace';
import { endsBeforeStart } from '@/lib/projectDates';

export default function EditProjectModal({ project, onClose }) {
  const qc = useQueryClient();
  const { t, i18n } = useTranslation();
  const { workspace } = useProjectWorkspace(project?.id);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      name: project?.name || '',
      description: project?.description || '',
      start_date: project?.start_date || '',
      end_date: project?.end_date || '',
      telegram_chat_id: project?.telegram_chat_id || '',
      status: project?.status || 'active',
      methodology: project?.methodology || 'kanban',
    },
  });

  const mutation = useMutation({
    mutationFn: (data) => projectService.updateProject(project.id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['projects', project.id] });
      // the sidebar, board and Waterfall page read the methodology from here
      qc.invalidateQueries({ queryKey: ['project', project.id] });
      qc.invalidateQueries({ queryKey: ['phases', project.id] });
      onClose();
    },
    onError: (err) => toast.error(err.translatedMessage || t('common.error')),
  });

  return (
    <Modal
      title={t('project.edit_title')}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            form="edit-project-form"
            disabled={isSubmitting || mutation.isPending}
            size="sm"
          >
            {mutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            {t('common.save')}
          </Button>
        </div>
      }
    >
      <form
        id="edit-project-form"
        onSubmit={handleSubmit((data) => mutation.mutate(data))}
        className="p-5 flex flex-col gap-4"
      >
        <div>
          <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
            {t('project.name')} <span className="text-destructive">*</span>
          </label>
          <input
            {...register('name', { required: t('common.required_fields') })}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-[color:var(--color-ai)] focus:ring-1 focus:ring-[color:var(--color-ai)] transition-all"
            autoFocus
          />
          {errors.name && (
            <p className="text-xs text-[color:var(--color-destructive)] mt-1">
              {errors.name.message}
            </p>
          )}
        </div>

        <div>
          <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
            {t('project.description')}
          </label>
          <textarea
            {...register('description')}
            rows={3}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-[color:var(--color-ai)] focus:ring-1 focus:ring-[color:var(--color-ai)] transition-all resize-none scrollbar-thin"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
              {t('project.start_date')}
            </label>
            <DatePicker {...register('start_date')} />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
              {t('project.end_date')}
            </label>
            <DatePicker
              {...register('end_date', {
                validate: (end, values) =>
                  !endsBeforeStart(values.start_date, end) || t('project.error_end_before_start'),
              })}
            />
            {errors.end_date && (
              <p className="text-xs text-[color:var(--color-destructive)] mt-1">
                {errors.end_date.message}
              </p>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3 mb-1.5">
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              {t('project.telegram_id')}
            </label>
            <a
              href={docsUrl('guide/telegram', i18n.language)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-muted-foreground hover:text-foreground hover:underline shrink-0"
            >
              {t('telegram.guide_link')}
            </a>
          </div>
          <input
            {...register('telegram_chat_id')}
            placeholder="-5171357396"
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-[color:var(--color-ai)] focus:ring-1 focus:ring-[color:var(--color-ai)] transition-all"
          />
          <TelegramConnect
            kind="group"
            projectId={project?.id}
            onLinked={(r) => setValue('telegram_chat_id', r.chat_id, { shouldDirty: true })}
            className="mt-1.5"
          />
        </div>

        <MethodologyPicker
          value={watch('methodology')}
          onChange={(val) => setValue('methodology', val)}
          // the workspace's sprint setting, not isOn('enable_sprint'): that one is
          // also off for a project that is not Scrum yet, so a project moved to
          // Kanban could never go back to Scrum
          sprintOn={isFeatureOn(workspace, 'enable_sprint') || project?.methodology === 'scrum'}
        />
      </form>
    </Modal>
  );
}
