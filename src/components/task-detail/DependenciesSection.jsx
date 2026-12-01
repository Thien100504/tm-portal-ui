import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Clock, GitBranch, Loader2, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import taskService from '@/services/taskService';
import CustomSelect from '@/components/ui/CustomSelect';
import { Button } from '@/components/ui/Button';
import { getApiError } from '@/lib/apiError';
import { Section } from './PropertyRow';

/** The tasks this task depends on; added and removed while editing. */
export default function DependenciesSection({ task, projectId, taskDetail, isEditing }) {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const projectTasks = qc.getQueryData(['tasks', projectId]) || [];
  const availableDependencies = projectTasks.filter(
    (t) => t.id !== task.id && t.parent_task_id !== task.id
  );

  const addDependencyMutation = useMutation({
    mutationFn: (dependsOnId) => taskService.addDependency(task.id, dependsOnId),
    onMutate: async (dependsOnId) => {
      await qc.cancelQueries({ queryKey: ['task', task.id] });
      const previousTask = qc.getQueryData(['task', task.id]);
      const newDep = availableDependencies.find((t) => t.id === dependsOnId);
      if (newDep) {
        qc.setQueryData(['task', task.id], (old) => {
          if (!old) return old;
          return { ...old, dependencies: [...(old.dependencies || []), newDep] };
        });
      }
      return { previousTask };
    },
    onError: (err, variables, context) => {
      if (context?.previousTask) qc.setQueryData(['task', task.id], context.previousTask);
      console.error('Add dependency error:', err);
      toast.error(t('common.error'), { description: getApiError(err, t('common.error')) });
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['task', task.id] });
    },
  });

  const removeDependencyMutation = useMutation({
    mutationFn: (dependsOnId) => taskService.removeDependency(task.id, dependsOnId),
    onMutate: async (dependsOnId) => {
      await qc.cancelQueries({ queryKey: ['task', task.id] });
      const previousTask = qc.getQueryData(['task', task.id]);
      qc.setQueryData(['task', task.id], (old) => {
        if (!old) return old;
        return {
          ...old,
          dependencies: (old.dependencies || []).filter((d) => d.id !== dependsOnId),
        };
      });
      return { previousTask };
    },
    onError: (err, variables, context) => {
      if (context?.previousTask) qc.setQueryData(['task', task.id], context.previousTask);
      toast.error(t('common.error'), {
        description: t('taskDetail.remove_dep_failed', 'Could not remove the dependency'),
      });
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['task', task.id] });
    },
  });

  return (
    <Section icon={GitBranch} title={t('taskDetail.dependencies')}>
      <div>
        <div className="space-y-2">
          {taskDetail?.dependencies?.map((dep) => (
            <div
              key={dep.id}
              className="flex items-center justify-between text-[12px] text-foreground bg-card border border-border/60 px-3 py-2 rounded-lg hover:border-[color:var(--color-ai)]/40 transition-colors group"
            >
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full bg-[color:var(--color-warning)]/10 flex items-center justify-center">
                  <Clock className="w-3 h-3 text-[color:var(--color-warning)]" />
                </div>
                <span className="font-medium">{dep.title}</span>
              </div>
              {isEditing && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => removeDependencyMutation.mutate(dep.id)}
                  disabled={removeDependencyMutation.isPending}
                  className="w-6 h-6 text-muted-foreground hover:text-[color:var(--color-destructive)] hover:bg-[color:var(--color-destructive)]/10"
                  title={t('taskDetail.remove_dep', 'Remove dependency')}
                >
                  {removeDependencyMutation.isPending ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <X className="w-3 h-3" />
                  )}
                </Button>
              )}
            </div>
          ))}
          {(!taskDetail?.dependencies || taskDetail?.dependencies?.length === 0) && (
            <p className="text-[12px] text-muted-foreground px-3">{t('taskDetail.no_deps')}</p>
          )}
        </div>

        {isEditing && (
          <div className="mt-2 relative">
            <CustomSelect
              options={availableDependencies.map((t) => ({
                value: t.id,
                label: t.title,
              }))}
              value=""
              onChange={(val) => {
                if (val) addDependencyMutation.mutate(val);
              }}
              placeholder={t('taskDetail.add_dependency')}
              icon={<Plus className="w-3.5 h-3.5 text-[color:var(--color-ai)]" />}
              disabled={addDependencyMutation.isPending}
              dropdownClassName="bottom-full mb-1"
            />
          </div>
        )}
      </div>
    </Section>
  );
}
