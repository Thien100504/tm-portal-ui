import { useRef } from 'react';
import { cn } from '@/lib/utils';

const SIZES = {
  sm: 'px-2.5 py-1 text-[11px]',
  md: 'px-3 py-1.5 text-[12px]',
};

/**
 * Shared one-of switch ("Active | Archived", "7 days | 30 days", filters...):
 * one look everywhere, a radio group for screen readers, arrow keys move
 * between the options.
 *
 * @param {string} value - the chosen option
 * @param {(value: string) => void} onChange
 * @param {{value: string, label: string, icon?: any, count?: number}[]} options
 * @param {string} label - what is being chosen (accessible name of the group)
 * @param {'sm' | 'md'} [size]
 */
export function SegmentedControl({ value, onChange, options, label, size = 'sm', className }) {
  const refs = useRef([]);

  const onKeyDown = (e, i) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (i + step + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        'inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-border bg-muted/40 p-1',
        className
      )}
    >
      {options.map((o, i) => {
        const on = o.value === value;
        const Icon = o.icon;
        return (
          <button
            key={o.value}
            ref={(el) => (refs.current[i] = el)}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              'flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-ai)]/40',
              SIZES[size],
              on
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {Icon && <Icon className="w-3.5 h-3.5" />}
            {o.label}
            {o.count > 0 && <span className="text-[10px] tabular-nums opacity-60">{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
