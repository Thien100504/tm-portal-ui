import { createElement } from 'react';

// Status and priority choices of the task forms, with their badge colours and
// the dot shown in front of each choice in a select
const dot = (className) =>
  createElement('span', { className: `w-2 h-2 rounded-full inline-block ${className}` });

export function statusOptions(t) {
  return [
    {
      value: 'todo',
      label: t('taskDetail.status_todo'),
      color: 'bg-muted text-muted-foreground border border-border',
      dot: 'bg-muted-foreground/60',
    },
    {
      value: 'in_progress',
      label: t('taskDetail.status_in_progress'),
      color:
        'bg-[color:var(--color-ai)]/10 text-[color:var(--color-ai)] border border-[color:var(--color-ai)]/20',
      dot: 'bg-[color:var(--color-ai)]',
    },
    {
      value: 'review',
      label: t('taskDetail.status_review'),
      color:
        'bg-[color:var(--color-warning)]/10 text-[color:var(--color-warning)] border border-[color:var(--color-warning)]/20',
      dot: 'bg-[color:var(--color-warning)]',
    },
    {
      value: 'done',
      label: t('taskDetail.status_done'),
      color:
        'bg-[color:var(--color-success)]/10 text-[color:var(--color-success)] border border-[color:var(--color-success)]/20',
      dot: 'bg-[color:var(--color-success)]',
    },
  ].map((opt) => ({ ...opt, icon: dot(opt.dot) }));
}

export function priorityOptions(t) {
  return [
    {
      value: 'high',
      label: t('taskDetail.priority_high'),
      color: 'text-[color:var(--color-destructive)]',
      dot: 'bg-[color:var(--color-destructive)]',
    },
    {
      value: 'medium',
      label: t('taskDetail.priority_medium'),
      color: 'text-[color:var(--color-warning)]',
      dot: 'bg-[color:var(--color-warning)]',
    },
    {
      value: 'low',
      label: t('taskDetail.priority_low'),
      color: 'text-[color:var(--color-success)]',
      dot: 'bg-[color:var(--color-success)]',
    },
  ].map((opt) => ({ ...opt, icon: dot(opt.dot) }));
}
