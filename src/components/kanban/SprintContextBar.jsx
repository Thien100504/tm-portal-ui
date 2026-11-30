import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BarChart2, Calendar, Goal, Play, Square } from 'lucide-react';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import sprintService from '@/services/sprintService';
import { useProjectPermissions } from '@/hooks/useProjectPermissions';
import { getApiError } from '@/lib/apiError';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

/**
 * The sprint shown on the board (the filtered one, else the active one): status,
 * goal, progress, dates, and start / end / reopen / report actions.
 */
export default function SprintContextBar({
  projectId,
  currentSprint,
  sprintStats,
  onShowChart,
  onEnd,
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { can } = useProjectPermissions(projectId);

  const startSprintMutation = useMutation({
    mutationFn: (sprintId) => sprintService.startSprint(sprintId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sprints', projectId] });
      toast.success(t('sprintBoard.start_success'));
    },
    onError: (err) => {
      const rawDetail = err.response?.data?.detail;
      toast.error(t('common.error'), {
        description:
          rawDetail === 'sprint.error_already_active'
            ? t('sprintBoard.already_active')
            : getApiError(err, t('common.error')),
      });
    },
  });

  const reopenSprintMutation = useMutation({
    mutationFn: (sprintId) => sprintService.reopenSprint(sprintId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sprints', projectId] });
      toast.success(t('sprintBoard.reopen_success'));
    },
    onError: (err) => {
      const rawDetail = err.response?.data?.detail;
      toast.error(t('common.error'), {
        description:
          rawDetail === 'sprint.error_already_active'
            ? t('sprintBoard.reopen_error')
            : getApiError(err, t('common.error')),
      });
    },
  });

  return (
    <div className="mb-3 flex items-center gap-2.5 px-3 py-2 bg-card border border-border rounded-lg shadow-sm shrink-0 overflow-hidden">
      <Goal className="w-3.5 h-3.5 text-[color:var(--color-ai)] shrink-0" />

      {/* Name + status */}
      <span className="font-semibold text-[12px] text-foreground truncate max-w-[160px]">
        {currentSprint.name}
      </span>
      {(() => {
        const statusConfig = {
          planning: {
            label: t('sprintBoard.status.planning'),
            className: 'bg-muted text-muted-foreground',
          },
          active: {
            label: t('sprintBoard.status.active'),
            className: 'bg-[color:var(--color-success)]/15 text-[color:var(--color-success)]',
          },
          completed: {
            label: t('sprintBoard.status.completed'),
            className: 'bg-[color:var(--color-ai)]/10 text-[color:var(--color-ai)]',
          },
        }[currentSprint.status];

        return statusConfig ? (
          <Badge
            variant="glass"
            className={`shrink-0 text-[9px] uppercase tracking-widest font-mono border-none ${statusConfig.className}`}
          >
            {statusConfig.label}
          </Badge>
        ) : null;
      })()}

      {/* Goal */}
      {currentSprint.goal && (
        <span className="text-[11px] text-muted-foreground italic truncate hidden lg:block">
          — {currentSprint.goal}
        </span>
      )}

      {/* Spacer */}
      <div className="flex-1" />

      {/* Progress bar */}
      {sprintStats && sprintStats.total > 0 && (
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <div className="w-20 h-1.5 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-[color:var(--color-success)] rounded-full transition-all duration-500"
              style={{ width: `${sprintStats.pct}%` }}
            />
          </div>
          <span className="text-[10px] font-mono text-muted-foreground whitespace-nowrap">
            {sprintStats.done}/{sprintStats.total}
          </span>
        </div>
      )}

      {/* Date range */}
      {(currentSprint.start_date || currentSprint.end_date) && (
        <div className="hidden md:flex items-center gap-1 text-[10px] text-muted-foreground shrink-0">
          <Calendar className="w-3 h-3" />
          {currentSprint.start_date &&
            format(new Date(currentSprint.start_date), 'dd/MM', { locale: vi })}
          {currentSprint.end_date &&
            ` → ${format(new Date(currentSprint.end_date), 'dd/MM', { locale: vi })}`}
        </div>
      )}

      {/* Divider */}
      <div className="w-px h-4 bg-border shrink-0" />

      {/* Actions */}
      <div className="flex items-center gap-1 shrink-0">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onShowChart(currentSprint)}
          title={t('sprintBoard.actions.report')}
          className="h-7 w-7 text-muted-foreground hover:text-foreground"
        >
          <BarChart2 className="w-3.5 h-3.5" />
        </Button>

        {can('sprint.manage') && currentSprint.status === 'planning' && (
          <Button
            size="sm"
            onClick={() => startSprintMutation.mutate(currentSprint.id)}
            disabled={startSprintMutation.isPending}
            className="h-7 text-xs flex items-center gap-1"
          >
            <Play className="w-3 h-3" /> {t('sprintBoard.actions.start')}
          </Button>
        )}
        {can('sprint.manage') && currentSprint.status === 'active' && (
          <Button
            size="sm"
            variant="destructive"
            onClick={() => onEnd(currentSprint.id)}
            className="h-7 text-xs flex items-center gap-1"
          >
            <Square className="w-3 h-3" /> {t('sprintBoard.actions.end')}
          </Button>
        )}
        {can('sprint.manage') && currentSprint.status === 'completed' && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => reopenSprintMutation.mutate(currentSprint.id)}
            disabled={reopenSprintMutation.isPending}
            title={t('sprintBoard.actions.reopen_hint')}
            className="h-7 text-xs flex items-center gap-1 hover:text-[color:var(--color-warning)] hover:bg-[color:var(--color-warning)]/10 hover:border-[color:var(--color-warning)]/30"
          >
            <Play className="w-3 h-3" /> {t('sprintBoard.actions.reopen')}
          </Button>
        )}
      </div>
    </div>
  );
}
