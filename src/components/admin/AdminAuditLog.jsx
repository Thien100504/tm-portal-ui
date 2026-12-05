import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { History, Loader2 } from 'lucide-react';

import adminService from '@/services/adminService';
import { AUDIT_ACTIONS, describeDetails } from '@/lib/adminAudit';
import { Card } from '@/components/ui/Card';
import { Pagination } from '@/components/ui/Pagination';
import { usePager } from '@/hooks/usePager';
import CustomSelect from '@/components/ui/CustomSelect';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';

/** What system admins did, newest first. */
export default function AdminAuditLog() {
  const { t } = useTranslation();
  const [action, setAction] = useState('');
  const pager = usePager(action, 25);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['admin', 'audit-logs', action, pager.page, pager.pageSize],
    queryFn: () =>
      adminService.listAuditLogs({ action, limit: pager.pageSize, offset: pager.offset }),
    placeholderData: keepPreviousData,
  });
  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-60">
          <CustomSelect
            value={action}
            onChange={setAction}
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

      <Pagination
        page={pager.page}
        pageSize={pager.pageSize}
        total={total}
        onPageChange={pager.setPage}
        onPageSizeChange={pager.setPageSize}
        pageSizes={[25, 50, 100]}
      />
    </div>
  );
}
