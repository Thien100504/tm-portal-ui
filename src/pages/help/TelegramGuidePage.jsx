import { Fragment } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, BookOpen, CheckCircle2, ExternalLink, Info, Send } from 'lucide-react';
import telegramService from '@/services/telegramService';

// Telegram's own pages each step is based on
const SOURCES = [
  ['features', 'https://core.telegram.org/bots/features#botfather'],
  ['tutorial', 'https://core.telegram.org/bots/tutorial'],
  ['api', 'https://core.telegram.org/bots/api#getupdates'],
  ['topics', 'https://telegram.org/blog/topics-in-groups-collectible-usernames'],
];

/** `code` and **bold** in a guide string */
function Rich({ text }) {
  const parts = String(text).split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={i} className="rounded bg-muted px-1 py-0.5 font-mono text-[12px] break-all">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

function Steps({ items }) {
  return (
    <ol className="space-y-2.5">
      {items.map((text, i) => (
        <li key={i} className="flex gap-3 text-[13px] leading-relaxed">
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[color:var(--color-ai)]/10 text-[11px] font-semibold text-[color:var(--color-ai)]">
            {i + 1}
          </span>
          <span>
            <Rich text={text} />
          </span>
        </li>
      ))}
    </ol>
  );
}

function Section({ n, title, children }) {
  const { t } = useTranslation();
  return (
    <section className="rounded-xl border border-border bg-card p-5 space-y-4">
      <header>
        {n && (
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[color:var(--color-ai)]">
            {t('telegramGuide.step', { n })}
          </p>
        )}
        <h2 className="text-[15px] font-semibold">{title}</h2>
      </header>
      {children}
    </section>
  );
}

function Note({ icon: Icon = Info, tone = 'muted', children }) {
  const tones = {
    muted: 'border-border bg-muted/40 text-muted-foreground',
    warn: 'border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-300',
  };
  return (
    <div
      className={`flex gap-2.5 rounded-lg border p-3 text-[12px] leading-relaxed ${tones[tone]}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export default function TelegramGuidePage() {
  const { t } = useTranslation();
  const { data: bot } = useQuery({
    queryKey: ['telegram-bot'],
    queryFn: telegramService.getBot,
    staleTime: 5 * 60_000,
  });
  const name = bot?.username || 'TaskFlowBot';
  const list = (key) => t(`telegramGuide.${key}`, { returnObjects: true, bot: name });

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 md:p-8">
      <header className="space-y-2">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          <BookOpen className="h-3.5 w-3.5" /> {t('common.guide', { defaultValue: 'User guide' })}
        </p>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Send className="h-6 w-6 text-[#229ED9]" /> {t('telegramGuide.title')}
        </h1>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          {t('telegramGuide.intro')}
        </p>
      </header>

      {bot &&
        (bot.configured ? (
          <Note icon={CheckCircle2}>
            {t('telegramGuide.status_ready', { bot: `@${bot.username}` })}
          </Note>
        ) : (
          <Note icon={AlertTriangle} tone="warn">
            {t('telegramGuide.status_missing')}
          </Note>
        ))}

      <Section n={1} title={t('telegramGuide.admin_title')}>
        <Steps items={list('admin_steps')} />
        {list('admin_notes').map((text, i) => (
          <Note key={i}>
            <Rich text={text} />
          </Note>
        ))}
      </Section>

      <Section n={2} title={t('telegramGuide.pm_title')}>
        <Steps items={list('pm_steps')} />
        <Note icon={AlertTriangle} tone="warn">
          {t('telegramGuide.pm_warn')}
        </Note>
      </Section>

      <Section n={3} title={t('telegramGuide.member_title')}>
        <Steps items={list('member_steps')} />
      </Section>

      <Section title={t('telegramGuide.manual_title')}>
        <Steps items={list('manual_steps')} />
      </Section>

      <Section title={t('telegramGuide.trouble_title')}>
        <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed">
          {list('trouble').map((text, i) => (
            <li key={i}>
              <Rich text={text} />
            </li>
          ))}
        </ul>
      </Section>

      <footer className="space-y-2 pb-6">
        <h2 className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
          {t('telegramGuide.sources_title')}
        </h2>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {SOURCES.map(([key, href]) => (
            <li key={key}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[12px] text-[color:var(--color-ai)] hover:underline"
              >
                <ExternalLink className="h-3 w-3" /> {t(`telegramGuide.sources.${key}`)}
              </a>
            </li>
          ))}
        </ul>
      </footer>
    </div>
  );
}
