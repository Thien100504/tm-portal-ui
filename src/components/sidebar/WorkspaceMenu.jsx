import { Layers } from 'lucide-react';

/** The workspaces to switch to, and "create workspace". */
export function WorkspaceMenu({ workspaces, activeWsId, userId, t, onPick, onManage }) {
  return (
    <>
      <p className="px-2.5 py-1 text-[9px] font-mono font-semibold uppercase tracking-widest text-muted-foreground/80">
        {t('sidebar.workspaces_title')}
      </p>
      <div className="max-h-48 overflow-y-auto space-y-0.5 py-1">
        {workspaces.map((ws) => (
          <button
            key={ws.id}
            type="button"
            onClick={() => onPick(ws.id)}
            className={`flex items-center gap-2.5 w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors ${
              ws.id === activeWsId
                ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold'
                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            }`}
          >
            <div className="w-5 h-5 rounded-md bg-[color:var(--color-ai)]/10 text-[color:var(--color-ai)] flex items-center justify-center font-bold text-[10px]">
              {ws.name.charAt(0).toUpperCase()}
            </div>
            <div className="truncate flex-1">
              <p className="truncate leading-none">{ws.name}</p>
              <p className="text-[9px] text-muted-foreground/60 mt-0.5">
                <span>{t(`workspace.type.${ws.type}`, { defaultValue: ws.type })}</span>
                {ws.owner_id !== userId && (
                  <span className="text-[color:var(--color-ai)] font-medium ml-1">
                    • {t('sidebar.shared')}
                  </span>
                )}
              </p>
            </div>
          </button>
        ))}
      </div>
      <div className="border-t border-border/60 mt-1.5 pt-1.5 px-1">
        {/* creating a workspace lives on "My workspaces" (and Ctrl+K): from here its
            dialog was drawn inside the sidebar, squeezed when it was collapsed */}
        <button
          type="button"
          onClick={onManage}
          className="flex items-center gap-2 w-full text-left px-2 py-1.5 rounded-lg text-[11px] font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
        >
          <Layers className="w-3.5 h-3.5" />
          {t('sidebar.manage_workspaces')}
        </button>
      </div>
    </>
  );
}
