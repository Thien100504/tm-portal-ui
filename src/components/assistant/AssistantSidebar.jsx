import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { differenceInCalendarDays } from 'date-fns';
import { randomId } from '@/lib/clientId';
import { useSmoothText } from '@/hooks/useSmoothText';
import {
  ArrowDown,
  ArrowLeft,
  Bot,
  BotOff,
  Check,
  Loader2,
  MessageSquarePlus,
  MoreHorizontal,
  Pencil,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import CustomSelect from '@/components/ui/CustomSelect';
import ResizeHandle from '@/components/ui/ResizeHandle';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { useActiveWorkspace } from '@/hooks/useActiveWorkspace';
import { useAiStatus } from '@/hooks/useAiStatus';
import { getApiError } from '@/lib/apiError';
import { extractConfirms, renderMarkers } from '@/lib/chatMarkers';
import ChatMarkdown from './ChatMarkdown';
import ConfirmCard from './ConfirmCard';
import chatService from '@/services/chatService';
import projectService from '@/services/projectService';
import { useAssistantStore } from '@/store/assistantStore';
import { useTheme } from '@/contexts/useTheme';

import { springWith } from '@/lib/motion';
const WORKSPACE = 'workspace';
const PANEL_WIDTH = 380; // lg and up, until the user drags the edge
const PANEL_MIN = 320;
const PANEL_MAX = 760;
const WIDTH_KEY = 'assistant-width';
// never more than 60% of the window, so the page stays usable
const clampPanel = (w) =>
  Math.round(
    Math.min(
      Math.max(w, PANEL_MIN),
      Math.max(PANEL_MIN, Math.min(PANEL_MAX, window.innerWidth * 0.6))
    )
  );
const savedPanelWidth = () => {
  const saved = parseInt(localStorage.getItem(WIDTH_KEY), 10);
  return Number.isFinite(saved) ? clampPanel(saved) : PANEL_WIDTH;
};
const GLASS_GAP = 14; // the Glass theme floats the panel 14px off the edge
const TITLE_LENGTH = 60;

function routeProjectId(pathname) {
  return pathname.match(/\/projects\/([a-f0-9-]+)/i)?.[1] || null;
}

/** today / yesterday / week / older, from the session's last activity */
function ageGroup(dateStr) {
  const days = differenceInCalendarDays(new Date(), new Date(dateStr));
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return 'week';
  return 'older';
}

// ─── Not configured ──────────────────────────────────────────────────────────

/** Shown while the server has no AI key: chats can be read, not continued. */
function NotConfiguredNotice() {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      className="mx-3 mt-3 flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-[11px]"
    >
      <BotOff className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
      <div>
        <p className="font-semibold text-foreground">{t('assistant.not_configured_title')}</p>
        <p className="text-muted-foreground mt-0.5">{t('assistant.not_configured_desc')}</p>
      </div>
    </div>
  );
}

// ─── Session list ────────────────────────────────────────────────────────────

function SessionRow({ session, onOpen }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [mode, setMode] = useState('view'); // view | rename | confirm-delete
  const [title, setTitle] = useState(session.title || '');
  const [busy, setBusy] = useState(false);

  const refresh = () => qc.invalidateQueries({ queryKey: ['chatSessions'] });

  const rename = async () => {
    const next = title.trim();
    if (!next || next === session.title) return setMode('view');
    setBusy(true);
    try {
      await chatService.renameSession(session.id, next);
      await refresh();
      setMode('view');
    } catch (err) {
      toast.error(getApiError(err, t('common.error')));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await chatService.deleteSession(session.id);
      qc.removeQueries({ queryKey: ['chatMessages', session.id] });
      await refresh();
      toast.success(t('assistant.deleted'));
    } catch (err) {
      toast.error(getApiError(err, t('common.error')));
      setBusy(false);
    }
  };

  if (mode === 'rename') {
    return (
      <div className="flex items-center gap-1 px-2 py-1.5">
        <input
          autoFocus
          value={title}
          maxLength={255}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') rename();
            if (e.key === 'Escape') setMode('view');
          }}
          aria-label={t('assistant.rename')}
          className="flex-1 min-w-0 bg-background border border-border rounded-md px-2 py-1 text-[12px] outline-none focus:border-[color:var(--color-ai)]"
        />
        <Button
          size="icon"
          variant="ghost"
          className="w-7 h-7"
          onClick={rename}
          disabled={busy}
          aria-label={t('common.save')}
        >
          {busy ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Check className="w-3.5 h-3.5" />
          )}
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="w-7 h-7"
          onClick={() => setMode('view')}
          aria-label={t('common.cancel')}
        >
          <X className="w-3.5 h-3.5" />
        </Button>
      </div>
    );
  }

  if (mode === 'confirm-delete') {
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-destructive/5 rounded-md">
        <p className="flex-1 min-w-0 text-[11px] text-foreground truncate">
          {t('assistant.delete_confirm', { title: session.title || t('chatbot.conversation') })}
        </p>
        <Button size="sm" variant="destructive" onClick={remove} disabled={busy}>
          {busy && <Loader2 className="w-3 h-3 animate-spin" />}
          {t('common.delete')}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setMode('view')} disabled={busy}>
          {t('common.cancel')}
        </Button>
      </div>
    );
  }

  return (
    <div className="group flex items-center rounded-md hover:bg-muted/50 transition-colors">
      <button
        onClick={() => onOpen(session)}
        className="flex-1 min-w-0 text-left px-3 py-2 text-[12px] text-foreground truncate"
      >
        {session.title || t('chatbot.conversation')}
      </button>
      <DropdownMenu
        align="right"
        trigger={
          <button
            className="w-7 h-7 mr-1 flex items-center justify-center rounded-md text-muted-foreground opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-background"
            aria-label={t('assistant.actions', { title: session.title || '' })}
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>
        }
        content={
          <div className="flex flex-col min-w-[140px] py-1">
            <button
              onClick={() => {
                setTitle(session.title || '');
                setMode('rename');
              }}
              className="flex items-center gap-2 px-3 py-1.5 text-[12px] hover:bg-muted/50 text-left"
            >
              <Pencil className="w-3.5 h-3.5" /> {t('assistant.rename')}
            </button>
            <button
              onClick={() => setMode('confirm-delete')}
              className="flex items-center gap-2 px-3 py-1.5 text-[12px] text-destructive hover:bg-destructive/10 text-left"
            >
              <Trash2 className="w-3.5 h-3.5" /> {t('common.delete')}
            </button>
          </div>
        }
      />
    </div>
  );
}

function SessionList({ sessions, isLoading, onOpen, onNew, configured }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const shown = sessions.filter((s) => !q || (s.title || '').toLowerCase().includes(q));
    const byAge = { today: [], yesterday: [], week: [], older: [] };
    shown.forEach((s) => byAge[ageGroup(s.updated_at)].push(s));
    return Object.entries(byAge).filter(([, list]) => list.length);
  }, [sessions, query]);

  return (
    <div className="flex flex-col min-h-0 flex-1">
      {!configured && <NotConfiguredNotice />}
      {/* the new-chat button is in the panel header: here, right under the scope
          select, its colour showed through the select's glass list */}
      {sessions.length > 0 && (
        <div className="p-3 border-b border-border">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('assistant.search')}
              aria-label={t('assistant.search')}
              className="w-full bg-muted/40 border border-border rounded-md pl-8 pr-2 py-1.5 text-[12px] outline-none focus:border-[color:var(--color-ai)]"
            />
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto scrollbar-thin p-2">
        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
          </div>
        ) : groups.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 py-8 px-4 text-center">
            <p className="text-[12px] text-muted-foreground">
              {query ? t('assistant.no_match') : t('assistant.empty')}
            </p>
            {!query && (
              <Button
                size="sm"
                onClick={onNew}
                disabled={!configured}
                className="bg-[color:var(--color-ai)] hover:bg-[color:var(--color-ai)]/90 text-white"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" /> {t('chatbot.new_conversation')}
              </Button>
            )}
          </div>
        ) : (
          groups.map(([group, list]) => (
            <div key={group} className="mb-3">
              <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t(`assistant.group_${group}`)}
              </p>
              {list.map((s) => (
                <SessionRow key={s.id} session={s} onOpen={onOpen} />
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ─── Chat view ───────────────────────────────────────────────────────────────

// near the bottom: new words keep the view scrolled down
const STICK_PX = 48;
const INPUT_MAX_PX = 128;

/** The reply being written: revealed smoothly, with a caret while it grows. */
function LiveReply({ msg, streaming, animate, sessionId }) {
  const { t } = useTranslation();
  const { shown, revealing } = useSmoothText(msg.content || '', {
    live: streaming,
    enabled: animate,
  });
  if (!shown) {
    return streaming && !msg.actions ? <TypingDots label={t('assistant.thinking')} /> : null;
  }
  return (
    <>
      <motion.div
        data-streaming={streaming || revealing ? '' : undefined}
        initial={animate ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
      >
        <ChatMarkdown text={shown} />
      </motion.div>
      {/* the confirmation card comes once the words before it are shown */}
      {!revealing &&
        msg.actions?.map((action) => (
          <ConfirmCard key={action.token} action={action} sessionId={sessionId} />
        ))}
    </>
  );
}

function ChatView({
  session,
  workspaceId,
  projectId,
  onCreated,
  onBack,
  onReplyingChange,
  configured,
}) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [sessionId, setSessionId] = useState(session?.id || null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  // the reply being written (revealed smoothly until the next message is sent)
  const [liveId, setLiveId] = useState(null);
  const [showJump, setShowJump] = useState(false);
  const abortRef = useRef(null);
  const scrollerRef = useRef(null);
  const contentRef = useRef(null);
  const pinnedRef = useRef(true);
  const lastTopRef = useRef(0);
  const inputRef = useRef(null);
  const lang = i18n.language?.startsWith('vi') ? 'vi' : 'en';
  const { motion: motionOn } = useTheme();
  const reduceMotion = useReducedMotion();
  const animate = motionOn && !reduceMotion;

  // History is loaded only for chats opened from the list; a new chat starts empty
  const [openedSession] = useState(session);
  const { data: history } = useQuery({
    queryKey: ['chatMessages', sessionId],
    queryFn: () => chatService.getMessages(sessionId),
    enabled: !!openedSession,
    staleTime: Infinity,
  });
  const isLoading = !!openedSession && !history;

  useEffect(() => {
    if (history) {
      // tool calls and their results are for the model, not for people
      setMessages(
        history.filter((m) => m.role !== 'tool' && !(m.role === 'assistant' && !m.content))
      );
    }
  }, [history]);

  // Follow the reply as it grows, frame by frame, but only while the user is at
  // the bottom: scrolling up to read stops it (and shows a jump-down button).
  // One smooth scroll per burst used to stack up and jerk the view.
  useEffect(() => {
    const scroller = scrollerRef.current;
    const content = contentRef.current;
    if (!scroller || !content || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => {
      if (pinnedRef.current) scroller.scrollTop = scroller.scrollHeight;
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  const onScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < STICK_PX;
    // only the user scrolls up; following the reply only ever scrolls down
    if (atBottom) pinnedRef.current = true;
    else if (el.scrollTop < lastTopRef.current - 2) pinnedRef.current = false;
    lastTopRef.current = el.scrollTop;
    const jump = !pinnedRef.current;
    setShowJump((prev) => (prev === jump ? prev : jump));
  };

  const jumpDown = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    pinnedRef.current = true;
    setShowJump(false);
    el.scrollTo({ top: el.scrollHeight, behavior: animate ? 'smooth' : 'auto' });
  }, [animate]);

  // the box grows with what is typed, up to a few lines
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, INPUT_MAX_PX)}px`;
  }, [input]);

  // the sidebar's rainbow edge speeds up while the assistant replies
  useEffect(() => {
    onReplyingChange(streaming);
    return () => onReplyingChange(false);
  }, [streaming, onReplyingChange]);

  useEffect(() => {
    inputRef.current?.focus();
    return () => abortRef.current?.abort();
  }, []);

  const send = useCallback(
    async (text) => {
      const content = (text ?? input).trim();
      if (!content || streaming) return;
      setInput('');
      setStreaming(true);
      const assistantId = randomId();
      setLiveId(assistantId);
      // fresh: shown with an entrance (messages from the history are not)
      setMessages((prev) => [
        ...prev,
        { id: randomId(), role: 'user', content, fresh: true },
        { id: assistantId, role: 'assistant', content: '', fresh: true },
      ]);
      jumpDown();
      const show = (value, actions) =>
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: value, ...(actions ? { actions } : {}) } : m
          )
        );

      try {
        let id = sessionId;
        if (!id) {
          const created = await chatService.createSession({
            workspaceId,
            projectId,
            title: content.slice(0, TITLE_LENGTH),
          });
          id = created.id;
          setSessionId(id);
          onCreated(created);
        }

        const controller = new AbortController();
        abortRef.current = controller;
        const res = await chatService.streamReply(id, { content, lang }, controller.signal);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let text = '';
        const actions = [];
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          const parsed = extractConfirms(
            renderMarkers(t, text + decoder.decode(value, { stream: true }))
          );
          text = parsed.text;
          actions.push(...parsed.confirms);
          show(text.trimStart(), actions.length ? [...actions] : undefined);
        }
        qc.invalidateQueries({ queryKey: ['chatSessions'] });
        // the assistant may have created or changed projects, tasks or sprints
        ['projects', 'tasks', 'sprints', 'epics'].forEach((key) =>
          qc.invalidateQueries({ queryKey: [key] })
        );
        // stale for next time, but no refetch now: that would replace what is on
        // screen and drop an error reply, which the server does not store
        qc.invalidateQueries({ queryKey: ['chatMessages', id], refetchType: 'none' });
      } catch (err) {
        if (err.name !== 'AbortError') {
          show(getApiError(err, t('chatbot.connection_error')));
        }
      } finally {
        setStreaming(false);
        abortRef.current = null;
      }
    },
    [input, streaming, sessionId, workspaceId, projectId, lang, t, qc, onCreated, jumpDown]
  );

  const suggestions = projectId
    ? ['suggest_project_progress', 'suggest_project_overdue', 'suggest_project_create']
    : ['suggest_ws_overdue', 'suggest_ws_behind', 'suggest_ws_mine'];

  return (
    <div className="flex flex-col min-h-0 flex-1">
      <div className="flex items-center gap-1 px-2 py-2 border-b border-border">
        <Button
          size="icon"
          variant="ghost"
          className="w-7 h-7"
          onClick={onBack}
          aria-label={t('assistant.back')}
        >
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <p className="flex-1 min-w-0 text-[12px] font-medium text-foreground truncate">
          {session?.title || t('chatbot.new_conversation')}
        </p>
      </div>
      {!configured && <NotConfiguredNotice />}

      <div className="relative flex-1 min-h-0 flex flex-col">
        <div
          ref={scrollerRef}
          onScroll={onScroll}
          className="flex-1 overflow-y-auto scrollbar-thin px-3 py-3"
        >
          <div ref={contentRef} className="space-y-3">
            {isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center text-center gap-3 py-6">
                <div className="w-10 h-10 rounded-full bg-[color:var(--color-ai)]/15 flex items-center justify-center">
                  <Bot className="w-5 h-5 text-[color:var(--color-ai)]" />
                </div>
                <p className="text-[12px] text-muted-foreground max-w-[260px]">
                  {projectId ? t('chatbot.greeting') : t('assistant.greeting_workspace')}
                </p>
                <div className="flex flex-col gap-1.5 w-full">
                  {(configured ? suggestions : []).map((key, i) => (
                    <motion.button
                      key={key}
                      initial={animate ? { opacity: 0, y: 6 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      transition={springWith({ delay: 0.05 + i * 0.05 })}
                      onClick={() => send(t(`assistant.${key}`))}
                      className="text-left text-[12px] px-3 py-2 rounded-lg border border-border hover:border-[color:var(--color-ai)]/50 hover:bg-muted/40 transition-colors"
                    >
                      {t(`assistant.${key}`)}
                    </motion.button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={msg.fresh && animate ? { opacity: 0, y: 10, scale: 0.98 } : false}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  style={{ transformOrigin: msg.role === 'user' ? '100% 100%' : '0% 100%' }}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'assistant' && (
                    <div className="w-6 h-6 rounded-full bg-[color:var(--color-ai)]/15 flex items-center justify-center shrink-0 mr-2 mt-0.5">
                      <Bot className="w-3.5 h-3.5 text-[color:var(--color-ai)]" />
                    </div>
                  )}
                  <div
                    className={`max-w-[85%] rounded-xl px-3 py-2 text-[12px] leading-relaxed break-words ${
                      msg.role === 'user'
                        ? 'bg-[color:var(--color-ai)] text-white rounded-tr-none whitespace-pre-wrap'
                        : 'bg-muted/60 text-foreground rounded-tl-none'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      msg.content
                    ) : msg.id === liveId ? (
                      <LiveReply
                        msg={msg}
                        streaming={streaming}
                        animate={animate}
                        sessionId={sessionId}
                      />
                    ) : (
                      <>
                        {msg.content && <ChatMarkdown text={msg.content} />}
                        {msg.actions?.map((action) => (
                          <ConfirmCard key={action.token} action={action} sessionId={sessionId} />
                        ))}
                      </>
                    )}
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>
        <AnimatePresence>
          {showJump && (
            <motion.button
              key="jump"
              type="button"
              onClick={() => jumpDown()}
              initial={animate ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={animate ? { opacity: 0, y: 8 } : { opacity: 0 }}
              aria-label={t('assistant.jump_latest')}
              title={t('assistant.jump_latest')}
              className="absolute bottom-3 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full border border-border bg-card shadow-md flex items-center justify-center text-muted-foreground hover:text-[color:var(--color-ai)]"
            >
              <ArrowDown className="w-4 h-4" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <div className="border-t border-border p-3">
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={
              !configured
                ? t('assistant.not_configured_placeholder')
                : projectId
                  ? t('chatbot.placeholder')
                  : t('assistant.placeholder_workspace')
            }
            aria-label={t('assistant.message')}
            rows={1}
            disabled={streaming || !configured}
            className="flex-1 resize-none bg-muted/40 border border-border rounded-xl px-3 py-2 text-[12px] outline-none focus:border-[color:var(--color-ai)] focus:ring-2 focus:ring-[color:var(--color-ai)]/15 transition-[border-color,box-shadow] duration-200 disabled:opacity-50 max-h-32 overflow-y-auto"
            style={{ minHeight: 36 }}
          />
          <Button
            size="icon"
            onClick={() => send()}
            disabled={!input.trim() || streaming || !configured}
            aria-label={t('assistant.send')}
            className="w-9 h-9 rounded-xl bg-[color:var(--color-ai)] hover:bg-[color:var(--color-ai)]/90 shrink-0 transition-transform duration-150 active:scale-90 motion-reduce:active:scale-100"
          >
            {streaming ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground/60 mt-1.5 text-center">
          {t('assistant.enter_hint')}
        </p>
      </div>
    </div>
  );
}

// ─── Sidebar ─────────────────────────────────────────────────────────────────

/**
 * Right-hand AI assistant: pick a scope (the whole workspace or one project),
 * then browse, rename and delete conversations or chat in one.
 */
/** Three soft dots while the assistant works on its first words. */
function TypingDots({ label }) {
  return (
    <span role="status" className="inline-flex items-center gap-1 py-1" aria-label={label}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-1.5 h-1.5 rounded-full bg-[color:var(--color-ai)]/70 animate-bounce motion-reduce:animate-none"
          style={{ animationDelay: `${i * 150}ms`, animationDuration: '900ms' }}
        />
      ))}
    </span>
  );
}

export default function AssistantSidebar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const open = useAssistantStore((s) => s.open);
  const setOpen = useAssistantStore((s) => s.setOpen);
  const { activeWorkspaceId, settings } = useActiveWorkspace();
  const { style: themeStyle, motion: motionOn } = useTheme();
  const routeProject = routeProjectId(pathname);

  const [scope, setScope] = useState(routeProject || WORKSPACE);
  // null = the list; { session } = a chat (session null while drafting a new one)
  const [chat, setChat] = useState(null);
  const [chatKey, setChatKey] = useState(0);
  const [replying, setReplying] = useState(false);
  const [panelWidth, setPanelWidth] = useState(savedPanelWidth);
  const [resizing, setResizing] = useState(false);
  const panelRef = useRef(null);
  const panelWidthRef = useRef(panelWidth);
  useEffect(() => {
    panelWidthRef.current = panelWidth;
  }, [panelWidth]);

  const resizePanel = (clientX) => {
    if (!panelRef.current) return;
    const next = clampPanel(panelRef.current.getBoundingClientRect().right - clientX);
    // set now: the drag can end before this width is rendered
    panelWidthRef.current = next;
    setPanelWidth(next);
  };
  const savePanelWidth = (w) => localStorage.setItem(WIDTH_KEY, String(w));
  // a smaller window may no longer fit the saved width
  useEffect(() => {
    const fit = () => setPanelWidth((w) => clampPanel(w));
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  // Entering another project's pages switches the assistant to that project
  const lastRouteProject = useRef(routeProject);
  useEffect(() => {
    if (routeProject && routeProject !== lastRouteProject.current) {
      setScope(routeProject);
      setChat(null);
    }
    lastRouteProject.current = routeProject;
  }, [routeProject]);

  // A different workspace starts from its own list
  useEffect(() => {
    setScope(routeProjectId(window.location.pathname) || WORKSPACE);
    setChat(null);
  }, [activeWorkspaceId]);

  const projectId = scope === WORKSPACE ? null : scope;
  const enabled = open && !!activeWorkspaceId && settings.enable_ai !== false;
  const { configured } = useAiStatus(enabled);

  const { data: projects = [] } = useQuery({
    queryKey: ['projects', activeWorkspaceId],
    queryFn: () => projectService.listAllProjects(activeWorkspaceId),
    enabled,
  });

  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ['chatSessions', activeWorkspaceId, projectId],
    queryFn: () => chatService.listSessions({ workspaceId: activeWorkspaceId, projectId }),
    enabled,
  });

  const scopeOptions = [
    { value: WORKSPACE, label: t('assistant.scope_workspace') },
    ...projects.map((p) => ({ value: p.id, label: p.name })),
  ];

  const openChat = (session) => {
    setChatKey((k) => k + 1);
    setChat({ session });
  };

  const onCreated = useCallback((session) => {
    setChat({ session });
  }, []);

  const show = open && settings.enable_ai !== false;
  const transition = motionOn ? springWith() : { duration: 0 };
  // the page follows the edge while it is dragged
  const spaceTransition = resizing ? { duration: 0 } : transition;
  // On large screens the page narrows smoothly: this spacer grows to the panel's
  // width while the panel (absolutely placed over it) slides in
  const reserve = panelWidth + (themeStyle === 'glass' ? GLASS_GAP : 0);

  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          key="assistant-space"
          aria-hidden
          className="hidden lg:block shrink-0"
          initial={{ width: 0 }}
          animate={{ width: reserve }}
          exit={{ width: 0 }}
          transition={spaceTransition}
        />
      )}
      {show && (
        // below lg the sidebar floats over the page
        <motion.div
          key="assistant-backdrop"
          className="fixed inset-0 z-40 bg-background/60 backdrop-blur-sm lg:hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={transition}
          onClick={() => setOpen(false)}
        />
      )}
      {show && (
        <motion.aside
          key="assistant-panel"
          ref={panelRef}
          style={{ '--assistant-w': `${panelWidth}px` }}
          initial={{ x: 48, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 48, opacity: 0 }}
          transition={transition}
          aria-label={t('chatbot.title')}
          data-ai-active={replying}
          data-app-assistant
          data-chatbot
          className={`${configured ? 'ai-rainbow' : 'border-l border-border'} fixed inset-y-0 right-0 z-50 w-full sm:w-[400px] lg:absolute lg:z-10 lg:w-[var(--assistant-w)] flex flex-col`}
        >
          <ResizeHandle
            side="left"
            className="hidden lg:block"
            onResizeStart={() => setResizing(true)}
            onResize={resizePanel}
            onResizeEnd={() => {
              setResizing(false);
              savePanelWidth(panelWidthRef.current);
            }}
            onReset={() => {
              setPanelWidth(PANEL_WIDTH);
              savePanelWidth(PANEL_WIDTH);
            }}
            onNudge={(delta) => {
              const next = clampPanel(panelWidth + delta);
              setPanelWidth(next);
              savePanelWidth(next);
            }}
            label={t('sidebar.resize_hint')}
          />
          <div
            data-app-assistant-panel
            className="relative flex flex-col flex-1 min-h-0 bg-card/95 backdrop-blur-md"
          >
            <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border">
              <div className="w-7 h-7 rounded-full bg-[color:var(--color-ai)]/15 flex items-center justify-center shrink-0">
                {configured ? (
                  <Bot className="w-4 h-4 text-[color:var(--color-ai)]" />
                ) : (
                  <BotOff className="w-4 h-4 text-muted-foreground" />
                )}
              </div>
              <p className="text-[13px] font-semibold text-foreground shrink-0">
                {t('chatbot.title')}
              </p>
              <div className="flex-1 min-w-0">
                <CustomSelect
                  options={scopeOptions}
                  value={scope}
                  onChange={(value) => {
                    setScope(value);
                    setChat(null);
                  }}
                  className="text-[11px]"
                />
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="w-7 h-7 shrink-0 text-[color:var(--color-ai)]"
                onClick={() => openChat(null)}
                disabled={!configured}
                title={t('chatbot.new_conversation')}
                aria-label={t('chatbot.new_conversation')}
              >
                <MessageSquarePlus className="w-4 h-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="w-7 h-7 shrink-0"
                onClick={() => setOpen(false)}
                aria-label={t('assistant.close')}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            {/* the list and a chat slide past each other: a chat comes in from the right */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={chat ? `chat-${chatKey}` : 'list'}
                className="flex flex-col flex-1 min-h-0"
                initial={motionOn ? { opacity: 0, x: chat ? 16 : -16 } : false}
                animate={{ opacity: 1, x: 0 }}
                exit={motionOn ? { opacity: 0, x: chat ? 16 : -16 } : { opacity: 0 }}
                transition={motionOn ? springWith() : { duration: 0 }}
              >
                {chat ? (
                  <ChatView
                    session={chat.session}
                    workspaceId={activeWorkspaceId}
                    projectId={projectId}
                    onCreated={onCreated}
                    onBack={() => setChat(null)}
                    onReplyingChange={setReplying}
                    configured={configured}
                  />
                ) : (
                  <SessionList
                    sessions={sessions}
                    isLoading={isLoading}
                    onOpen={openChat}
                    onNew={() => openChat(null)}
                    configured={configured}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
