import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import CustomSelect from '@/components/ui/CustomSelect';
import { pageWindow } from '@/lib/pagination';

/**
 * Shared pager for every list: "11–20 of 57", page buttons, and the page size.
 * The list itself is fetched a page at a time (limit / offset) by the caller.
 *
 * @param {number} page - current page, 0-based
 * @param {number} pageSize - rows per page
 * @param {number} [total] - rows in all pages (left out when unknown)
 * @param {boolean} [sequential] - the list is paged by cursor (e.g.
 *   notifications): no jumping to a page, only previous / next. Give `count`
 *   (rows on this page) and `hasNext`.
 * @param {(page: number) => void} onPageChange
 * @param {(size: number) => void} [onPageSizeChange] - shows the size picker
 */
export function Pagination({
  page,
  pageSize,
  total,
  count,
  hasNext,
  sequential = false,
  onPageChange,
  onPageSizeChange,
  pageSizes = [10, 20, 50],
  className,
}) {
  const { t } = useTranslation();
  const known = total != null;
  if (sequential ? !count && page === 0 : !total) return null;
  // paged by cursor: the pages seen so far (+1 when there is a next one)
  const pageCount = sequential
    ? page + (hasNext ? 2 : 1)
    : Math.max(1, Math.ceil(total / pageSize));
  const from = page * pageSize + 1;
  const to = sequential ? page * pageSize + (count || 0) : Math.min(total, (page + 1) * pageSize);
  const btn =
    'h-7 min-w-7 px-2 inline-flex items-center justify-center rounded-md text-[11px] transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <nav
      aria-label={t('pagination.label')}
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground',
        className
      )}
    >
      <span className="tabular-nums">
        {known
          ? t('pagination.range', { from, to, total })
          : t('pagination.range_open', { from, to })}
      </span>
      <div className="flex items-center gap-3">
        {onPageSizeChange && (
          <div className="flex items-center gap-1.5">
            <span>{t('pagination.per_page')}</span>
            <div className="w-20">
              <CustomSelect
                value={pageSize}
                onChange={(v) => onPageSizeChange(Number(v))}
                options={pageSizes.map((s) => ({ value: s, label: String(s) }))}
              />
            </div>
          </div>
        )}
        {pageCount > 1 && (
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              className={cn(btn, 'hover:bg-muted')}
              disabled={page === 0}
              onClick={() => onPageChange(page - 1)}
              aria-label={t('pagination.prev')}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            {(sequential ? [page] : pageWindow(page, pageCount)).map((p, i) =>
              p === null ? (
                <span key={`gap-${i}`} className="px-1" aria-hidden="true">
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  aria-current={p === page ? 'page' : undefined}
                  aria-label={t('pagination.page', { page: p + 1 })}
                  onClick={() => onPageChange(p)}
                  className={cn(
                    btn,
                    'tabular-nums',
                    p === page
                      ? 'bg-[color:var(--color-ai)]/15 text-[color:var(--color-ai)] font-semibold'
                      : 'hover:bg-muted hover:text-foreground'
                  )}
                >
                  {p + 1}
                </button>
              )
            )}
            <button
              type="button"
              className={cn(btn, 'hover:bg-muted')}
              disabled={page + 1 >= pageCount}
              onClick={() => onPageChange(page + 1)}
              aria-label={t('pagination.next')}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}
