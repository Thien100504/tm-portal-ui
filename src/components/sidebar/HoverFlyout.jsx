import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Kanban, ExternalLink } from 'lucide-react';

/**
 * A panel that opens beside its trigger on hover (and on click with
 * toggleOnClick), as the collapsed sidebar's projects and workspaces do.
 * render(close) gives the panel's content.
 */
export function HoverFlyout({ children, render, toggleOnClick = false, className = 'w-52' }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const timer = useRef(null);
  const triggerRef = useRef(null);

  const show = () => {
    clearTimeout(timer.current);
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setPos({ top: rect.top, left: rect.right + 12 });
    }
    setOpen(true);
  };
  const hide = () => {
    timer.current = setTimeout(() => setOpen(false), 180);
  };
  const close = () => {
    clearTimeout(timer.current);
    setOpen(false);
  };

  // Attach ref and events directly to the child to avoid extra DOM nodes
  const trigger = React.cloneElement(children, {
    ref: triggerRef,
    onMouseEnter: show,
    onMouseLeave: hide,
    ...(toggleOnClick && { onClick: () => (open ? close() : show()), 'aria-expanded': open }),
  });

  return (
    <>
      {trigger}
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              key="flyout"
              initial={{ opacity: 0, x: -6, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -6, scale: 0.97 }}
              onMouseEnter={show}
              onMouseLeave={hide}
              style={{ position: 'fixed', top: pos.top, left: pos.left, zIndex: 9999 }}
              className={`${className} bg-popover border border-border rounded-xl shadow-2xl p-1.5 glass-surface`}
            >
              {render(close)}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}

export function ProjectsHoverWrapper({ enabled, popup, children }) {
  if (!enabled) return children;
  return (
    <HoverFlyout
      render={(close) => (
        <>
          <p className="px-2.5 py-1 text-[9px] font-mono font-semibold uppercase tracking-widest text-muted-foreground/70">
            Projects
          </p>
          <div className="space-y-0.5 py-0.5">
            {popup.projects.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  popup.onNavigate(p.id);
                  close();
                }}
                className="flex items-center gap-2.5 w-full text-left px-2.5 py-2 rounded-lg text-xs text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors group"
              >
                <div className="w-5 h-5 rounded-md bg-[color:var(--color-ai)]/10 text-[color:var(--color-ai)] flex items-center justify-center font-bold text-[10px] shrink-0">
                  {p.name.charAt(0).toUpperCase()}
                </div>
                <span className="truncate flex-1 font-medium">{p.name}</span>
                <Kanban className="w-3 h-3 opacity-0 group-hover:opacity-50 shrink-0 transition-opacity" />
              </button>
            ))}
          </div>
          <div className="border-t border-border/60 mt-1 pt-1 px-1">
            <button
              onClick={() => {
                popup.onViewAll();
                close();
              }}
              className="flex items-center gap-2 w-full text-left px-2 py-1.5 rounded-lg text-[11px] font-medium text-[color:var(--color-ai)] hover:bg-[color:var(--color-ai)]/10 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {popup.viewAllLabel}
            </button>
          </div>
        </>
      )}
    >
      {children}
    </HoverFlyout>
  );
}
