import {
  Workflow,
  Zap,
  Trash2,
  Pencil,
  ArrowRight,
  Loader2,
  CheckSquare,
  Copy,
} from 'lucide-react';

import { Card, MotionCard } from '@/components/ui/Card';
import { Switch } from '@/components/ui/Switch';

import { actionLabel, getAction, getTrigger, triggerLabel } from '@/components/automation/rules';

export function RuleCard({
  rule,
  members,
  sprints,
  onToggle,
  onEdit,
  onDelete,
  isDeleting,
  canManage,
  t,
}) {
  const trigger = getTrigger(rule.trigger_event);
  const action = getAction(rule.actions?.type);
  const TrigIcon = trigger?.icon || Zap;
  const ActIcon = action?.icon || CheckSquare;

  return (
    <MotionCard
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className={`group transition-all ${
        rule.is_active ? 'shadow-sm hover:shadow-md' : 'border-border/50 opacity-60'
      }`}
    >
      <div className="p-4">
        {/* Title row */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`p-1.5 rounded-lg shrink-0 ${rule.is_active ? 'bg-[color:var(--color-ai)]/10' : 'bg-muted'}`}
            >
              <Workflow
                className={`w-3.5 h-3.5 ${rule.is_active ? 'text-[color:var(--color-ai)]' : 'text-muted-foreground'}`}
              />
            </div>
            <span className="text-[13px] font-semibold text-foreground truncate">{rule.name}</span>
          </div>

          {/* Actions */}
          {canManage && (
            <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => onEdit(rule)}
                className="p-1.5 rounded-md text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
                title={t('common.edit', 'Edit')}
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onDelete(rule)}
                disabled={isDeleting}
                className="p-1.5 rounded-md text-muted-foreground hover:bg-red-500/10 hover:text-red-500 transition-colors"
                title={t('common.delete', 'Delete')}
              >
                {isDeleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          )}
        </div>

        {/* IF → THEN visual */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Trigger chip */}
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium ${trigger?.bg || 'bg-muted'} border-transparent`}
          >
            <TrigIcon className={`w-3 h-3 ${trigger?.color || 'text-muted-foreground'}`} />
            <span className="text-foreground">{triggerLabel(rule, t)}</span>
          </div>

          {/* Arrow */}
          <div className="flex items-center gap-1">
            <div className="w-4 h-px bg-border" />
            <ArrowRight className="w-3 h-3 text-muted-foreground/60" />
          </div>

          {/* Action chip */}
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium ${action?.bg || 'bg-muted'} border-transparent`}
          >
            <ActIcon className={`w-3 h-3 ${action?.color || 'text-muted-foreground'}`} />
            <span className="text-foreground">{actionLabel(rule, members, sprints, t)}</span>
          </div>
        </div>
      </div>

      {/* Footer: toggle */}
      <div className="px-4 py-2.5 border-t border-border/50 flex items-center justify-between">
        <span className="text-[11px] text-muted-foreground">
          {rule.is_active ? t('automationPage.status.active') : t('automationPage.status.inactive')}
        </span>
        <div className="flex items-center gap-2">
          <span
            className={`text-[11px] font-medium ${rule.is_active ? 'text-[color:var(--color-ai)]' : 'text-muted-foreground/50'}`}
          >
            {rule.is_active
              ? t('automationPage.status.turn_on')
              : t('automationPage.status.turn_off')}
          </span>
          <Switch
            checked={rule.is_active}
            onCheckedChange={() => canManage && onToggle(rule)}
            disabled={!canManage}
          />
        </div>
      </div>
    </MotionCard>
  );
}

// ── Template Card ─────────────────────────────────────────────────────────────

export function TemplateCard({ tpl, onUse, t }) {
  const trigger = getTrigger(tpl.trigger_event);
  const action = getAction(tpl.actions?.type);
  const TrigIcon = trigger?.icon || Zap;
  const ActIcon = action?.icon || CheckSquare;

  return (
    <Card
      className="border-dashed bg-muted/20 p-3.5 hover:bg-muted/40 hover:border-border transition-all group cursor-pointer"
      onClick={() => onUse(tpl)}
    >
      <div className="flex items-start justify-between gap-2 mb-2.5">
        <p className="text-[12px] font-semibold text-foreground">{t(tpl.nameKey, tpl.name)}</p>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onUse(tpl);
          }}
          className="shrink-0 flex items-center gap-1 text-[10px] text-[color:var(--color-ai)] opacity-0 group-hover:opacity-100 transition-opacity font-medium"
        >
          <Copy className="w-3 h-3" />
          {t('common.create')}
        </button>
      </div>
      <div className="flex items-center gap-1.5 flex-wrap">
        <div
          className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium ${trigger?.bg}`}
        >
          <TrigIcon className={`w-2.5 h-2.5 ${trigger?.color}`} />
          <span className="text-foreground/80">
            {trigger ? t(trigger.labelKey) : tpl.trigger_event}
          </span>
        </div>
        <ArrowRight className="w-2.5 h-2.5 text-muted-foreground/50" />
        <div
          className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium ${action?.bg}`}
        >
          <ActIcon className={`w-2.5 h-2.5 ${action?.color}`} />
          <span className="text-foreground/80">
            {action ? t(action.labelKey) : tpl.actions?.type}
          </span>
        </div>
      </div>
    </Card>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
