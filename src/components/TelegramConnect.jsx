import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Check, Copy, Loader2, Send, X } from 'lucide-react';
import telegramService from '@/services/telegramService';

const POLL_MS = 3000;

/**
 * "Connect automatically": gets a one-time code from the API, shows the
 * command to send in the Telegram group (kind 'group') or in the member's
 * topic (kind 'topic'), and waits until the bot has seen it.
 * onLinked receives { chat_id, chat_title, topic: { id, name } | null }.
 */
export default function TelegramConnect({ kind, projectId, onLinked, className = '' }) {
  const { t } = useTranslation();
  const [link, setLink] = useState(null); // { code, command, expires_in }
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [done, setDone] = useState(null);
  const handled = useRef(null);

  const start = useMutation({
    mutationFn: () => telegramService.createLink(kind, projectId),
    onSuccess: (data) => {
      setLink(data);
      setDone(null);
      setDeadline(Date.now() + data.expires_in * 1000);
    },
  });

  const expired = link && now >= deadline;
  const status = useQuery({
    queryKey: ['telegram-link', link?.code],
    queryFn: () => telegramService.getLink(link.code),
    enabled: !!link && !expired && !done,
    refetchInterval: POLL_MS,
    retry: false,
    gcTime: 0,
  });

  // countdown while waiting
  useEffect(() => {
    if (!link || done) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [link, done]);

  // the API only reports a link sent from the right place (the bot answers a
  // misplaced one in Telegram, and the same code can be sent again)
  const result = status.data?.status === 'linked' ? status.data : null;

  useEffect(() => {
    if (!result || handled.current === link?.code) return;
    handled.current = link?.code;
    setDone(result);
    onLinked?.(result);
  }, [result, link?.code, onLinked]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link.command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* the command stays selectable */
    }
  };

  const error = start.error || status.error;
  const errorText = error ? error.translatedMessage || t('telegram.unreachable') : null;
  const left = Math.max(0, Math.ceil((deadline - now) / 1000));
  const mmss = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;

  if (done) {
    return (
      <p
        className={`flex items-center gap-1.5 text-[11px] text-[color:var(--color-success)] ${className}`}
      >
        <Check className="w-3.5 h-3.5 shrink-0" />
        {kind === 'topic'
          ? t('telegram.linked_topic', { name: done.topic?.name || `#${done.topic?.id}` })
          : t('telegram.linked_group', { name: done.chat_title || done.chat_id })}
      </p>
    );
  }

  if (!link || expired) {
    return (
      <div className={className}>
        <button
          type="button"
          onClick={() => start.mutate()}
          disabled={start.isPending}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[color:var(--color-ai)] hover:underline disabled:opacity-60"
        >
          {start.isPending ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Send className="w-3 h-3" />
          )}
          {expired ? t('telegram.code_expired_retry') : t(`telegram.connect_${kind}`)}
        </button>
        {errorText && <p className="text-[10px] text-destructive mt-1">{errorText}</p>}
      </div>
    );
  }

  return (
    <div
      className={`rounded-lg border border-[color:var(--color-ai)]/30 bg-[color:var(--color-ai)]/5 p-2.5 space-y-2 ${className}`}
    >
      <p className="text-[11px] text-foreground">
        {t(kind === 'topic' ? 'telegram.send_in_topic' : 'telegram.send_in_group')}
      </p>
      <div className="flex items-center gap-1.5">
        <code className="flex-1 min-w-0 truncate rounded bg-background border border-border px-2 py-1 text-[11px] font-mono select-all">
          {link.command}
        </code>
        <button
          type="button"
          onClick={copy}
          aria-label={t('telegram.copy')}
          className="shrink-0 p-1.5 rounded border border-border bg-background hover:bg-muted"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-[color:var(--color-success)]" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setLink(null)}
          aria-label={t('common.cancel')}
          className="shrink-0 p-1.5 rounded hover:bg-muted text-muted-foreground"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
        <Loader2 className="w-3 h-3 animate-spin" />
        {t('telegram.waiting', { time: mmss })}
      </p>
      {errorText && <p className="text-[10px] text-destructive">{errorText}</p>}
    </div>
  );
}
