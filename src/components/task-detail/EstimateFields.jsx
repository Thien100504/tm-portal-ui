import { Clock, Loader2, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';

/**
 * Story points (with the AI estimate) and estimated hours, each shown only when
 * the workspace uses it.
 */
export default function EstimateFields({
  isOn,
  taskDetail,
  isEditing,
  draftTask,
  setDraftTask,
  ai,
}) {
  const { t } = useTranslation();
  const { aiEstimateMutation, isAiEstimating } = ai;

  if (!isOn('enable_story_points') && !isOn('enable_time_tracking')) return null;

  return (
    <div className="bg-muted/30 border border-border/60 rounded-lg p-3 relative group flex flex-col gap-3">
      {isOn('enable_story_points') && (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
              <Sparkles className="w-3.5 h-3.5" /> Story Points
            </div>
            {!isEditing && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => aiEstimateMutation.mutate()}
                disabled={aiEstimateMutation.isPending}
                className="opacity-0 group-hover:opacity-100 transition-opacity h-6 text-[10px] bg-[color:var(--color-ai)]/10 text-[color:var(--color-ai)] px-1.5 py-0 border-[color:var(--color-ai)]/20 hover:bg-[color:var(--color-ai)]/20 hover:text-[color:var(--color-ai)] gap-1"
                title={t('taskDetail.ai_estimate_title', 'AI auto-estimate (Fibonacci)')}
              >
                {aiEstimateMutation.isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}{' '}
                AI
              </Button>
            )}
          </div>
          {isEditing ? (
            <input
              type="number"
              min="0"
              step="1"
              className="bg-transparent outline-none text-[13px] font-mono font-medium text-foreground w-full placeholder:text-muted-foreground"
              placeholder="Fibonacci (1, 2, 3, 5, 8...)"
              value={draftTask.story_points ?? ''}
              onChange={(e) => {
                const val = e.target.value;
                setDraftTask({
                  ...draftTask,
                  story_points: val === '' ? null : val,
                });
              }}
            />
          ) : (
            <p className="text-[13px] font-medium text-foreground font-mono">
              {isAiEstimating ? (
                <span className="animate-pulse text-[color:var(--color-ai)] flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />{' '}
                  {t('taskDetail.ai_calculating', 'AI is calculating...')}
                </span>
              ) : taskDetail?.story_points ? (
                `${taskDetail.story_points} points`
              ) : (
                t('taskDetail.not_set')
              )}
            </p>
          )}
        </div>
      )}

      {isOn('enable_story_points') && isOn('enable_time_tracking') && (
        <div className="h-px bg-border/50 -mx-3" />
      )}

      {isOn('enable_time_tracking') && (
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1.5">
            <Clock className="w-3.5 h-3.5" /> {t('taskDetail.estimated_hours')}
          </div>
          {isEditing ? (
            <input
              type="number"
              min="0"
              step="0.5"
              className="bg-transparent outline-none text-[13px] font-mono font-medium text-foreground w-full placeholder:text-muted-foreground"
              placeholder="e.g. 2.5"
              value={draftTask.estimated_hours ?? ''}
              onChange={(e) => {
                const val = e.target.value;
                setDraftTask({
                  ...draftTask,
                  estimated_hours: val === '' ? null : val,
                });
              }}
            />
          ) : (
            <p className="text-[13px] font-medium text-foreground font-mono">
              {taskDetail?.estimated_hours
                ? `${taskDetail.estimated_hours}h`
                : t('taskDetail.not_set')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
