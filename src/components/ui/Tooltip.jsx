import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

const GAP = 8;

// where the bubble goes, from the trigger's box on screen
export function place(rect, position) {
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  switch (position) {
    case 'bottom':
      return { left: cx, top: rect.bottom + GAP, x: '-50%', y: 0 };
    case 'left':
      return { left: rect.left - GAP, top: cy, x: '-100%', y: '-50%' };
    case 'right':
      return { left: rect.right + GAP, top: cy, x: 0, y: '-50%' };
    default:
      return { left: cx, top: rect.top - GAP, x: '-50%', y: '-100%' };
  }
}

/**
 * A label shown on hover or keyboard focus. The bubble is rendered into
 * document.body, so a parent's stacking context (the header is z-30) or
 * overflow can never put it under something else, such as the task panel.
 */
export function Tooltip({ children, content, position = 'top', className, disabled = false }) {
  const ref = useRef(null);
  const [at, setAt] = useState(null);

  if (disabled || !content) return <>{children}</>;

  const show = () => {
    if (ref.current) setAt(place(ref.current.getBoundingClientRect(), position));
  };
  const hide = () => setAt(null);

  return (
    <div
      ref={ref}
      className={cn('relative flex items-center', className)}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onMouseDown={hide}
    >
      {children}
      {at &&
        createPortal(
          <motion.div
            data-app-tooltip
            role="tooltip"
            initial={{ opacity: 0, scale: 0.95, x: at.x, y: at.y }}
            animate={{ opacity: 1, scale: 1, x: at.x, y: at.y }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            style={{ position: 'fixed', left: at.left, top: at.top }}
            className="z-[10001] px-2 py-1.5 text-[11px] font-semibold text-foreground whitespace-nowrap rounded-md bg-card border border-border shadow-md pointer-events-none"
          >
            {content}
          </motion.div>,
          document.body
        )}
    </div>
  );
}
