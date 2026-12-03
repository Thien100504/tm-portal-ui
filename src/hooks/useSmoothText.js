import { useEffect, useRef, useState } from 'react';
import { commonPrefix, revealStep, safeCut } from '@/lib/smoothText';

/**
 * The part of a streamed `text` to show now, revealed at a steady pace (see
 * lib/smoothText). `live` while more text may arrive. With `enabled` false
 * (motion turned off) the text is shown as it comes.
 * Returns { shown, revealing }.
 */
export function useSmoothText(text, { live, enabled }) {
  const [len, setLen] = useState(0);
  const pos = useRef(0);
  const shownText = useRef('');
  const target = useRef(text);
  const isLive = useRef(live);
  const frame = useRef(0);
  const last = useRef(0);

  useEffect(() => {
    target.current = text;
    isLive.current = live;
    if (!enabled) return undefined;
    // the reply was rewritten before what is shown (e.g. a marker became a
    // label): keep the part that is still the same and go on from there
    const same = commonPrefix(shownText.current, text);
    if (same < shownText.current.length) {
      pos.current = same;
      shownText.current = text.slice(0, same);
      setLen(same);
    }
    if (frame.current || pos.current >= text.length) return undefined;

    const tick = (now) => {
      const dt = last.current ? now - last.current : 16;
      last.current = now;
      const goal = target.current.length;
      pos.current = revealStep(pos.current, goal, dt, isLive.current);
      const next = Math.floor(pos.current);
      shownText.current = safeCut(target.current, next);
      setLen(next);
      if (pos.current < goal) {
        frame.current = requestAnimationFrame(tick);
      } else {
        frame.current = 0;
        last.current = 0;
      }
    };
    frame.current = requestAnimationFrame(tick);
    return undefined;
  }, [text, live, enabled]);

  // stop the loop when the message goes away
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    },
    []
  );

  if (!enabled) return { shown: text, revealing: false };
  const shown = safeCut(text, len);
  return { shown, revealing: shown.length < text.length };
}
