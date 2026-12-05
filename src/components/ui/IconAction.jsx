import { cn } from '@/lib/utils';

/**
 * Small icon-only action for a card's action bar: the label is its accessible
 * name and tooltip, so a row of them never wraps and cards keep one height.
 *
 * @param {string} label - what the action does
 * @param {string} [hint] - tooltip instead of the label (e.g. why it is disabled)
 */
export function IconAction({ icon: Icon, label, hint, onClick, disabled = false, danger = false }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={hint || label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'h-7 w-7 inline-flex items-center justify-center rounded-md transition-colors',
        'disabled:opacity-40 disabled:cursor-not-allowed',
        danger
          ? 'text-[color:var(--color-destructive)] hover:bg-[color:var(--color-destructive)]/10'
          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
      )}
    >
      <Icon className="w-3.5 h-3.5" />
    </button>
  );
}
