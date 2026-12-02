import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SearchPalette from './SearchPalette';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** The sidebar's search button: opens the search box in the middle of the page. */
export default function SidebarSearch({ isCollapsed }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  // Ctrl/⌘+K opens it from anywhere (and closes it again)
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="py-2 px-2">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={t('search.open')}
        title={isCollapsed ? `${t('sidebar.search')} (${isMac ? '⌘' : 'Ctrl'}+K)` : undefined}
        className={`flex w-full items-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors ${
          isCollapsed ? 'justify-center h-[36px]' : 'h-8 gap-2 pl-3 pr-2'
        }`}
      >
        <Search className="w-4 h-4 shrink-0" />
        {!isCollapsed && (
          <>
            <span className="flex-1 text-left text-[12px] font-medium truncate">
              {t('sidebar.search')}
            </span>
            <kbd className="shrink-0 px-1.5 rounded border border-border text-[10px] font-mono leading-4">
              {isMac ? '⌘' : 'Ctrl'} K
            </kbd>
          </>
        )}
      </button>
      <SearchPalette open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
