import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import taskService from '@/services/taskService';
import aiService from '@/services/aiService';

/**
 * AI breakdown (subtasks) and estimate (story points) of a task.
 *
 * The AI worker answers asynchronously: once the task's subtasks (or its points)
 * change after a request, a toast offers to keep or undo the AI result, and the
 * answer is sent back as feedback on the AI metric.
 */
export function useTaskAi(task, projectId, taskDetail) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [isAiGeneratingSubtasks, setIsAiGeneratingSubtasks] = useState(false);
  const [isAiEstimating, setIsAiEstimating] = useState(false);
  const [pendingBreakdownMetricId, setPendingBreakdownMetricId] = useState(null);
  const [_pendingEstimateMetricId, setPendingEstimateMetricId] = useState(null);

  const aiBreakdownMutation = useMutation({
    mutationFn: () => taskService.requestAIBreakdown(task.id),
    onSuccess: () => {
      setIsAiGeneratingSubtasks(true);
      toast.success(t('taskDetail.ai_breakdown_started'), { icon: '✨' });
      setTimeout(() => setIsAiGeneratingSubtasks(false), 20000);
    },
    onError: () => {
      toast.error(t('taskDetail.ai_error'));
      setIsAiGeneratingSubtasks(false);
    },
  });

  const aiEstimateMutation = useMutation({
    mutationFn: () => taskService.requestAIEstimate(task.id),
    onSuccess: () => {
      setIsAiEstimating(true);
      toast.success(t('taskDetail.ai_estimate_started'), { icon: '✨' });
      setTimeout(() => setIsAiEstimating(false), 20000);
    },
    onError: () => {
      toast.error(t('taskDetail.ai_error'));
      setIsAiEstimating(false);
    },
  });

  useEffect(() => {
    if (isAiGeneratingSubtasks) {
      setIsAiGeneratingSubtasks(false);
      aiService.getLatestMetric(projectId, task.id, 'breakdown').then((metric) => {
        if (metric) {
          setPendingBreakdownMetricId(metric.id);
          toast(
            t('taskDetail.ai_created_subtasks', {
              n: metric.output_data?.count || '',
              defaultValue: '✨ AI created {{n}} subtasks',
            }),
            {
              duration: 30000,
              action: {
                label: t('taskDetail.ai_keep', '👍 Keep'),
                onClick: () => {
                  aiService.submitFeedback(projectId, metric.id, 'applied').then(() => {
                    qc.invalidateQueries({ queryKey: ['ai-metrics', projectId] });
                    qc.invalidateQueries({ queryKey: ['task', task.id] });
                  });
                  setPendingBreakdownMetricId(null);
                  toast.success(t('taskDetail.ai_kept', 'Subtasks kept'));
                },
              },
              cancel: {
                label: t('taskDetail.ai_undo', '👎 Undo'),
                onClick: () => {
                  aiService.submitFeedback(projectId, metric.id, 'rejected').then(() => {
                    qc.invalidateQueries({ queryKey: ['tasks', projectId] });
                    qc.invalidateQueries({ queryKey: ['phases', projectId] });
                    qc.invalidateQueries({ queryKey: ['ai-metrics', projectId] });
                    qc.invalidateQueries({ queryKey: ['task', task.id] });
                  });
                  setPendingBreakdownMetricId(null);
                  toast.success(t('taskDetail.ai_undone', 'AI subtasks undone'));
                },
              },
            }
          );
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskDetail?.subtasks]);

  useEffect(() => {
    if (isAiEstimating) {
      setIsAiEstimating(false);
      aiService.getLatestMetric(projectId, task.id, 'estimate').then((metric) => {
        if (metric) {
          setPendingEstimateMetricId(metric.id);
          toast(
            t('taskDetail.ai_estimated', {
              points: metric.output_data?.story_points || '?',
              defaultValue: '✨ AI estimate: {{points}} story points',
            }),
            {
              duration: 30000,
              action: {
                label: t('taskDetail.ai_agree', '👍 Agree'),
                onClick: () => {
                  aiService.submitFeedback(projectId, metric.id, 'applied');
                  setPendingEstimateMetricId(null);
                  qc.invalidateQueries({ queryKey: ['ai-metrics', projectId] });
                },
              },
              cancel: {
                label: t('taskDetail.ai_inaccurate', '👎 Not accurate'),
                onClick: () => {
                  aiService.submitFeedback(projectId, metric.id, 'rejected');
                  setPendingEstimateMetricId(null);
                  qc.invalidateQueries({ queryKey: ['ai-metrics', projectId] });
                },
              },
            }
          );
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskDetail?.story_points, taskDetail?.updated_at]);

  /** Regenerating rejects the AI subtasks still waiting for an answer. */
  const regenerateSubtasks = () => {
    if (pendingBreakdownMetricId) {
      aiService.submitFeedback(projectId, pendingBreakdownMetricId, 'rejected');
      setPendingBreakdownMetricId(null);
      toast.dismiss(); // dismiss the old feedback toast
    }
    aiBreakdownMutation.mutate();
  };

  return {
    aiBreakdownMutation,
    aiEstimateMutation,
    isAiGeneratingSubtasks,
    isAiEstimating,
    regenerateSubtasks,
  };
}
