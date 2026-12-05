import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence } from 'framer-motion';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { toast } from 'sonner';
import {
  Archive,
  ArchiveRestore,
  Briefcase,
  Crown,
  Eye,
  Loader2,
  Mail,
  Search,
  Trash2,
} from 'lucide-react';

import adminService from '@/services/adminService';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import TransferOwnerModal from '@/components/workspaces/TransferOwnerModal';
import { IconAction } from '@/components/ui/IconAction';
import { Pagination } from '@/components/ui/Pagination';
import { ProjectStatus, StatusFilter } from '@/components/admin/StatusFilter';
import { useDebounce } from '@/hooks/useDebounce';
import { usePager } from '@/hooks/usePager';

/** Every workspace: detail, archive / restore, hand over, delete. */
export default function AdminWorkspaces() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all'); // all | active | archived
  // { kind: 'detail' | 'archive' | 'unarchive' | 'transfer' | 'delete', ws }
  const [dialog, setDialog] = useState(null);

  // a page at a time, searched and filtered by the API
  const search = useDebounce(query, 300);
  const pager = usePager(`${search}|${filter}`, 12);
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'workspaces', search, filter, pager.page, pager.pageSize],
    queryFn: () =>
      adminService.listWorkspaces({
        q: search,
        status: filter,
        limit: pager.pageSize,
        offset: pager.offset,
      }),
    placeholderData: keepPreviousData,
  });
  const shown = data?.items ?? [];

  const action = useMutation({
    mutationFn: ({ kind, ws, value }) => {
      if (kind === 'archive') return adminService.archiveWorkspace(ws.id);
      if (kind === 'unarchive') return adminService.unarchiveWorkspace(ws.id);
      if (kind === 'transfer') return adminService.transferWorkspace(ws.id, value);
      if (kind === 'delete') return adminService.deleteWorkspace(ws.id);
      throw new Error(kind);
    },
    onSuccess: (_data, { kind, ws }) => {
      toast.success(t(`workspaces.done_${kind}`, { name: ws.name }));
      setDialog(null);
      for (const key of ['workspaces', 'projects', 'overview', 'audit-logs', 'workspace']) {
        qc.invalidateQueries({ queryKey: ['admin', key] });
      }
      qc.invalidateQueries({ queryKey: ['workspaces'] });
    },
    onError: (err) => toast.error(t('common.error'), { description: err.translatedMessage || '' }),
  });
  const run = (kind, ws, value) => action.mutate({ kind, ws, value });

  const kind = dialog?.kind;
  const ws = dialog?.ws;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            aria-label={t('admin.search_workspaces')}
            placeholder={t('admin.search_workspaces')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-[color:var(--color-ai)]"
          />
        </div>
        <StatusFilter value={filter} onChange={setFilter} />
      </div>

      {isLoading ? (
        <div className="py-20 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[color:var(--color-ai)]" />
        </div>
      ) : shown.length === 0 ? (
        <Card className="py-20 flex flex-col items-center justify-center border border-border text-muted-foreground">
          <Briefcase className="w-12 h-12 opacity-30 mb-2" />
          <p className="text-xs font-semibold">{t('admin.no_workspaces_found')}</p>
        </Card>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] auto-rows-fr gap-4">
          {shown.map((w) => {
            const lastPersonal = w.is_last_personal;
            const deleteHint = lastPersonal
              ? t('admin.ws_last_personal')
              : w.projects_count > 0
                ? t('workspace.not_empty')
                : undefined;
            return (
              // h-full + one line per field + one action row: equal card heights
              <Card key={w.id} className="p-5 border border-border flex flex-col h-full">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-semibold text-foreground truncate" title={w.name}>
                    {w.name}
                  </h4>
                  <div className="flex gap-1 shrink-0">
                    {w.archived_at && (
                      <Badge variant="secondary" className="text-[9px]">
                        {t('workspaces.archived_badge')}
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-[9px] uppercase">
                      {t(`workspace.type.${w.type}`, { defaultValue: w.type })}
                    </Badge>
                  </div>
                </div>
                <div className="bg-muted/40 p-2.5 rounded-lg border border-border/50 space-y-0.5 mt-2">
                  <p className="text-xs font-semibold text-card-foreground flex items-center gap-1 min-w-0">
                    <Crown className="w-3 h-3 text-amber-500 shrink-0" />
                    <span className="truncate">{w.owner_name}</span>
                  </p>
                  <p className="text-[10px] text-muted-foreground flex items-center gap-1 min-w-0">
                    <Mail className="w-3 h-3 shrink-0" />
                    <span className="truncate">{w.owner_email}</span>
                  </p>
                </div>
                <div className="flex justify-between gap-2 text-[11px] text-muted-foreground mt-3 whitespace-nowrap">
                  <span>{t('workspaces.projects', { count: w.projects_count })}</span>
                  <span>{t('admin.tasks_count', { count: w.tasks_count })}</span>
                  <span>{t('workspaces.members', { count: w.members_count })}</span>
                  <span>{format(new Date(w.created_at), 'dd/MM/yy')}</span>
                </div>
                <div className="mt-auto pt-3 border-t border-border/70 flex items-center gap-1 min-h-[2.75rem]">
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => setDialog({ kind: 'detail', ws: w })}
                  >
                    <Eye className="w-3 h-3" /> {t('admin.detail')}
                  </Button>
                  <div className="ml-auto flex items-center gap-0.5">
                    {w.type === 'team' && !w.archived_at && (
                      <IconAction
                        icon={Crown}
                        label={t('workspaces.transfer')}
                        onClick={() => setDialog({ kind: 'transfer', ws: w })}
                      />
                    )}
                    {w.archived_at ? (
                      <IconAction
                        icon={ArchiveRestore}
                        label={t('workspaces.unarchive')}
                        onClick={() => setDialog({ kind: 'unarchive', ws: w })}
                      />
                    ) : (
                      <IconAction
                        icon={Archive}
                        label={t('workspaces.archive')}
                        hint={lastPersonal ? t('admin.ws_last_personal') : undefined}
                        disabled={lastPersonal}
                        onClick={() => setDialog({ kind: 'archive', ws: w })}
                      />
                    )}
                    <IconAction
                      icon={Trash2}
                      label={t('workspaces.delete')}
                      hint={deleteHint}
                      disabled={!!deleteHint}
                      danger
                      onClick={() => setDialog({ kind: 'delete', ws: w })}
                    />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <Pagination
        page={pager.page}
        pageSize={pager.pageSize}
        total={data?.total ?? 0}
        onPageChange={pager.setPage}
        onPageSizeChange={pager.setPageSize}
        pageSizes={[12, 24, 48]}
      />

      <AnimatePresence>
        {kind === 'detail' && <WorkspaceDetail id={ws.id} onClose={() => setDialog(null)} />}
        {kind === 'transfer' && (
          <AdminTransfer
            ws={ws}
            isPending={action.isPending}
            onClose={() => setDialog(null)}
            onConfirm={(userId) => run('transfer', ws, userId)}
          />
        )}
      </AnimatePresence>
      {['archive', 'unarchive'].map((k) => (
        <ConfirmDialog
          key={k}
          isOpen={kind === k}
          onClose={() => setDialog(null)}
          onConfirm={() => run(k, ws)}
          isPending={action.isPending}
          title={t(`workspaces.${k}_title`)}
          confirmLabel={t(`workspaces.${k}`)}
          description={ws ? t(`admin.ws_${k}_desc`, { name: ws.name, owner: ws.owner_name }) : ''}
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

function useWorkspaceDetail(id) {
  return useQuery({
    queryKey: ['admin', 'workspace', id],
    queryFn: () => adminService.getWorkspace(id),
  });
}

function WorkspaceDetail({ id, onClose }) {
  const { t } = useTranslation();
  const { data, isLoading } = useWorkspaceDetail(id);
  return (
    <Modal
      title={data?.name || t('admin.detail')}
      subtitle={
        data
          ? data.type === 'team'
            ? t('workspaces.type_team')
            : t('workspaces.type_personal')
          : ''
      }
      icon={<Briefcase className="w-4 h-4" />}
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      {isLoading || !data ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[color:var(--color-ai)]" />
        </div>
      ) : (
        <div className="p-5 space-y-5 overflow-y-auto">
          {data.archived_at && (
            <p className="text-[12px] px-3 py-2 rounded-lg bg-amber-500/10 text-amber-600">
              {t('workspaces.archived_on', {
                date: format(new Date(data.archived_at), 'dd/MM/yyyy'),
              })}
            </p>
          )}
          <section>
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              {t('admin.people')} ({(data.owner ? 1 : 0) + data.members.length})
            </h4>
            <ul className="divide-y divide-border/60 border border-border/60 rounded-lg">
              {[...(data.owner ? [data.owner] : []), ...data.members].map((p) => (
                <li key={p.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-foreground truncate">{p.full_name}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{p.email}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!p.is_active && (
                      <Badge variant="destructive" className="text-[9px]">
                        {t('admin.blocked')}
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-[9px] gap-1">
                      {p.role === 'owner' && <Crown className="w-2.5 h-2.5 text-amber-500" />}
                      {p.role === 'owner' ? t('workspaces.role_owner') : p.role}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              {t('admin.ov_projects')} ({data.projects.length})
            </h4>
            {data.projects.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t('admin.no_projects')}</p>
            ) : (
              <ul className="divide-y divide-border/60 border border-border/60 rounded-lg">
                {data.projects.map((p) => (
                  <li key={p.id} className="flex items-center justify-between px-3 py-2 text-xs">
                    <span className="font-medium text-foreground truncate">{p.name}</span>
                    <span className="flex items-center gap-2 text-[10px] text-muted-foreground shrink-0">
                      <span className="capitalize">{p.methodology}</span>
                      <span>{t('admin.tasks_count', { count: p.tasks_count })}</span>
                      <ProjectStatus status={p.status} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}

function AdminTransfer({ ws, isPending, onClose, onConfirm }) {
  const { data, isLoading } = useWorkspaceDetail(ws.id);
  const members = (data?.members ?? []).filter((m) => m.is_active);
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
