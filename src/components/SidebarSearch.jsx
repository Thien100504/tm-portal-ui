import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isModShortcut, keyLabels } from '@/lib/platform';
import SearchPalette from './SearchPalette';

/** The sidebar's search button: opens the search box in the middle of the page. */
export default function SidebarSearch({ isCollapsed, onNavigate }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  // what had focus before the box opened gets it back when it closes
  const lastFocus = useRef(null);
  const show = () => {
    lastFocus.current = document.activeElement;
    setOpen(true);
  };
  const hide = ({ navigated = false } = {}) => {
    setOpen(false);
    const back = lastFocus.current;
    if (!navigated && back && document.contains(back)) setTimeout(() => back.focus?.(), 0);
  };

  const { mod } = keyLabels();
  const openRef = useRef(open);
  openRef.current = open;

  // ⌘+K on a Mac, Ctrl+K elsewhere, opens it from anywhere (and closes it)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (isModShortcut(e, 'k')) {
        e.preventDefault();
        if (openRef.current) hide();
        else show();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    // lined up with the nav items below: same edges, icon and label columns
    // (nav px-2 + item margin), and the same 40px square when collapsed
    <div className={`py-2 ${isCollapsed ? 'px-2' : 'px-4'}`}>
      <button
        type="button"
        onClick={show}
        aria-haspopup="dialog"
        aria-label={t('search.open')}
        title={isCollapsed ? `${t('sidebar.search')} (${mod}+K)` : undefined}
        className={`flex items-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors ${
          isCollapsed ? 'mx-auto justify-center w-10 h-10' : 'w-full h-9 gap-3 pl-[11px] pr-2'
        }`}
      >
        <Search className="w-4 h-4 shrink-0" />
        {!isCollapsed && (
          <>
            <span className="flex-1 text-left text-[12px] font-medium truncate">
              {t('sidebar.search')}
            </span>
            <kbd className="shrink-0 px-1.5 rounded border border-border text-[10px] font-mono leading-4">
              {mod} K
            </kbd>
          </>
        )}
      </button>
      <SearchPalette open={open} onClose={hide} onNavigate={onNavigate} />
    </div>
  );
}
