import {
  Plus,
  Zap,
  X,
  CheckSquare,
  Flag,
  UserCheck,
  AlertCircle,
  RefreshCw,
  MessageSquare,
  Clock,
  Unlock,
  Bot,
  UserPlus,
  Bell,
} from 'lucide-react';

export const TRIGGERS = [
  {
    id: 'task.created',
    labelKey: 'automationPage.triggers.task.created',
    icon: Plus,
    color: 'text-blue-500',
    bg: 'bg-blue-500/10',
    hasValue: false,
  },
  {
    id: 'task.status_changed',
    labelKey: 'automationPage.triggers.task.status_changed',
    icon: RefreshCw,
    color: 'text-purple-500',
    bg: 'bg-purple-500/10',
    hasValue: true,
    valueType: 'status',
    conditionKey: 'to_status',
  },
  {
    id: 'task.assigned',
    labelKey: 'automationPage.triggers.task.assigned',
    icon: UserCheck,
    color: 'text-emerald-500',
    bg: 'bg-emerald-500/10',
    hasValue: false,
  },
  {
    id: 'task.priority_changed',
    labelKey: 'automationPage.triggers.task.priority_changed',
    icon: Flag,
    color: 'text-amber-500',
    bg: 'bg-amber-500/10',
    hasValue: true,
    valueType: 'priority',
    conditionKey: 'to_priority',
  },
  {
    id: 'task.unblocked',
    labelKey: 'automationPage.triggers.task.unblocked',
    icon: Unlock,
    color: 'text-emerald-500',
    bg: 'bg-emerald-500/10',
    hasValue: false,
  },
  {
    id: 'task.due_soon',
    labelKey: 'automationPage.triggers.task.due_soon',
    icon: Clock,
    color: 'text-amber-500',
    bg: 'bg-amber-500/10',
    hasValue: false,
  },
  {
    id: 'task.overdue',
    labelKey: 'automationPage.triggers.task.overdue',
    icon: AlertCircle,
    color: 'text-red-500',
    bg: 'bg-red-500/10',
    hasValue: false,
  },
  {
    id: 'task.stale',
    labelKey: 'automationPage.triggers.task.stale',
    icon: RefreshCw,
    color: 'text-muted-foreground',
    bg: 'bg-muted/10',
    hasValue: false,
  },
];

export const ACTIONS = [
  {
    id: 'set_status',
    labelKey: 'automationPage.actions.set_status',
    icon: CheckSquare,
    color: 'text-purple-500',
    bg: 'bg-purple-500/10',
    hasValue: true,
    valueType: 'status',
  },
  {
    id: 'set_priority',
    labelKey: 'automationPage.actions.set_priority',
    icon: Flag,
    color: 'text-amber-500',
    bg: 'bg-amber-500/10',
    hasValue: true,
    valueType: 'priority',
  },
  {
    id: 'assign_to_sprint',
    labelKey: 'automationPage.actions.assign_to_sprint',
    icon: Zap,
    color: 'text-blue-500',
    bg: 'bg-blue-500/10',
    hasValue: true,
    valueType: 'sprint',
  },
  {
    id: 'remove_from_sprint',
    labelKey: 'automationPage.actions.remove_from_sprint',
    icon: X,
    color: 'text-red-500',
    bg: 'bg-red-500/10',
    hasValue: false,
  },
  {
    id: 'add_comment',
    labelKey: 'automationPage.actions.add_comment',
    icon: MessageSquare,
    color: 'text-blue-500',
    bg: 'bg-blue-500/10',
    hasValue: true,
    valueType: 'text',
  },
  {
    id: 'reassign',
    labelKey: 'automationPage.actions.reassign',
    icon: UserPlus,
    color: 'text-emerald-500',
    bg: 'bg-emerald-500/10',
    hasValue: true,
    valueType: 'user',
  },
  {
    id: 'ai_generate_subtasks',
    labelKey: 'automationPage.actions.ai_generate_subtasks',
    icon: Bot,
    color: 'text-[color:var(--color-ai)]',
    bg: 'bg-[color:var(--color-ai)]/10',
    hasValue: false,
  },
  {
    id: 'ai_auto_estimate',
    labelKey: 'automationPage.actions.ai_auto_estimate',
    icon: Bot,
    color: 'text-[color:var(--color-ai)]',
    bg: 'bg-[color:var(--color-ai)]/10',
    hasValue: false,
  },
  {
    id: 'set_deadline',
    labelKey: 'automationPage.actions.set_deadline',
    icon: Clock,
    color: 'text-amber-500',
    bg: 'bg-amber-500/10',
    hasValue: true,
    valueType: 'number',
  },
  {
    id: 'send_custom_notification',
    labelKey: 'automationPage.actions.send_custom_notification',
    icon: Bell,
    color: 'text-rose-500',
    bg: 'bg-rose-500/10',
    hasValue: true,
    valueType: 'text',
  },
];

export const STATUS_OPTIONS = [
  { value: 'todo', labelKey: 'dashboard.status.todo', dot: 'bg-muted-foreground/40' },
  {
    value: 'in_progress',
    labelKey: 'dashboard.status.in_progress',
    dot: 'bg-[color:var(--color-ai)]',
  },
  { value: 'review', labelKey: 'dashboard.status.review', dot: 'bg-amber-500' },
  { value: 'done', labelKey: 'dashboard.status.done', dot: 'bg-emerald-500' },
];

export const PRIORITY_OPTIONS = [
  { value: 'low', labelKey: 'kanban.card.priority.low', dot: 'bg-emerald-500' },
  { value: 'medium', labelKey: 'kanban.card.priority.medium', dot: 'bg-amber-500' },
  { value: 'high', labelKey: 'kanban.card.priority.high', dot: 'bg-red-500' },
];

export const TEMPLATES = [
  {
    name: 'Task done → Lower priority',
    nameKey: 'automationPage.tpl_done_low_priority',
    trigger_event: 'task.status_changed',
    conditions: { to_status: 'done' },
    actions: { type: 'set_priority', value: 'low' },
  },
  {
    name: 'Task assigned → Move to In Progress',
    nameKey: 'automationPage.tpl_assigned_in_progress',
    trigger_event: 'task.assigned',
    conditions: null,
    actions: { type: 'set_status', value: 'in_progress' },
  },
  {
    name: 'New task → Remove from sprint',
    nameKey: 'automationPage.tpl_created_remove_sprint',
    trigger_event: 'task.created',
    conditions: null,
    actions: { type: 'remove_from_sprint' },
  },
  {
    name: 'High priority → Move to Review',
    nameKey: 'automationPage.tpl_high_to_review',
    trigger_event: 'task.priority_changed',
    conditions: { to_priority: 'high' },
    actions: { type: 'set_status', value: 'review' },
  },
];

// ── Small helpers ─────────────────────────────────────────────────────────────

export function getTrigger(id) {
  return TRIGGERS.find((t) => t.id === id);
}

export function getAction(id) {
  return ACTIONS.find((a) => a.id === id);
}

export function triggerLabel(rule, t) {
  const trig = getTrigger(rule.trigger_event);
  if (!trig) return rule.trigger_event;
  const cond = rule.conditions || {};
  if (trig.conditionKey && cond[trig.conditionKey]) {
    const val = cond[trig.conditionKey];
    const opt = [...STATUS_OPTIONS, ...PRIORITY_OPTIONS].find((o) => o.value === val);
    return `${t(trig.labelKey)} "${opt ? t(opt.labelKey) : val}"`;
  }
  return t(trig.labelKey);
}

// Who a "send notification" rule notifies; rules saved without a list notify
// the assignee (same default as the API)
export const NOTIFY_RECIPIENTS = ['assignee', 'creator', 'managers'];

export const DEFAULT_RECIPIENTS = ['assignee'];

function recipientsLabel(rule, t) {
  const list = rule.actions?.recipients || DEFAULT_RECIPIENTS;
  return list.map((r) => t(`automationPage.recipients.${r}`)).join(', ');
}

export function actionLabel(rule, members = [], sprints = [], t) {
  const a = getAction(rule.actions?.type);
  if (!a) return rule.actions?.type || '?';
  const val = rule.actions?.value;
  if (!val) return t(a.labelKey);

  if (a.valueType === 'user') {
    const mem = members.find((m) => m.user_id === val);
    return `${t(a.labelKey)} "${mem?.user?.full_name || mem?.user?.email || 'User'}"`;
  }
  if (a.valueType === 'sprint') {
    const sprint = sprints.find((s) => s.id === val);
    return `${t(a.labelKey)} "${sprint?.name || 'Sprint'}"`;
  }
  if (a.valueType === 'number') {
    return `${t(a.labelKey)} ${val}`;
  }
  if (a.id === 'send_custom_notification') {
    return `${t(a.labelKey)} "${val}" → ${recipientsLabel(rule, t)}`;
  }
  if (a.valueType === 'text') {
    return `${t(a.labelKey)} "${val}"`;
  }

  const opt = [...STATUS_OPTIONS, ...PRIORITY_OPTIONS].find((o) => o.value === val);
  return `${t(a.labelKey)} "${opt ? t(opt.labelKey) : val}"`;
}

// ── Mini Dropdown ─────────────────────────────────────────────────────────────
