/**
 * Drops like oil on water drifting behind the app: positions, drift and the
 * push a click gives them. Pure functions over plain objects, so the drawing component can
 * step them in one animation frame loop and the tests can step them by hand.
 */

const TAU = Math.PI * 2;
export const PUSH_RADIUS = 280; // px around a click that bubbles feel
export const HOVER_RADIUS = 160; // px around the cursor that bubbles lean away from
const KICK = 420; // px/s given to a bubble right at the click
const KICK_DECAY = 1.6; // per second: how fast a push fades back to the drift

/** How many bubbles fit the screen: fewer on small screens. */
export function bubbleCount(width) {
  return width < 768 ? 7 : 12;
}

/**
 * Bubbles spread over the screen, each drifting its own way.
 * `random` is injectable so tests get the same bubbles every run.
 */
export function createBubbles(width, height, count = bubbleCount(width), random = Math.random) {
  return Array.from({ length: count }, (_, i) => {
    const angle = random() * TAU;
    const speed = 0.6 + random() * 0.8; // times the base speed
    return {
      id: i,
      x: random() * width,
      y: random() * height,
      r: 16 + random() ** 1.8 * 74, // radius, px: many small drops, a few large
      dx: Math.cos(angle) * speed, // drift direction and speed
      dy: Math.sin(angle) * speed,
      kx: 0, // push from a click, fades out
      ky: 0,
      pulse: 0, // 1 right after a click, back to 0: a short swell
      phase: random() * TAU, // the slow wobble starts at different points
      tone: i % 3, // 0 primary, 1 ai, 2 accent
    };
  });
}

/** Base drift in px/s for the Bounce (motion level) setting, 0-100. */
export function baseSpeed(motionLevel = 70) {
  return 10 + (Math.max(0, Math.min(100, motionLevel)) / 100) * 22;
}

/**
 * Move every bubble by `dt` seconds: drift, the fading push, a slow wobble and,
 * near the cursor, a lean away from it. A bubble leaving one side comes back on
 * the other, fully outside the screen, so it never pops into view.
 */
export function stepBubbles(
  bubbles,
  dt,
  width,
  height,
  { speed = baseSpeed(), pointer = null, time = 0 } = {}
) {
  const fade = Math.exp(-KICK_DECAY * dt);
  for (const b of bubbles) {
    let vx = b.dx * speed + b.kx;
    let vy = b.dy * speed + b.ky;
    vx += Math.cos(time * 0.4 + b.phase) * speed * 0.35;
    vy += Math.sin(time * 0.3 + b.phase) * speed * 0.35;
    if (pointer) {
      const ox = b.x - pointer.x;
      const oy = b.y - pointer.y;
      const d = Math.hypot(ox, oy);
      if (d > 0 && d < HOVER_RADIUS) {
        const lean = (1 - d / HOVER_RADIUS) * speed * 2.5;
        vx += (ox / d) * lean;
        vy += (oy / d) * lean;
      }
    }
    b.x += vx * dt;
    b.y += vy * dt;
    b.kx *= fade;
    b.ky *= fade;
    b.pulse *= fade;
    if (b.x < -b.r) b.x = width + b.r;
    else if (b.x > width + b.r) b.x = -b.r;
    if (b.y < -b.r) b.y = height + b.r;
    else if (b.y > height + b.r) b.y = -b.r;
  }
  return bubbles;
}

/**
 * A click at (x, y): bubbles within PUSH_RADIUS are pushed away from it, harder
 * the closer they are, and swell for a moment. Returns how many were touched.
 */
export function pushBubbles(bubbles, x, y, strength = 1) {
  let touched = 0;
  for (const b of bubbles) {
    const ox = b.x - x;
    const oy = b.y - y;
    const d = Math.hypot(ox, oy);
    if (d >= PUSH_RADIUS + b.r * 0.5) continue;
    const force = (1 - Math.min(d, PUSH_RADIUS) / PUSH_RADIUS) * KICK * strength;
    // a click right on the centre still sends the bubble somewhere
    const ux = d > 0 ? ox / d : Math.cos(b.phase);
    const uy = d > 0 ? oy / d : Math.sin(b.phase);
    b.kx += ux * force;
    b.ky += uy * force;
    b.pulse = Math.min(1, b.pulse + 0.4 + 0.6 * (1 - Math.min(d, PUSH_RADIUS) / PUSH_RADIUS));
    touched += 1;
  }
  return touched;
}
