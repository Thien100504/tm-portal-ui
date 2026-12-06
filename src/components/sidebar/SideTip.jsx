import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';

/**
 * A label beside a sidebar control, drawn into document.body. Inside the
 * sidebar it was cut off (the nav scrolls, header rows clip), and even hidden
 * it made the nav wider than the collapsed sidebar: a horizontal scrollbar.
 */
export function SideTip({ content, side = 'right', disabled = false, className = '', children }) {
  const ref = useRef(null);
  const [at, setAt] = useState(null);

  // always the same wrapper, shown or not: returning the bare children when
  // disabled changed the tree as the sidebar collapsed, so React rebuilt the
  // nav items and their icons jumped instead of sliding
  const off = disabled || !content;

  const show = () => {
    const r = ref.current?.getBoundingClientRect();
    if (off || !r) return;
    setAt(
      side === 'bottom'
        ? { left: r.left + r.width / 2, top: r.bottom + 8, x: '-50%', y: 0 }
        : { left: r.right + 8, top: r.top + r.height / 2, x: 0, y: '-50%' }
    );
  };
  const hide = () => setAt(null);

  return (
    <div
      ref={ref}
      className={`flex items-center ${className}`}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onMouseDown={hide}
    >
      {children}
      {at &&
        !off &&
        createPortal(
          <motion.div
            role="tooltip"
            initial={{ opacity: 0, x: at.x, y: at.y }}
            animate={{ opacity: 1, x: at.x, y: at.y }}
            style={{ position: 'fixed', left: at.left, top: at.top }}
            className="z-[10001] pointer-events-none px-2 py-1.5 text-[11px] font-semibold text-foreground whitespace-nowrap rounded-md bg-card border border-border shadow-md"
          >
            {content}
          </motion.div>,
          document.body
        )}
    </div>
  );
}
