import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Archive, ArchiveRestore, FolderKanban, Loader2, Search } from 'lucide-react';

import adminService from '@/services/adminService';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { ProjectStatus, StatusFilter } from '@/components/admin/StatusFilter';
import { Pagination } from '@/components/ui/Pagination';
import { useDebounce } from '@/hooks/useDebounce';
import { usePager } from '@/hooks/usePager';

/** Every project of the system, with archive / restore. */
export default function AdminProjects() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [confirm, setConfirm] = useState(null); // { project, archive: bool }

  // a page at a time, searched and filtered by the API
  const search = useDebounce(query, 300);
  const pager = usePager(`${search}|${filter}`);
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'projects', search, filter, pager.page, pager.pageSize],
    queryFn: () =>
      adminService.listProjects({
        q: search,
        status: filter,
        limit: pager.pageSize,
        offset: pager.offset,
      }),
    placeholderData: keepPreviousData,
  });
  const shown = data?.items ?? [];

  const mutation = useMutation({
    mutationFn: ({ project, archive }) =>
      archive ? adminService.archiveProject(project.id) : adminService.unarchiveProject(project.id),
    onSuccess: (_d, { project, archive }) => {
      toast.success(
        t(archive ? 'admin.project_archived' : 'admin.project_restored', { name: project.name })
      );
      setConfirm(null);
      for (const key of ['projects', 'overview', 'audit-logs', 'workspaces', 'workspace']) {
        qc.invalidateQueries({ queryKey: ['admin', key] });
      }
      qc.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err) => toast.error(t('common.error'), { description: err.translatedMessage || '' }),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            aria-label={t('admin.search_projects')}
            placeholder={t('admin.search_projects')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-[color:var(--color-ai)]"
          />
        </div>
        <div className="flex items-center gap-3">
          <StatusFilter value={filter} onChange={setFilter} />
        </div>
      </div>

      <Card className="border border-border overflow-hidden">
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="py-20 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[color:var(--color-ai)]" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <TableHead className="py-3 px-4 h-auto">{t('admin.col_project')}</TableHead>
                  <TableHead className="py-3 px-4 h-auto">{t('admin.col_workspace')}</TableHead>
                  <TableHead className="py-3 px-4 h-auto">{t('admin.col_owner')}</TableHead>
                  <TableHead className="py-3 px-4 h-auto">{t('admin.col_progress')}</TableHead>
                  <TableHead className="py-3 px-4 h-auto">{t('admin.column_status')}</TableHead>
                  <TableHead className="py-3 px-4 h-auto">{t('admin.col_created')}</TableHead>
                  <TableHead className="py-3 px-4 h-auto text-right">
                    {t('admin.column_actions')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="text-xs">
                {shown.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                      <FolderKanban className="w-8 h-8 opacity-30 mx-auto mb-2" />
                      {t('admin.no_projects')}
                    </TableCell>
                  </TableRow>
                ) : (
                  shown.map((p) => {
                    const pct = p.tasks_count
                      ? Math.round((p.tasks_done / p.tasks_count) * 100)
                      : 0;
                    const archived = p.status === 'archived';
                    return (
                      <TableRow key={p.id} className="hover:bg-muted/20">
                        <TableCell className="py-2.5 px-4">
                          <p className="font-semibold text-foreground">{p.name}</p>
                          <p className="text-[10px] text-muted-foreground capitalize">
                            {p.methodology}
                          </p>
                        </TableCell>
                        <TableCell className="py-2.5 px-4">
                          {p.workspace_name}
                          {p.workspace_archived && (
                            <span className="ml-1.5 text-[10px] text-amber-600">
                              ({t('workspaces.archived_badge')})
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="py-2.5 px-4">
                          <p>{p.owner_name || '—'}</p>
                          <p className="text-[10px] text-muted-foreground">{p.owner_email}</p>
                        </TableCell>
                        <TableCell className="py-2.5 px-4 min-w-28">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-16 rounded-full bg-muted overflow-hidden">
                              <div
                                className="h-full bg-[color:var(--color-success)]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-muted-foreground tabular-nums">
                              {p.tasks_done}/{p.tasks_count}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="py-2.5 px-4">
                          <ProjectStatus status={p.status} />
                        </TableCell>
                        <TableCell className="py-2.5 px-4 text-muted-foreground">
                          {format(new Date(p.created_at), 'dd/MM/yyyy')}
                        </TableCell>
                        <TableCell className="py-2.5 px-4 text-right">
                          <Button
                            size="xs"
                            variant="ghost"
                            // restored with its workspace, not alone
                            disabled={archived && p.workspace_archived}
                            title={
                              archived && p.workspace_archived ? t('workspace.archived') : undefined
                            }
                            onClick={() => setConfirm({ project: p, archive: !archived })}
                          >
                            {archived ? (
                              <>
                                <ArchiveRestore className="w-3 h-3" /> {t('workspaces.unarchive')}
                              </>
                            ) : (
                              <>
                                <Archive className="w-3 h-3" /> {t('workspaces.archive')}
                              </>
                            )}
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </div>
      </Card>
      <Pagination
        page={pager.page}
        pageSize={pager.pageSize}
        total={data?.total ?? 0}
        onPageChange={pager.setPage}
        onPageSizeChange={pager.setPageSize}
      />

      <ConfirmDialog
        isOpen={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={() => mutation.mutate(confirm)}
        isPending={mutation.isPending}
        title={t(confirm?.archive ? 'admin.project_archive_title' : 'admin.project_restore_title')}
        confirmLabel={t(confirm?.archive ? 'workspaces.archive' : 'workspaces.unarchive')}
        description={
          confirm
            ? t(confirm.archive ? 'admin.project_archive_desc' : 'admin.project_restore_desc', {
                name: confirm.project.name,
              })
            : ''
        }
      />
    </div>
  );
}
