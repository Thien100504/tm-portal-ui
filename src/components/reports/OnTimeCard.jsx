import { Loader2, Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ON_TIME_PERIODS, rateTone, teamTotals } from '@/lib/onTime';

const TONE = {
  good: { text: 'text-emerald-600 dark:text-emerald-400', bar: 'bg-emerald-500' },
  fair: { text: 'text-amber-600 dark:text-amber-400', bar: 'bg-amber-500' },
  poor: { text: 'text-red-600 dark:text-red-400', bar: 'bg-red-500' },
};

function Rate({ rate }) {
  const tone = TONE[rateTone(rate)];
  if (!tone) return <p className="text-right text-muted-foreground">—</p>;
  return (
    <div className="flex items-center justify-end gap-2">
      <div className="hidden sm:block w-16 h-1.5 rounded-full bg-muted overflow-hidden">
        <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${rate}%` }} />
      </div>
      <span className={`font-semibold tabular-nums w-12 text-right ${tone.text}`}>{rate}%</span>
    </div>
  );
}

/**
 * Who finishes on time: per member, tasks done in the period, on time, late
 * (and by how many days on average) and what is overdue now. A Project
 * Manager sees the members of the projects they manage, anyone else their
 * own row (`report.scope`).
 */
export default function OnTimeCard({ report, isLoading, days, onDaysChange }) {
  const { t } = useTranslation();
  const members = report?.members ?? [];
  const totals = teamTotals(members);
  const isTeam = report?.scope === 'team';
  const num = 'px-3 py-2.5 text-right tabular-nums';

  return (
    <div className="rounded-2xl bg-card border border-border p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5" />
            {isTeam ? t('reports.on_time.title_team') : t('reports.on_time.title_me')}
          </p>
          {members.length > 0 && (
            <p className="text-[12px] text-muted-foreground mt-1.5">
              {t('reports.on_time.summary', {
                done: totals.done,
                onTime: totals.onTime,
                late: totals.late,
              })}
              {totals.rate !== null && (
                <span className={`ml-1.5 font-semibold ${TONE[rateTone(totals.rate)].text}`}>
                  · {totals.rate}%
                </span>
              )}
            </p>
          )}
        </div>
        <div
          role="group"
          aria-label={t('reports.on_time.period')}
          className="flex rounded-lg border border-border p-0.5 bg-muted/40 print:hidden"
        >
          {ON_TIME_PERIODS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={days === d}
              onClick={() => onDaysChange(d)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                days === d
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t('reports.on_time.days', { count: d })}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="h-32 flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </div>
      ) : members.length === 0 ? (
        <div className="h-32 flex items-center justify-center text-sm text-muted-foreground">
          {t('reports.on_time.empty')}
        </div>
      ) : (
        <div className="overflow-x-auto -mx-5 px-5">
          <table className="w-full min-w-[560px] text-[12px]">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-muted-foreground border-b border-border">
                <th className="px-3 py-2 text-left font-medium">{t('reports.on_time.member')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('reports.on_time.done')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('reports.on_time.on_time')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('reports.on_time.late')}</th>
                <th className="px-3 py-2 text-right font-medium">
                  {t('reports.on_time.avg_late')}
                </th>
                <th className="px-3 py-2 text-right font-medium">
                  {t('reports.on_time.overdue_now')}
                </th>
                <th className="px-3 py-2 text-right font-medium">{t('reports.on_time.rate')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {members.map((m) => (
                <tr key={m.user_id}>
                  <td className="px-3 py-2.5">
                    <p className="font-medium text-foreground truncate max-w-[180px]">
                      {m.full_name}
                    </p>
                  </td>
                  <td className={`${num} text-foreground`}>{m.done}</td>
                  <td className={`${num} text-emerald-600 dark:text-emerald-400`}>{m.on_time}</td>
                  <td className={`${num} ${m.late ? 'text-red-600 dark:text-red-400' : ''}`}>
                    {m.late}
                  </td>
                  <td className={`${num} text-muted-foreground`}>
                    {m.avg_days_late !== null
                      ? t('reports.on_time.days_value', { count: m.avg_days_late })
                      : '—'}
                  </td>
                  <td
                    className={`${num} ${m.overdue_now ? 'text-red-600 dark:text-red-400 font-semibold' : ''}`}
                  >
                    {m.overdue_now}
                  </td>
                  <td className="px-3 py-2.5">
                    <Rate rate={m.on_time_rate} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-[10px] text-muted-foreground mt-3">{t('reports.on_time.note')}</p>
    </div>
  );
}
