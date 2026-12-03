import { useEffect, useRef, useState } from 'react';

/**
 * Drag handle on the edge of a side panel.
 *
 * At rest only the cursor shows it is there. On hover (after a short delay,
 * so passing over it does not flash) a thin line lights up along the edge
 * with a grip in the middle; while dragging both stay lit.
 *
 * - side: which edge of the panel it sits on ('right' | 'left')
 * - onResizeStart(): the drag begins
 * - onResize(clientX): called on every pointer move while dragging
 * - onResizeEnd(): called once when the drag ends
 * - onReset(): double click
 * - onNudge(delta): arrow keys (16px, 48px with Shift) when focused
 */
export default function ResizeHandle({
  side = 'right',
  onResizeStart,
  onResize,
  onResizeEnd,
  onReset,
  onNudge,
  label,
  className = '',
}) {
  const [dragging, setDragging] = useState(false);
  const handlers = useRef({ onResize, onResizeEnd });
  useEffect(() => {
    handlers.current = { onResize, onResizeEnd };
  });

  useEffect(() => {
    if (!dragging) return undefined;
    const move = (e) => handlers.current.onResize?.(e.clientX);
    const up = () => {
      setDragging(false);
      handlers.current.onResizeEnd?.();
    };
    const { cursor, userSelect } = document.body.style;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      document.body.style.cursor = cursor;
      document.body.style.userSelect = userSelect;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [dragging]);

  const onKeyDown = (e) => {
    if (!onNudge || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    const step = e.shiftKey ? 48 : 16;
    // the arrow points where the edge moves
    const toward = e.key === 'ArrowRight' ? 1 : -1;
    onNudge(side === 'right' ? toward * step : -toward * step);
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      title={label}
      tabIndex={onNudge ? 0 : -1}
      data-dragging={dragging || undefined}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        onResizeStart?.();
        setDragging(true);
      }}
      onDoubleClick={onReset}
      onKeyDown={onKeyDown}
      className={`group/resize absolute top-0 bottom-0 z-50 w-3 cursor-col-resize touch-none outline-none ${
        side === 'right' ? '-right-1.5' : '-left-1.5'
      } ${className}`}
    >
      {/* the line along the edge */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-primary/70 opacity-0 transition-opacity duration-150 group-hover/resize:opacity-100 group-hover/resize:delay-150 group-focus-visible/resize:opacity-100 group-data-[dragging]/resize:opacity-100 group-data-[dragging]/resize:delay-0"
      />
      {/* the grip in the middle */}
      <span
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-9 w-1.5 -translate-x-1/2 -translate-y-1/2 scale-y-50 rounded-full bg-primary opacity-0 shadow-[0_0_0_3px_var(--background)] transition-[opacity,transform] duration-200 group-hover/resize:scale-y-100 group-hover/resize:opacity-100 group-hover/resize:delay-150 group-focus-visible/resize:scale-y-100 group-focus-visible/resize:opacity-100 group-data-[dragging]/resize:scale-y-100 group-data-[dragging]/resize:opacity-100 group-data-[dragging]/resize:delay-0"
      />
    </div>
  );
}
