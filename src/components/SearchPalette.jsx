import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  CornerDownLeft,
  Folder,
  Loader2,
  Search,
  User,
  X,
} from 'lucide-react';
import { useDebounce } from '@/hooks/useDebounce';
import { useActiveWorkspace } from '@/hooks/useActiveWorkspace';
import { useCommands } from '@/hooks/useCommands';
import { matchCommands } from '@/lib/commands';
import searchService from '@/services/searchService';
import { keyLabels } from '@/lib/platform';
import { findMatch } from '@/lib/textMatch';

/** The text with the part that matches the query emphasised (same rule as the search). */
function Highlight({ text, query }) {
  const match = findMatch(text, query);
  if (!match) return text;
  const [start, end] = match;
  return (
    <>
      {text.slice(0, start)}
      <mark className="bg-transparent text-[color:var(--color-ai)] font-semibold">
        {text.slice(start, end)}
      </mark>
      {text.slice(end)}
    </>
  );
}

/** A key cap in the hint bar: same height for icons and text, a soft bottom edge. */
function Key({ children, label }) {
  return (
    <kbd
      aria-label={label}
      className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-border bg-background px-1.5 font-sans text-[10px] font-semibold leading-none text-foreground/70 shadow-[inset_0_-1px_0_0_var(--border)]"
    >
      {children}
    </kbd>
  );
}

/**
 * The search box in the middle of the page (Ctrl/⌘+K or the sidebar's search
 * button): what the app can do (open a page, run an action — matched as you
 * type, a few suggested before), then the projects, tasks and members of the
 * active workspace; picked with the mouse or ↑ ↓ Enter, closed with Esc or a
 * click outside.
 */
export default function SearchPalette({ open, onClose, onNavigate }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { activeWorkspace } = useActiveWorkspace();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const dialogRef = useRef(null);
  const debounced = useDebounce(query.trim(), 250);
  const wsId = activeWorkspace?.id;
  const keys = keyLabels();

  const { data, isFetching } = useQuery({
    queryKey: ['global-search', debounced, wsId],
    queryFn: () => searchService.globalSearch(debounced, wsId),
    enabled: open && debounced.length > 0 && !!wsId,
    staleTime: 60_000,
    // keep the last results on screen while the next ones load: the list no
    // longer collapses and grows again at every keystroke
    placeholderData: keepPreviousData,
  });

  const commands = useCommands();

  // one flat list, so ↑ ↓ walk across the groups; commands answer at once,
  // data once the search returns
  const commandItems = useMemo(
    () =>
      matchCommands(commands, query).map((c) => ({
        key: `c-${c.id}`,
        group: 'commands',
        icon: c.icon,
        title: c.title,
        run: c.run,
      })),
    [commands, query]
  );
  const dataItems = useMemo(() => {
    if (!debounced || !data) return [];
    return [
      ...(data.projects || []).map((p) => ({
        key: `p-${p.id}`,
        group: 'projects',
        icon: Folder,
        title: p.name,
        path: `/projects/${p.id}`,
      })),
      ...(data.tasks || []).map((task) => ({
        key: `t-${task.id}`,
        group: 'tasks',
        icon: CheckSquare,
        title: task.title,
        sub: task.project_name,
        path: `/projects/${task.project_id}/kanban?taskId=${task.id}`,
      })),
      ...(data.users || []).map((u) => ({
        key: `u-${u.id}`,
        group: 'members',
        icon: User,
        title: u.name,
        sub: u.email,
        path: '/workspace-settings',
      })),
    ];
  }, [data, debounced]);
  const items = useMemo(() => [...commandItems, ...dataItems], [commandItems, dataItems]);

  // a fresh box each time it opens (the input takes focus as it mounts)
  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActive(0);
  }, [open]);

  useEffect(() => setActive(0), [query, debounced]);

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const go = (item) => {
    if (!item) return;
    if (item.run) {
      onClose({ navigated: true });
      onNavigate?.();
      item.run();
      return;
    }
    onClose({ navigated: true }); // the new page keeps focus
    onNavigate?.(); // e.g. close the mobile sidebar so the page shows
    navigate(item.path);
  };

  // the results shown are those of what is typed, not of the previous query
  const settled = query.trim() === debounced && !isFetching;

  const onKeyDown = (e) => {
    // Enter or arrows that confirm an IME composition (Telex, VNI...) are not ours
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'Tab') {
      // keep focus inside the dialog (aria-modal alone does not)
      const focusable = [
        ...(dialogRef.current?.querySelectorAll('input, button:not([tabindex="-1"])') || []),
      ];
      const at = focusable.indexOf(document.activeElement);
      const next = (at + (e.shiftKey ? -1 : 1) + focusable.length) % focusable.length;
      e.preventDefault();
      focusable[next]?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown' && items.length) {
      e.preventDefault();
      setActive((i) => (i + 1) % items.length);
    } else if (e.key === 'ArrowUp' && items.length) {
      e.preventDefault();
      setActive((i) => (i - 1 + items.length) % items.length);
    } else if (e.key === 'Enter' && e.target === inputRef.current) {
      e.preventDefault();
      // a command is ready at once; data results once they match what is typed
      if (items[active]?.run || settled) go(items[active]);
    }
  };

  const loading = isFetching || (query.trim() && query.trim() !== debounced);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          data-search-backdrop
          className="fixed inset-0 z-[10000] flex items-start justify-center px-4 pt-[12vh] bg-black/40 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            // framer-motion animates it; Liquid Glass' CSS dialog animation
            // would shift it by half its size (see index.css)
            data-own-motion
            data-search-palette
            aria-modal="true"
            aria-label={t('search.title')}
            className="w-full max-w-2xl bg-card border border-border rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[70vh]"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            onKeyDown={onKeyDown}
          >
            {/* input */}
            <div className="flex items-center gap-3 px-5 border-b border-border">
              <Search className="w-5 h-5 shrink-0 text-[color:var(--color-ai)]" />
              <input
                ref={inputRef}
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('search.placeholder')}
                aria-label={t('search.placeholder')}
                role="combobox"
                aria-expanded={items.length > 0}
                aria-controls="search-palette-results"
                aria-activedescendant={items[active] ? `sp-${items[active].key}` : undefined}
                className="flex-1 min-w-0 h-14 bg-transparent border-none outline-none text-base text-foreground placeholder:text-muted-foreground"
              />
              {loading ? (
                <Loader2 className="w-4 h-4 shrink-0 animate-spin text-muted-foreground" />
              ) : query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label={t('search.clear')}
                  className="p-1 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : null}
            </div>

            {/* results */}
            <div
              ref={listRef}
              id="search-palette-results"
              role="listbox"
              aria-busy={loading}
              className={`flex-1 min-h-[8.5rem] overflow-y-auto scrollbar-thin p-2 transition-opacity duration-150 ${
                loading && dataItems.length ? 'opacity-60' : ''
              }`}
            >
              {!items.length && !debounced ? (
                <p className="py-10 text-center text-[13px] text-muted-foreground">
                  {t('search.hint')}
                </p>
              ) : !items.length && loading ? (
                <p className="py-10 flex items-center justify-center gap-2 text-[13px] text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t('search.searching')}
                </p>
              ) : !items.length ? (
                <p className="py-10 text-center text-[13px] text-muted-foreground">
                  {t('search.no_results', { query: debounced })}
                </p>
              ) : (
                ['commands', 'projects', 'tasks', 'members'].map((group) => {
                  const rows = items
                    .map((item, i) => ({ item, i }))
                    .filter(({ item }) => item.group === group);
                  if (!rows.length) return null;
                  return (
                    <div key={group} role="group" aria-labelledby={`sp-group-${group}`}>
                      <p
                        id={`sp-group-${group}`}
                        role="presentation"
                        className="px-3 pt-3 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground"
                      >
                        {t(`search.groups.${group}`)}
                      </p>
                      {rows.map(({ item, i }) => {
                        const Icon = item.icon;
                        const on = i === active;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            id={`sp-${item.key}`}
                            role="option"
                            aria-selected={on}
                            tabIndex={-1}
                            data-index={i}
                            onMouseMove={() => setActive(i)}
                            onClick={() => go(item)}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                              on ? 'bg-[color:var(--color-ai)]/10' : 'hover:bg-muted/50'
                            }`}
                          >
                            <span
                              className={`w-8 h-8 shrink-0 rounded-lg flex items-center justify-center ${
                                on
                                  ? 'bg-[color:var(--color-ai)]/15 text-[color:var(--color-ai)]'
                                  : 'bg-muted text-muted-foreground'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[14px] font-medium text-foreground truncate">
                                <Highlight text={item.title} query={debounced} />
                              </span>
                              {item.sub && (
                                <span className="block text-[12px] text-muted-foreground truncate">
                                  <Highlight text={item.sub} query={debounced} />
                                </span>
                              )}
                            </span>
                            {on && (
                              <CornerDownLeft className="w-4 h-4 shrink-0 text-[color:var(--color-ai)]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })
              )}
              {/* commands are listed, data is still on its way */}
              {debounced && loading && !dataItems.length && items.length > 0 && (
                <p className="px-3 py-3 flex items-center gap-2 text-[12px] text-muted-foreground">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {t('search.searching')}
                </p>
              )}
            </div>

            {/* keys: only when there is a result to move to */}
            <div
              data-search-keys
              className={`${items.length ? 'sm:flex' : ''} hidden items-center justify-between gap-4 px-4 py-2 border-t border-border/60 text-[11px] text-muted-foreground`}
            >
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <span className="flex items-center gap-0.5">
                    <Key label="↑">
                      <ArrowUp className="w-3 h-3" />
                    </Key>
                    <Key label="↓">
                      <ArrowDown className="w-3 h-3" />
                    </Key>
                  </span>
                  {t('search.keys.move')}
                </span>
                <span className="flex items-center gap-1.5">
                  <Key label={keys.enter}>
                    <CornerDownLeft className="w-3 h-3" />
                  </Key>
                  {t('search.keys.open')}
                </span>
                <span className="flex items-center gap-1.5">
                  <Key>Esc</Key>
                  {t('search.keys.close')}
                </span>
              </div>
              <span className="tabular-nums">{t('search.count', { count: items.length })}</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
