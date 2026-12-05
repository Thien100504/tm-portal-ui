import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Briefcase,
  Crown,
  Edit2,
  FolderKanban,
  Layers,
  Loader2,
  LogOut,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';

import workspaceService from '@/services/workspaceService';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { IconAction } from '@/components/ui/IconAction';
import { Pagination } from '@/components/ui/Pagination';
import { usePager } from '@/hooks/usePager';
import CreateWorkspaceModal from '@/components/workspaces/CreateWorkspaceModal';
import TransferOwnerModal from '@/components/workspaces/TransferOwnerModal';

/** The user's role in a workspace, as shown on its card. */
function roleLabel(t, role) {
  if (role === 'owner') return t('workspaces.role_owner');
  if (role === 'project_member') return t('workspaces.role_project_member');
  return role;
}

/**
 * "My workspaces": every workspace the user is in, active and archived. The
 * owner renames, archives / restores, hands over and deletes; a member leaves.
 */
export default function WorkspacesPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const activeWsId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const setActiveWsId = useWorkspaceStore((s) => s.setActiveWorkspaceId);
  const [tab, setTab] = useState('active');
  // { kind: 'rename' | 'archive' | 'unarchive' | 'transfer' | 'leave' | 'delete', ws }
  const [dialog, setDialog] = useState(null);
  const [showCreate, setShowCreate] = useState(false);

  const { data: workspaces = [], isLoading } = useQuery({
    queryKey: ['my-workspaces'],
    queryFn: workspaceService.getMyWorkspaces,
  });
  const active = workspaces.filter((w) => !w.archived_at);
  // everyone keeps one live personal workspace (the API refuses the rest)
  const livePersonal = active.filter((w) => w.type === 'personal' && w.owner_id === user?.id);
  const isLastPersonal = (w) => !w.archived_at && w.type === 'personal' && livePersonal.length <= 1;
  const archived = workspaces.filter((w) => w.archived_at);
  const shown = tab === 'active' ? active : archived;
  // a user's own list is small: all of it is loaded, shown a page at a time
  const pager = usePager(tab, 12);
  const lastPage = Math.max(0, Math.ceil(shown.length / pager.pageSize) - 1);
  const page = Math.min(pager.page, lastPage); // e.g. the last card of a page was archived
  const pageItems = shown.slice(page * pager.pageSize, (page + 1) * pager.pageSize);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['my-workspaces'] });
    qc.invalidateQueries({ queryKey: ['workspaces'] });
    qc.invalidateQueries({ queryKey: ['projects'] });
  };

  const action = useMutation({
    mutationFn: ({ kind, ws, value }) => {
      switch (kind) {
        case 'rename':
          return workspaceService.updateWorkspace(ws.id, { name: value });
        case 'archive':
          return workspaceService.archiveWorkspace(ws.id);
        case 'unarchive':
          return workspaceService.unarchiveWorkspace(ws.id);
        case 'transfer':
          return workspaceService.transferWorkspace(ws.id, value);
        case 'leave':
          return workspaceService.leaveWorkspace(ws.id);
        case 'delete':
          return workspaceService.deleteWorkspace(ws.id);
        default:
          throw new Error(kind);
      }
    },
    onSuccess: (_data, { kind, ws }) => {
      toast.success(t(`workspaces.done_${kind}`, { name: ws.name }));
      setDialog(null);
      refresh();
    },
    onError: (err) => toast.error(t('common.error'), { description: err.translatedMessage || '' }),
  });
  const run = (kind, ws, value) => action.mutate({ kind, ws, value });

  const open = (ws) => {
    setActiveWsId(ws.id);
    qc.invalidateQueries({ queryKey: ['projects', ws.id] });
    navigate('/dashboard');
  };

  const kind = dialog?.kind;
  const ws = dialog?.ws;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-gradient-to-tr from-[color:var(--color-primary)] to-[color:var(--color-ai)] text-white shadow-md shrink-0">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground tracking-tight leading-none mb-1.5">
              {t('workspaces.title')}
            </h1>
            <p className="text-sm text-muted-foreground leading-none">{t('workspaces.subtitle')}</p>
          </div>
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)}>
          <Plus className="w-3.5 h-3.5" />
          {t('sidebar.create_workspace')}
        </Button>
      </div>

      <div role="tablist" className="flex items-center gap-2 border-b border-border">
        {[
          { id: 'active', label: t('workspaces.tab_active'), count: active.length },
          { id: 'archived', label: t('workspaces.tab_archived'), count: archived.length },
        ].map((x) => (
          <button
            key={x.id}
            role="tab"
            aria-selected={tab === x.id}
            onClick={() => setTab(x.id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              tab === x.id
                ? 'border-[color:var(--color-primary)] text-[color:var(--color-primary)]'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50'
            }`}
          >
            {x.label}
            <span className="text-[10px] px-1.5 rounded-full bg-muted">{x.count}</span>
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="py-20 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[color:var(--color-ai)]" />
        </div>
      ) : shown.length === 0 ? (
        <Card className="py-16 flex flex-col items-center justify-center border border-border text-muted-foreground">
          <Briefcase className="w-10 h-10 opacity-30 mb-2" />
          <p className="text-xs font-semibold">
            {tab === 'active' ? t('workspaces.empty_active') : t('workspaces.empty_archived')}
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] auto-rows-fr gap-4">
          {pageItems.map((w) => (
            <WorkspaceCard
              key={w.id}
              ws={w}
              isCurrent={w.id === activeWsId}
              isOwner={w.owner_id === user?.id}
              isLastPersonal={isLastPersonal(w)}
              onOpen={() => open(w)}
              onAction={(k) => setDialog({ kind: k, ws: w })}
            />
          ))}
        </div>
      )}
      <Pagination
        page={page}
        pageSize={pager.pageSize}
        total={shown.length}
        onPageChange={pager.setPage}
        onPageSizeChange={pager.setPageSize}
        pageSizes={[12, 24, 48]}
      />

      <AnimatePresence>
        {kind === 'rename' && (
          <RenameModal
            ws={ws}
            isPending={action.isPending}
            onClose={() => setDialog(null)}
            onSave={(name) => run('rename', ws, name)}
          />
        )}
        {kind === 'transfer' && (
          <TransferForWorkspace
            ws={ws}
            ownerId={ws.owner_id}
            isPending={action.isPending}
            onClose={() => setDialog(null)}
            onConfirm={(userId) => run('transfer', ws, userId)}
          />
        )}
        {showCreate && (
          <CreateWorkspaceModal
            onClose={() => {
              setShowCreate(false);
              refresh();
            }}
          />
        )}
      </AnimatePresence>

      {['archive', 'unarchive', 'leave'].map((k) => (
        <ConfirmDialog
          key={k}
          isOpen={kind === k}
          onClose={() => setDialog(null)}
          onConfirm={() => run(k, ws)}
          isPending={action.isPending}
          destructive={k === 'leave'}
          title={t(`workspaces.${k}_title`)}
          confirmLabel={t(`workspaces.${k}`)}
          description={ws ? t(`workspaces.${k}_desc`, { name: ws.name }) : ''}
        />
      ))}
      <ConfirmDeleteDialog
        isOpen={kind === 'delete'}
        onClose={() => setDialog(null)}
        onConfirm={() => run('delete', ws)}
        isDeleting={action.isPending}
        title={t('workspaces.delete_title')}
        confirmLabel={t('workspaces.delete')}
        confirmWord={ws?.name || 'delete'}
        description={ws ? t('workspaces.delete_desc', { name: ws.name }) : ''}
      />
    </div>
  );
}

function WorkspaceCard({ ws, isCurrent, isOwner, isLastPersonal, onOpen, onAction }) {
  const { t } = useTranslation();
  const isArchived = !!ws.archived_at;
  const canDelete = isOwner && ws.projects_count === 0 && !isLastPersonal;
  const deleteHint = isLastPersonal
    ? t('workspace.last_personal')
    : ws.projects_count > 0
      ? t('workspace.not_empty')
      : undefined;
  return (
    // h-full + a fixed layout (one line per field, one action row at the
    // bottom): every card of the grid has the same height
    <Card className="p-5 border border-border flex flex-col h-full">
      <div className="flex items-start gap-2.5">
        <div className="w-9 h-9 rounded-lg bg-[color:var(--color-ai)]/10 text-[color:var(--color-ai)] flex items-center justify-center font-bold text-sm shrink-0">
          {ws.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-foreground truncate" title={ws.name}>
            {ws.name}
          </h3>
          <p className="text-[10px] text-muted-foreground truncate">
            {ws.type === 'team' ? t('workspaces.type_team') : t('workspaces.type_personal')}
            {isCurrent && !isArchived && (
              <span className="ml-1.5 font-semibold text-[color:var(--color-ai)]">
                • {t('workspaces.current')}
              </span>
            )}
          </p>
        </div>
        <Badge variant="outline" className="text-[9px] gap-1 shrink-0 max-w-[45%] truncate">
          {isOwner && <Crown className="w-2.5 h-2.5 text-amber-500 shrink-0" />}
          <span className="truncate">{roleLabel(t, ws.my_role)}</span>
        </Badge>
      </div>

      <div className="text-[11px] text-muted-foreground space-y-1 mt-3">
        <p className="truncate">
          {t('workspaces.owner')}:{' '}
          <span className="text-foreground font-medium">
            {isOwner ? t('workspaces.you') : ws.owner_name}
          </span>
        </p>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            <Users className="w-3 h-3" /> {t('workspaces.members', { count: ws.members_count })}
          </span>
          <span className="flex items-center gap-1">
            <FolderKanban className="w-3 h-3" />{' '}
            {t('workspaces.projects', { count: ws.projects_count })}
          </span>
        </div>
        <p>
          {isArchived
            ? t('workspaces.archived_on', {
                date: format(new Date(ws.archived_at), 'dd/MM/yyyy'),
              })
            : t('workspaces.created_on', {
                date: format(new Date(ws.created_at), 'dd/MM/yyyy'),
              })}
        </p>
      </div>

      <div className="mt-auto pt-3 border-t border-border/70 flex items-center gap-1 min-h-[2.75rem]">
        {isArchived ? (
          isOwner ? (
            <Button size="xs" variant="outline" onClick={() => onAction('unarchive')}>
              <ArchiveRestore className="w-3 h-3" /> {t('workspaces.unarchive')}
            </Button>
          ) : (
            <span className="text-[11px] text-muted-foreground">
              {t('workspaces.archived_badge')}
            </span>
          )
        ) : (
          <Button size="xs" variant="outline" onClick={onOpen}>
            <ArrowRight className="w-3 h-3" /> {t('workspaces.open')}
          </Button>
        )}
        <div className="ml-auto flex items-center gap-0.5">
          {isOwner && !isArchived && (
            <IconAction
              icon={Edit2}
              label={t('workspaces.rename')}
              onClick={() => onAction('rename')}
            />
          )}
          {isOwner && !isArchived && ws.type === 'team' && (
            <IconAction
              icon={Crown}
              label={t('workspaces.transfer')}
              onClick={() => onAction('transfer')}
            />
          )}
          {isOwner && !isArchived && (
            <IconAction
              icon={Archive}
              label={t('workspaces.archive')}
              hint={isLastPersonal ? t('workspaces.last_personal_archive') : undefined}
              disabled={isLastPersonal}
              onClick={() => onAction('archive')}
            />
          )}
          {isOwner && (
            <IconAction
              icon={Trash2}
              label={t('workspaces.delete')}
              hint={deleteHint}
              disabled={!canDelete}
              danger
              onClick={() => onAction('delete')}
            />
          )}
          {!isOwner && (
            <IconAction
              icon={LogOut}
              label={t('workspaces.leave')}
              danger
              onClick={() => onAction('leave')}
            />
          )}
        </div>
      </div>
    </Card>
  );
}

function RenameModal({ ws, isPending, onClose, onSave }) {
  const { t } = useTranslation();
  const [name, setName] = useState(ws.name);
  const trimmed = name.trim();
  const valid = trimmed.length >= 2 && trimmed.length <= 100 && trimmed !== ws.name;
  return (
    <Modal
      title={t('workspaces.rename_title')}
      icon={<Edit2 className="w-4 h-4" />}
      onClose={onClose}
      maxWidth="max-w-sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t('common.cancel', { defaultValue: 'Cancel' })}
          </Button>
          <Button type="submit" form="rename-ws-form" size="sm" disabled={!valid || isPending}>
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {t('common.save', { defaultValue: 'Save' })}
          </Button>
        </div>
      }
    >
      <form
        id="rename-ws-form"
        className="p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onSave(trimmed);
        }}
      >
        <label
          htmlFor="ws-name"
          className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5"
        >
          {t('workspaces.name')}
        </label>
        <input
          id="ws-name"
          value={name}
          maxLength={100}
          autoFocus
          onChange={(e) => setName(e.target.value)}
          className="w-full bg-background border border-border rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-[color:var(--color-ai)] focus:ring-1 focus:ring-[color:var(--color-ai)]"
        />
      </form>
    </Modal>
  );
}

/** The transfer dialog with the workspace's members loaded. */
function TransferForWorkspace({ ws, ownerId, isPending, onClose, onConfirm }) {
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['workspace-members', ws.id],
    queryFn: () => workspaceService.getMembers(ws.id),
  });
  const members = rows
    .map((r) => r.user)
    .filter((u) => u && u.id !== ownerId && u.is_active !== false);
  return (
    <TransferOwnerModal
      workspaceName={ws.name}
      members={members}
      isLoading={isLoading}
      isPending={isPending}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}
