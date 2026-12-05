import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ChevronLeft, ChevronRight, History, Loader2 } from 'lucide-react';

import adminService from '@/services/adminService';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import CustomSelect from '@/components/ui/CustomSelect';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';

export const AUDIT_ACTIONS = [
  'user.role',
  'user.status',
  'user.profile',
  'user.password_reset',
  'workspace.archive',
  'workspace.unarchive',
  'workspace.transfer',
  'workspace.delete',
  'project.archive',
  'project.unarchive',
];
const PAGE = 25;

/** "before → after" and other details of an entry, in words. */
export function describeDetails(t, entry) {
  const d = entry.details || {};
  if (entry.action === 'user.status') return t(`admin.audit_status_${d.after}`);
  if (d.before !== undefined || d.after !== undefined) {
    return `${d.before ?? '—'} → ${d.after ?? '—'}`;
  }
  const parts = [];
  if (d.full_name) parts.push(`${t('admin.field_name')}: ${d.full_name}`);
  if (d.email) parts.push(`Email: ${d.email}`);
  return parts.join(' · ');
}

/** What system admins did, newest first. */
export default function AdminAuditLog() {
  const { t } = useTranslation();
  const [action, setAction] = useState('');
  const [page, setPage] = useState(0);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['admin', 'audit-logs', action, page],
    queryFn: () => adminService.listAuditLogs({ action, limit: PAGE, offset: page * PAGE }),
    placeholderData: keepPreviousData,
  });
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-60">
          <CustomSelect
            value={action}
            onChange={(v) => {
              setAction(v);
              setPage(0);
            }}
            options={[
              { value: '', label: t('admin.audit_all_actions') },
              ...AUDIT_ACTIONS.map((a) => ({ value: a, label: t(`admin.audit_action.${a}`) })),
            ]}
          />
        </div>
        <span className="text-xs text-muted-foreground flex items-center gap-2">
          {isFetching && <Loader2 className="w-3 h-3 animate-spin" />}
          {t('admin.audit_total', { count: total })}
        </span>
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
                  <TableHead className="py-3 px-4 h-auto">{t('admin.audit_time')}</TableHead>
                  <TableHead className="py-3 px-4 h-auto">{t('admin.audit_actor')}</TableHead>
                  <TableHead className="py-3 px-4 h-auto">{t('admin.audit_action_col')}</TableHead>
                  <TableHead className="py-3 px-4 h-auto">{t('admin.audit_target')}</TableHead>
                  <TableHead className="py-3 px-4 h-auto">{t('admin.audit_details')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="text-xs">
                {items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-12 text-center text-muted-foreground">
                      <History className="w-8 h-8 opacity-30 mx-auto mb-2" />
                      {t('admin.audit_empty')}
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((e) => (
                    <TableRow key={e.id} className="hover:bg-muted/20">
                      <TableCell className="py-2.5 px-4 whitespace-nowrap text-muted-foreground">
                        {format(new Date(e.created_at), 'dd/MM/yyyy HH:mm')}
                      </TableCell>
                      <TableCell className="py-2.5 px-4">{e.actor_email}</TableCell>
                      <TableCell className="py-2.5 px-4 font-medium">
                        {t(`admin.audit_action.${e.action}`, { defaultValue: e.action })}
                      </TableCell>
                      <TableCell className="py-2.5 px-4">
                        <span className="text-[10px] uppercase text-muted-foreground mr-1.5">
                          {t(`admin.audit_type.${e.target_type}`, {
                            defaultValue: e.target_type,
                          })}
                        </span>
                        {e.target_label}
                      </TableCell>
                      <TableCell className="py-2.5 px-4 text-muted-foreground">
                        {describeDetails(t, e)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </div>
      </Card>

      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
          <Button
            size="xs"
            variant="outline"
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
            aria-label={t('admin.prev_page')}
          >
            <ChevronLeft className="w-3 h-3" />
          </Button>
          <span>
            {page + 1} / {pages}
          </span>
          <Button
            size="xs"
            variant="outline"
            disabled={page + 1 >= pages}
            onClick={() => setPage((p) => p + 1)}
            aria-label={t('admin.next_page')}
          >
            <ChevronRight className="w-3 h-3" />
          </Button>
        </div>
      )}
    </div>
  );
}
