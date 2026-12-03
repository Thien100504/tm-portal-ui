/**
 * Smooth reveal of a streamed reply. The model's text arrives in bursts (a few
 * words, then sometimes a whole sentence at once); showing each burst as it
 * lands makes the reply jump. Instead the text is revealed at a steady pace
 * that speeds up when it falls behind, so it never lags far.
 */

const BASE_RATE = 90; // characters per second while the reply streams
const LIVE_LAG = 0.4; // never more than ~0.4 s behind while it streams
const DONE_LAG = 0.25; // once it has all arrived, catch up within ~0.25 s

/**
 * How far into the text to show after `dtMs` milliseconds.
 * @param {number} pos     characters shown so far (may be fractional)
 * @param {number} length  characters received
 * @param {number} dtMs    time since the last frame
 * @param {boolean} live   whether more text may still arrive
 */
export function revealStep(pos, length, dtMs, live) {
  const backlog = length - pos;
  if (backlog <= 0) return length;
  const rate = live
    ? Math.max(BASE_RATE, backlog / LIVE_LAG)
    : Math.max(BASE_RATE * 2, backlog / DONE_LAG);
  // a long pause between frames (a background tab) must not jump past the end
  const step = (rate * Math.min(dtMs, 100)) / 1000;
  return Math.min(length, pos + step);
}

/** The first `n` characters, never cutting an emoji's surrogate pair in two. */
export function safeCut(text, n) {
  let end = Math.max(0, Math.min(text.length, Math.floor(n)));
  const code = text.charCodeAt(end - 1);
  if (end < text.length && code >= 0xd800 && code <= 0xdbff) end += 1;
  return text.slice(0, end);
}

/** Length of the common start of two strings (the reply may be rewritten, e.g. a marker). */
export function commonPrefix(a, b) {
  const max = Math.min(a.length, b.length);
  let i = 0;
  while (i < max && a.charCodeAt(i) === b.charCodeAt(i)) i += 1;
  return i;
}
