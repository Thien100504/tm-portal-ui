import { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { MotionConfig } from 'framer-motion';
import { ThemeContext } from './ThemeContext';
import { setCurrentMotionLevel, springAt } from '@/lib/motion';
import { bgEffectOf } from './themeConstants';

const LS = 'tm-theme-v1';
// The user guide (/docs/, VitePress) keeps light / dark under this key on the
// same site: both read and write it, so the app and the guide never disagree
const SHARED_KEY = 'vitepress-theme-appearance';
const toShared = (mode) => (mode === 'system' ? 'auto' : mode);
const fromShared = (value) =>
  value === 'dark' || value === 'light' ? value : value === 'auto' ? 'system' : null;

const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

const DEFAULTS = {
  mode: 'system', // follow the device until the user picks light or dark
  style: 'standard',
  transparency: 55,
  blur: 60,
  motionLevel: 70,
  motion: true,
  bgGrid: true,
  bgEffect: 'bubbles', // none | glow (cursor glow) | bubbles: one at a time
  accent: 'violet',
  radius: 8,
};

export function ThemeProvider({ children }) {
  const [state, setState] = useState(() => {
    try {
      const raw = localStorage.getItem(LS);
      const stored = raw ? JSON.parse(raw) : {};
      const { mouseGlow: _glow, bubbles: _bubbles, ...rest } = stored; // the two old switches
      const saved = { ...DEFAULTS, ...rest, bgEffect: bgEffectOf(stored) };
      // a choice made in the guide counts too (it is the latest of the two)
      const shared = fromShared(localStorage.getItem(SHARED_KEY));
      return shared ? { ...saved, mode: shared } : saved;
    } catch {
      /* Silently ignore */
    }
    return DEFAULTS;
  });

  const theme = state.mode;
  const glassMode = state.style === 'glass';

  useLayoutEffect(() => {
    const root = document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      root.classList.remove('light', 'dark');
      let actualMode = state.mode;
      if (actualMode === 'system') {
        actualMode = mediaQuery.matches ? 'dark' : 'light';
      }
      root.classList.add(actualMode);
      root.classList.toggle('theme-glass', state.style === 'glass');
      root.classList.toggle('theme-sketch', state.style === 'sketch');
      root.classList.toggle('motion-reduced', !state.motion);
      root.dataset.accent = state.accent;
      root.style.setProperty('--glass-transparency', String(state.transparency));
      root.style.setProperty('--glass-blur-level', String(state.blur));
      root.style.setProperty('--motion-level', String(state.motionLevel));
      setCurrentMotionLevel(state.motionLevel);
      root.style.setProperty('--radius', `${state.radius}px`);
    };

    applyTheme();

    const listener = () => {
      if (state.mode === 'system') {
        if (document.startViewTransition && state.motion) {
          document.startViewTransition(() => flushSync(() => applyTheme()));
        } else {
          applyTheme();
        }
      }
    };
    mediaQuery.addEventListener('change', listener);

    try {
      localStorage.setItem(LS, JSON.stringify(state));
      localStorage.setItem(SHARED_KEY, toShared(state.mode));
    } catch {
      /* Silently ignore */
    }

    return () => mediaQuery.removeEventListener('change', listener);
  }, [state]);

  const setWithTransition = (k, v) => {
    if (!document.startViewTransition || !state.motion) {
      setState((s) => ({ ...s, [k]: v }));
      return;
    }

    // Only animate visual layout/color changes
    if (['mode', 'style', 'accent'].includes(k)) {
      document.documentElement.classList.add('is-transitioning');
      const transition = document.startViewTransition(() => {
        flushSync(() => {
          setState((s) => ({ ...s, [k]: v }));
        });
      });
      transition.finished.finally(() => {
        document.documentElement.classList.remove('is-transitioning');
      });
    } else {
      setState((s) => ({ ...s, [k]: v }));
    }
  };

  const _set = (k, v) => setState((s) => ({ ...s, [k]: v }));

  // the guide open in another tab changed it: follow
  useLayoutEffect(() => {
    const onStorage = (e) => {
      if (e.key !== SHARED_KEY) return;
      const mode = fromShared(e.newValue);
      if (mode) setState((s) => (s.mode === mode ? s : { ...s, mode }));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // what is on screen: 'system' resolved to the device's light or dark
  const [deviceDark, setDeviceDark] = useState(systemDark);
  useLayoutEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setDeviceDark(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  const resolvedTheme = theme === 'system' ? (deviceDark ? 'dark' : 'light') : theme;

  return (
    <ThemeContext.Provider
      value={{
        ...state,
        setMode: (m) => setWithTransition('mode', m),
        setStyle: (s) => setWithTransition('style', s),
        setTransparency: (n) => setWithTransition('transparency', n),
        setBlur: (n) => setWithTransition('blur', n),
        setMotionLevel: (n) => setWithTransition('motionLevel', n),
        setMotion: (b) => setWithTransition('motion', b),
        setBgGrid: (b) => setWithTransition('bgGrid', b),
        setBgEffect: (v) => setWithTransition('bgEffect', v),
        setAccent: (a) => setWithTransition('accent', a),
        setRadius: (n) => setWithTransition('radius', n),
        toggleTheme: () => setWithTransition('mode', resolvedTheme === 'dark' ? 'light' : 'dark'),
        toggleGlassMode: () =>
          setWithTransition('style', state.style === 'glass' ? 'standard' : 'glass'),
        theme,
        resolvedTheme,
        glassMode,
      }}
    >
      {/* every animated element moves with the Bounce setting, unless it sets
          its own transition; with Motion off, framer-motion stops too */}
      <MotionConfig
        transition={springAt(state.motionLevel)}
        reducedMotion={state.motion ? 'user' : 'always'}
      >
        {children}
      </MotionConfig>
    </ThemeContext.Provider>
  );
}
