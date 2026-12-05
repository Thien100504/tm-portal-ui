import { AnimatePresence, motion } from 'framer-motion';

// The value and its field swap with a short fade; both are the same height and
// start at the same x, so the panel does not jump when editing starts
const swap = {
  initial: { opacity: 0, y: 3 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -3 },
  transition: { duration: 0.14, ease: 'easeOut' },
};

/**
 * One property of the task: the label on the left, the value on the right, or
 * its field while editing (`edit` left out: the value stays read-only).
 * `after` is a note under it in both modes.
 */
export function PropertyRow({
  icon: Icon,
  label,
  editing,
  view,
  edit,
  hint,
  after,
  danger = false,
}) {
  const showField = editing && edit;
  return (
    <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-start gap-2 py-0.5">
      <div
        className={`flex items-center gap-2 h-[38px] text-[12px] ${
          danger ? 'text-[color:var(--color-destructive)]' : 'text-muted-foreground'
        }`}
      >
        {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
        <span className="truncate">{label}</span>
      </div>
      <div className="min-w-0">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={showField ? 'edit' : 'view'} {...swap}>
            {showField ? (
              edit
            ) : (
              <div className="min-h-[38px] flex items-center gap-2 px-3 text-[13px] text-foreground min-w-0">
                {view}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
        {hint && <p className="text-[10px] text-muted-foreground mt-1 px-3">{hint}</p>}
        {after && <div className="px-3">{after}</div>}
      </div>
    </div>
  );
}

/** A titled block of the Details tab, under a thin rule. */
export function Section({ icon: Icon, title, action, children }) {
  return (
    <section className="mt-5 pt-4 border-t border-border/60">
      <div className="flex items-center justify-between mb-2 min-h-7">
        <h3 className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
          {Icon && <Icon className="w-3.5 h-3.5 text-muted-foreground" />}
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** What an empty value reads as. */
export function Empty({ children }) {
  return <span className="text-muted-foreground">{children}</span>;
}
