import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Workflow, ChevronDown, ArrowRight, Loader2, Check } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

import {
  ACTIONS,
  DEFAULT_RECIPIENTS,
  NOTIFY_RECIPIENTS,
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
  TRIGGERS,
  getAction,
  getTrigger,
} from '@/components/automation/rules';

function MiniSelect({ value, onChange, options, placeholder, t }) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-card text-[12px] text-foreground hover:bg-muted/50 transition-colors min-w-[110px] w-full"
      >
        {selected && <span className={`w-2 h-2 rounded-full shrink-0 ${selected.dot || ''}`} />}
        <span className="flex-1 text-left truncate">
          {selected ? selected.label || t(selected.labelKey) : placeholder}
        </span>
        <ChevronDown
          className={`w-3 h-3 text-muted-foreground shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="absolute top-full left-0 mt-1 w-full bg-card border border-border rounded-xl shadow-xl z-50 py-1 min-w-[140px]"
            onMouseLeave={() => setOpen(false)}
          >
            {options.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                className={`flex items-center gap-2 w-full px-3 py-1.5 text-[12px] text-left hover:bg-muted/50 transition-colors ${
                  o.value === value
                    ? 'text-[color:var(--color-ai)] font-semibold'
                    : 'text-foreground'
                }`}
              >
                {o.dot && <span className={`w-2 h-2 rounded-full ${o.dot}`} />}
                {o.label || (o.labelKey ? t(o.labelKey) : o.value)}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Rule Builder Modal ────────────────────────────────────────────────────────

export function RuleModal({ rule, sprints = [], members = [], onClose, onSave, isSaving }) {
  const { t } = useTranslation();
  const isEdit = !!rule?.id;

  const [name, setName] = useState(rule?.name || '');
  const [triggerId, setTriggerId] = useState(rule?.trigger_event || 'task.status_changed');
  const [triggerValue, setTriggerValue] = useState(() => {
    if (!rule?.conditions) return '';
    const triggerObj = getTrigger(rule.trigger_event);
    return triggerObj?.conditionKey ? rule.conditions[triggerObj.conditionKey] || '' : '';
  });
  const [actionId, setActionId] = useState(rule?.actions?.type || 'set_status');
  const [actionValue, setActionValue] = useState(rule?.actions?.value || '');
  const [recipients, setRecipients] = useState(rule?.actions?.recipients || DEFAULT_RECIPIENTS);
  const toggleRecipient = (r) =>
    setRecipients((list) =>
      list.includes(r)
        ? list.filter((x) => x !== r)
        : NOTIFY_RECIPIENTS.filter((x) => x === r || list.includes(x))
    );

  const trigger = getTrigger(triggerId);
  const action = getAction(actionId);

  const generateDefaultName = () => {
    let tStr = trigger?.labelKey ? t(trigger.labelKey) : '';
    if (trigger?.hasValue && triggerValue) {
      const opts = trigger.valueType === 'status' ? STATUS_OPTIONS : PRIORITY_OPTIONS;
      const opt = opts.find((o) => o.value === triggerValue);
      if (opt) tStr += ` ${t(opt.labelKey)}`;
    }

    let aStr = action?.labelKey ? t(action.labelKey) : '';
    if (action?.hasValue && actionValue) {
      if (action.valueType === 'status' || action.valueType === 'priority') {
        const opts = action.valueType === 'status' ? STATUS_OPTIONS : PRIORITY_OPTIONS;
        const opt = opts.find((o) => o.value === actionValue);
        if (opt) aStr += ` ${t(opt.labelKey)}`;
      } else if (action.valueType === 'user') {
        const mem = members.find((m) => m.user_id === actionValue);
        if (mem) aStr += ` ${mem.user?.full_name || mem.user?.email || 'User'}`;
      } else if (action.valueType === 'number') {
        aStr += ` ${actionValue}`;
      } else if (action.valueType === 'text') {
        aStr += ` "${actionValue}"`;
      }
    }

    if (!tStr || !aStr) return t('automationPage.rule_name');
    return `${tStr} → ${aStr}`;
  };

  const handleTriggerId = (id) => {
    setTriggerId(id);
    setTriggerValue('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const finalName = name.trim() || generateDefaultName();
    if (trigger?.hasValue && !triggerValue) {
      toast.error(t('automationPage.pick_trigger_value', 'Choose a trigger value'));
      return;
    }
    if (action?.hasValue && !actionValue) {
      toast.error(t('automationPage.pick_action_value', 'Choose an action value'));
      return;
    }

    const conditions = {};
    if (trigger?.conditionKey && triggerValue) conditions[trigger.conditionKey] = triggerValue;

    const actions = { type: actionId };
    if (action?.hasValue && actionValue) actions.value = actionValue;
    if (actionId === 'send_custom_notification') {
      if (recipients.length === 0) {
        toast.error(t('automationPage.pick_recipients'));
        return;
      }
      actions.recipients = recipients;
    }

    onSave({
      name: finalName,
      trigger_event: triggerId,
      conditions, // {} clears the previous conditions on update
      actions,
    });
  };

  return (
    <Modal
      title={isEdit ? t('automationPage.edit_rule') : t('automationPage.create_rule')}
      icon={<Workflow className="w-4 h-4 text-[color:var(--color-ai)]" />}
      onClose={onClose}
      maxWidth="max-w-lg"
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="automation-rule-form" disabled={isSaving} size="sm">
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            {isEdit ? t('automationPage.save') : t('automationPage.create')}
          </Button>
        </div>
      }
    >
      <form id="automation-rule-form" onSubmit={handleSubmit} className="p-5 space-y-5">
        {/* Rule name */}
        <div>
          <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">
            {t('automationPage.rule_name')}
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="..."
            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-[13px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-ai)]/30 focus:border-[color:var(--color-ai)]/50"
          />
        </div>

        {/* IF block */}
        <div className="rounded-xl border border-border">
          <div className="px-4 py-2.5 bg-muted/30 border-b border-border flex items-center gap-2 rounded-t-xl">
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              IF
            </span>
            <span className="text-[11px] text-muted-foreground">
              — {t('automationPage.trigger')}
            </span>
          </div>
          <div className="p-4 space-y-3">
            {/* Trigger selector */}
            <div className="grid grid-cols-2 gap-2">
              {TRIGGERS.map((tg) => (
                <button
                  key={tg.id}
                  type="button"
                  onClick={() => !isEdit && handleTriggerId(tg.id)}
                  disabled={isEdit && triggerId !== tg.id}
                  className={`flex items-start gap-2 p-2.5 rounded-lg border text-left transition-all ${
                    triggerId === tg.id
                      ? 'border-[color:var(--color-ai)]/50 bg-[color:var(--color-ai)]/5 ring-1 ring-[color:var(--color-ai)]/20'
                      : 'border-border hover:border-border/80 hover:bg-muted/30'
                  }`}
                >
                  <div className={`mt-0.5 p-1 rounded-md shrink-0 ${tg.bg}`}>
                    <tg.icon className={`w-3 h-3 ${tg.color}`} />
                  </div>
                  <span className="text-[11px] font-medium text-foreground leading-tight">
                    {t(tg.labelKey)}
                  </span>
                </button>
              ))}
            </div>

            {/* Trigger value */}
            {trigger?.hasValue && (
              <div>
                <MiniSelect
                  value={triggerValue}
                  onChange={setTriggerValue}
                  options={trigger.valueType === 'status' ? STATUS_OPTIONS : PRIORITY_OPTIONS}
                  placeholder="..."
                  t={t}
                />
              </div>
            )}
          </div>
        </div>

        {/* Connector */}
        <div className="flex items-center justify-center gap-2">
          <div className="flex-1 h-px bg-border" />
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[color:var(--color-ai)]/10 border border-[color:var(--color-ai)]/20">
            <ArrowRight className="w-3 h-3 text-[color:var(--color-ai)]" />
            <span className="text-[10px] font-bold text-[color:var(--color-ai)] uppercase tracking-wide">
              THEN
            </span>
          </div>
          <div className="flex-1 h-px bg-border" />
        </div>

        {/* THEN block */}
        <div className="rounded-xl border border-border">
          <div className="px-4 py-2.5 bg-muted/30 border-b border-border flex items-center gap-2 rounded-t-xl">
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              THEN
            </span>
            <span className="text-[11px] text-muted-foreground">
              — {t('automationPage.action')}
            </span>
          </div>
          <div className="p-4 space-y-3">
            {/* Action selector */}
            <div className="grid grid-cols-2 gap-2">
              {ACTIONS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setActionId(a.id);
                    setActionValue('');
                  }}
                  className={`flex items-start gap-2 p-2.5 rounded-lg border text-left transition-all ${
                    actionId === a.id
                      ? 'border-[color:var(--color-ai)]/50 bg-[color:var(--color-ai)]/5 ring-1 ring-[color:var(--color-ai)]/20'
                      : 'border-border hover:border-border/80 hover:bg-muted/30'
                  }`}
                >
                  <div className={`mt-0.5 p-1 rounded-md shrink-0 ${a.bg}`}>
                    <a.icon className={`w-3 h-3 ${a.color}`} />
                  </div>
                  <span className="text-[11px] font-medium text-foreground leading-tight">
                    {t(a.labelKey)}
                  </span>
                </button>
              ))}
            </div>

            {/* Action value */}
            {action?.hasValue && (
              <div className="space-y-2.5">
                {action.valueType === 'text' ? (
                  <textarea
                    value={actionValue}
                    onChange={(e) => setActionValue(e.target.value)}
                    placeholder="..."
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-[13px] text-foreground focus:outline-none focus:ring-2 focus:ring-[color:var(--color-ai)]/30 min-h-[80px] resize-none"
                  />
                ) : action.valueType === 'number' ? (
                  <input
                    type="number"
                    value={actionValue}
                    onChange={(e) => setActionValue(e.target.value)}
                    placeholder="..."
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-[13px] text-foreground focus:outline-none focus:ring-2 focus:ring-[color:var(--color-ai)]/30"
                  />
                ) : action.valueType === 'user' ? (
                  <MiniSelect
                    value={actionValue}
                    onChange={setActionValue}
                    options={members.map((m) => ({
                      value: m.user_id,
                      label: m.user?.full_name || m.user?.email || 'Unknown User',
                    }))}
                    placeholder="..."
                    t={t}
                  />
                ) : action.valueType === 'sprint' ? (
                  <MiniSelect
                    value={actionValue}
                    onChange={setActionValue}
                    options={sprints.map((s) => ({ value: s.id, label: s.name }))}
                    placeholder="..."
                    t={t}
                  />
                ) : (
                  <MiniSelect
                    value={actionValue}
                    onChange={setActionValue}
                    options={action.valueType === 'status' ? STATUS_OPTIONS : PRIORITY_OPTIONS}
                    placeholder="..."
                    t={t}
                  />
                )}
                {actionId === 'send_custom_notification' && (
                  <div>
                    <p className="text-[11px] font-medium text-muted-foreground mb-1.5">
                      {t('automationPage.recipients.label')}
                    </p>
                    <div className="flex flex-wrap gap-1.5" role="group">
                      {NOTIFY_RECIPIENTS.map((r) => {
                        const on = recipients.includes(r);
                        return (
                          <button
                            key={r}
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggleRecipient(r)}
                            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                              on
                                ? 'border-rose-500/40 bg-rose-500/10 text-foreground'
                                : 'border-border text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            <span
                              className={`w-3.5 h-3.5 rounded border flex items-center justify-center ${
                                on ? 'bg-rose-500 border-rose-500 text-white' : 'border-border'
                              }`}
                            >
                              {on && <Check className="w-2.5 h-2.5" />}
                            </span>
                            {t(`automationPage.recipients.${r}`)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}

// ── Rule Card ─────────────────────────────────────────────────────────────────
