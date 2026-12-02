import { Clock, Gauge, Loader2, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Empty, PropertyRow } from './PropertyRow';

const numberInput =
  'w-full h-[38px] px-3 bg-background border border-border rounded-lg text-[13px] font-mono text-foreground shadow-sm placeholder:text-muted-foreground focus:outline-none focus:border-[color:var(--color-ai)] focus:ring-1 focus:ring-[color:var(--color-ai)]';

/**
 * Story points (with the AI estimate) and estimated hours, each a row shown
 * only when the workspace uses it.
 */
export default function EstimateFields({
  isOn,
  taskDetail,
  isEditing,
  draftTask,
  setDraftTask,
  canUpdate,
  ai,
}) {
  const { t } = useTranslation();
  const { aiEstimateMutation, isAiEstimating } = ai;
  const numberField = (key, step, placeholder) => (
    <input
      type="number"
      min="0"
      step={step}
      className={numberInput}
      placeholder={placeholder}
      value={draftTask[key] ?? ''}
      onChange={(e) =>
        setDraftTask({ ...draftTask, [key]: e.target.value === '' ? null : e.target.value })
      }
    />
  );

  return (
    <>
      {isOn('enable_story_points') && (
        <PropertyRow
          icon={Gauge}
          label={t('taskDetail.story_points')}
          editing={isEditing}
          view={
            <>
              {isAiEstimating ? (
                <span className="animate-pulse text-[color:var(--color-ai)] flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {t('taskDetail.ai_calculating')}
                </span>
              ) : taskDetail?.story_points ? (
                <span className="font-mono font-medium">
                  {t('taskDetail.points_value', { count: taskDetail.story_points })}
                </span>
              ) : (
                <Empty>{t('taskDetail.not_set')}</Empty>
              )}
              {canUpdate && !isAiEstimating && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => aiEstimateMutation.mutate()}
                  disabled={aiEstimateMutation.isPending}
                  className="ml-auto h-6 px-2 text-[11px] gap-1 text-[color:var(--color-ai)] hover:bg-[color:var(--color-ai)]/10 hover:text-[color:var(--color-ai)]"
                  title={t('taskDetail.ai_estimate_title')}
                >
                  {aiEstimateMutation.isPending ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  {t('taskDetail.ai_estimate_short')}
                </Button>
              )}
            </>
          }
          edit={numberField('story_points', '1', t('taskDetail.story_points_placeholder'))}
        />
      )}

      {isOn('enable_time_tracking') && (
        <PropertyRow
          icon={Clock}
          label={t('taskDetail.estimated_hours')}
          editing={isEditing}
          view={
            taskDetail?.estimated_hours ? (
              <span className="font-mono font-medium">
                {t('taskDetail.hours_value', { count: taskDetail.estimated_hours })}
              </span>
            ) : (
              <Empty>{t('taskDetail.not_set')}</Empty>
            )
          }
          edit={numberField('estimated_hours', '0.5', t('taskDetail.hours_placeholder'))}
        />
      )}
    </>
  );
}
