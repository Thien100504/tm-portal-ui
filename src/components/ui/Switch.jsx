import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * On / off switch. The knob is drawn in the switch's own box (SVG), so it stays
 * centred at any display scaling or zoom: as a separate 20px box with a 2px gap
 * it was rounded to whole device pixels on its own (2.5 pixels at 125%), a hair
 * up on one switch and down on the next.
 */
const Switch = React.forwardRef(({ className, checked, onCheckedChange, ...props }, ref) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange?.(!checked)}
      className={cn(
        'peer inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-[color:var(--color-ai)]' : 'bg-muted',
        className
      )}
      ref={ref}
      {...props}
    >
      <svg aria-hidden="true" viewBox="0 0 48 28" className="block h-full w-full overflow-visible">
        <g
          style={{
            transform: `translateX(${checked ? 20 : 0}px)`,
            transition: 'transform 200ms ease-out',
          }}
        >
          <circle
            cx="14"
            cy="14"
            r="10"
            fill="white"
            style={{ filter: 'drop-shadow(0 1px 1.5px rgb(0 0 0 / 0.25))' }}
          />
        </g>
      </svg>
    </button>
  );
});
Switch.displayName = 'Switch';

export { Switch };
