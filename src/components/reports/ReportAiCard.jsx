import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Lightbulb,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ON_TIME_PERIODS } from '@/lib/onTime';
import { aiNotice, change } from '@/lib/reportAi';
import { SegmentedControl } from '@/components/ui/SegmentedControl';

const SIGNAL = {
  risk: { icon: ShieldAlert, text: 'text-red-600 dark:text-red-400' },
  warning: { icon: AlertTriangle, text: 'text-amber-600 dark:text-amber-400' },
  success: { icon: CheckCircle2, text: 'text-emerald-600 dark:text-emerald-400' },
};

function Trend({ label, value, delta, unit = '', good = 'up', previous, note }) {
  const { t } = useTranslation();
  const better = delta === null || delta === 0 ? null : delta > 0 === (good === 'up');
  const Arrow = delta > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="rounded-xl bg-muted/40 px-3.5 py-2.5 min-w-0">
      <p className="text-[11px] text-muted-foreground truncate">{label}</p>
      <div className="flex items-baseline gap-2 mt-0.5">
        <span className="text-xl font-semibold tabular-nums text-foreground">
          {value === null || value === undefined ? '—' : `${value}${unit}`}
        </span>
        {better !== null && (
          <span
            className={`flex items-center text-[11px] font-semibold tabular-nums ${
              better ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
            }`}
          >
            <Arrow className="w-3.5 h-3.5" />
            {Math.abs(delta)}
            {unit === '%' ? ` ${t('reports.ai.points')}` : ''}
          </span>
        )}
      </div>
      <p className="text-[10px] text-muted-foreground mt-0.5">
        {note ??
          t('reports.ai.previous', {
            value: previous === null || previous === undefined ? '—' : `${previous}${unit}`,
          })}
      </p>
    </div>
  );
}

function List({ icon: Icon, title, items, tone }) {
  if (!items?.length) return null;
  return (
    <div className="min-w-0">
      <p className={`flex items-center gap-1.5 text-[11px] font-semibold mb-1.5 ${tone}`}>
        <Icon className="w-3.5 h-3.5" />
        {title}
      </p>
      <ul className="space-y-1.5">
        {items.map((item, i) => (
          <li key={i} className="text-[12.5px] leading-relaxed text-foreground flex gap-1.5">
            <span className="text-muted-foreground">•</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * AI analysis of the report period: the trend against the period before it,
 * signals by fixed rules, and (when AI is on) what the model makes of it.
 * The snapshot of now (overdue, due soon) stays on the page's own cards.
 */
export default function ReportAiCard({
  report,
  isLoading,
  onRefresh,
  isRefreshing,
  days,
  onDaysChange,
}) {
  const { t, i18n } = useTranslation();
  const m = report?.metrics;
  const notice = aiNotice(report);
  const updated = report?.generated_at
    ? new Date(report.generated_at).toLocaleTimeString(i18n.language === 'vi' ? 'vi-VN' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <section
      className="ai-border ai-glow rounded-2xl bg-card p-5"
      aria-label={t('reports.ai.title')}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-widest text-[color:var(--color-ai)] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            {t('reports.ai.title')}
          </p>
          {report && (
            <p className="text-[12px] text-muted-foreground mt-1.5">
              {t('reports.ai.compare', {
                from: report.date_from,
                to: report.date_to,
                prevFrom: report.previous_from,
                prevTo: report.previous_to,
              })}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <SegmentedControl
            label={t('reports.on_time.period')}
            value={days}
            onChange={onDaysChange}
            options={ON_TIME_PERIODS.map((d) => ({
              value: d,
              label: t('reports.on_time.days', { count: d }),
            }))}
          />
          <button
            type="button"
            onClick={onRefresh}
            disabled={!report || isRefreshing}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium text-[color:var(--color-ai)] hover:bg-[color:var(--color-ai)]/10 disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            {t('reports.ai.refresh')}
          </button>
        </div>
      </div>

      {isLoading && !report ? (
        <div className="h-32 flex flex-col items-center justify-center gap-2 text-[12px] text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin text-[color:var(--color-ai)]" />
          {t('reports.ai.loading')}
        </div>
      ) : !report ? (
        <p className="text-sm text-muted-foreground">{t('reports.ai.unavailable')}</p>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Trend
              label={t('reports.ai.on_time_rate')}
              value={m.on_time_rate}
              previous={m.previous_on_time_rate}
              delta={change(m.on_time_rate, m.previous_on_time_rate)}
              unit="%"
            />
            <Trend
              label={t('reports.ai.done')}
              value={m.done}
              previous={m.previous_done}
              delta={change(m.done, m.previous_done)}
            />
            <Trend
              label={t('reports.ai.late')}
              value={m.late}
              delta={null}
              note={
                m.avg_days_late === null
                  ? t('reports.ai.no_late')
                  : t('reports.ai.avg_late', { days: m.avg_days_late })
              }
            />
          </div>

          {report.ai_powered && (
            <div className="space-y-3">
              <p className="text-[13px] leading-relaxed text-foreground">{report.summary}</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <List
                  icon={ThumbsUp}
                  title={t('reports.ai.highlights')}
                  items={report.highlights}
                  tone="text-emerald-600 dark:text-emerald-400"
                />
                <List
                  icon={ShieldAlert}
                  title={t('reports.ai.risks')}
                  items={report.risks}
                  tone="text-red-600 dark:text-red-400"
                />
                <List
                  icon={Lightbulb}
                  title={t('reports.ai.recommendations')}
                  items={report.recommendations}
                  tone="text-[color:var(--color-ai)]"
                />
              </div>
            </div>
          )}

          <div>
            <p className="text-[11px] font-semibold text-muted-foreground mb-1.5">
              {t('reports.ai.signals')}
            </p>
            {report.signals.length === 0 ? (
              <p className="text-[12.5px] text-muted-foreground">{t('reports.ai.no_signals')}</p>
            ) : (
              <ul className="space-y-1">
                {report.signals.map((s, i) => {
                  const meta = SIGNAL[s.type] ?? SIGNAL.warning;
                  const Icon = meta.icon;
                  return (
                    <li key={i} className="flex items-start gap-2 text-[12.5px] leading-relaxed">
                      <Icon className={`w-3.5 h-3.5 mt-[3px] shrink-0 ${meta.text}`} />
                      <span className="text-foreground">{t(s.key, s.params)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <p className="text-[10px] text-muted-foreground">
            {notice && <span className="mr-1">{t(notice)}</span>}
            {updated && t('reports.ai.updated', { time: updated })}
          </p>
        </div>
      )}
    </section>
  );
}
