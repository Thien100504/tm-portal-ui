export const ACCENTS = {
  violet: { label: 'Violet', hue: 285, swatch: 'oklch(0.65 0.22 285)' },
  indigo: { label: 'Indigo', hue: 265, swatch: 'oklch(0.6 0.2 265)' },
  blue: { label: 'Blue', hue: 240, swatch: 'oklch(0.62 0.2 240)' },
  teal: { label: 'Teal', hue: 195, swatch: 'oklch(0.68 0.14 195)' },
  rose: { label: 'Rose', hue: 12, swatch: 'oklch(0.65 0.22 12)' },
  amber: { label: 'Amber', hue: 65, swatch: 'oklch(0.75 0.17 65)' },
};

/** Background effects: one at a time. */
export const BG_EFFECTS = ['none', 'glow', 'bubbles'];

/**
 * The background effect from saved settings. Before it was one choice there
 * were two switches (mouseGlow, bubbles, both on by default): bubbles win, then
 * the cursor glow, else none.
 */
export function bgEffectOf(saved = {}) {
  if (BG_EFFECTS.includes(saved.bgEffect)) return saved.bgEffect;
  if (saved.bubbles !== false) return 'bubbles';
  if (saved.mouseGlow !== false) return 'glow';
  return 'none';
}
