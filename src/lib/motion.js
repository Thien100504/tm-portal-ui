/**
 * The app's spring at a "bounce" setting (Settings → Bounce, 0–100):
 * 0 settles without overshoot, 100 overshoots clearly and takes a little longer.
 * Used as the default transition of every framer-motion element (MotionConfig
 * in ThemeProvider) and by the elements that set their own transition.
 */
export function springAt(level = 70) {
  const k = Math.min(100, Math.max(0, Number(level) || 0)) / 100;
  return { type: 'spring', bounce: k * 0.55, duration: 0.28 + k * 0.27 };
}

// The Bounce setting as ThemeProvider last applied it, for transitions that add
// something of their own (a delay): framer-motion uses a component's
// `transition` instead of MotionConfig's, it does not merge the two.
let currentLevel = 70;
export function setCurrentMotionLevel(level) {
  currentLevel = level;
}

/** The app's spring at the current Bounce setting, plus e.g. `{ delay }`. */
export function springWith(extra = {}) {
  return { ...springAt(currentLevel), ...extra };
}
