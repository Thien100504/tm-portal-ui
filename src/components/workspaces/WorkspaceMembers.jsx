import { AnimatePresence } from 'framer-motion';
import { getApiError } from '@/lib/apiError';
import { useState } from 'react';
import { keepPreviousData, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, MoreVertical, Edit2, Trash2, Mail, Clock, Search, X } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

import workspaceService from '@/services/workspaceService';
import { useActiveWorkspace } from '@/hooks/useActiveWorkspace';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import WorkspaceMemberModal from './WorkspaceMemberModal';
import AvatarFace from '@/components/ui/AvatarFace';
import { Pagination } from '@/components/ui/Pagination';
import { useClientPage, usePager } from '@/hooks/usePager';
import { useDebounce } from '@/hooks/useDebounce';

export default function WorkspaceMembers() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { activeWorkspaceId, activeWorkspace } = useActiveWorkspace();
  const [modalState, setModalState] = useState({ isOpen: false, mode: 'invite', member: null });
  const [removeMemberTarget, setRemoveMemberTarget] = useState(null);
  const [cancelInvTarget, setCancelInvTarget] = useState(null);

  // a page at a time from the API, searched there by name or email
  const [query, setQuery] = useState('');
  const search = useDebounce(query, 300);
  const pager = usePager(`${activeWorkspaceId}|${search}`);
  const { data: memberData, isLoading } = useQuery({
    queryKey: ['workspace-members', activeWorkspaceId, 'page', search, pager.page, pager.pageSize],
    queryFn: () =>
      workspaceService.getMembersPage(activeWorkspaceId, {
        q: search,
        limit: pager.pageSize,
        offset: pager.offset,
      }),
    placeholderData: keepPreviousData,
    enabled: !!activeWorkspaceId,
  });
  const members = memberData?.items ?? [];
  const memberTotal = memberData?.total ?? 0;

  const { data: invitations = [] } = useQuery({
    queryKey: ['workspace-invitations', activeWorkspaceId],
    queryFn: () => workspaceService.getInvitations(activeWorkspaceId),
    enabled: !!activeWorkspaceId,
  });

  const removeMutation = useMutation({
    mutationFn: (userId) => workspaceService.removeMember(activeWorkspaceId, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace-members', activeWorkspaceId] });
      toast.success(t('workspace.member_removed'));
    },
    onError: (err) => toast.error(getApiError(err, t('common.error'))),
  });

  const cancelInvMutation = useMutation({
    mutationFn: (inviteId) => workspaceService.cancelInvitation(activeWorkspaceId, inviteId),
    onSuccess: () => {
      queryClient.invalidateQueries(['workspace-invitations', activeWorkspaceId]);
      toast.success(t('workspace.invitation_cancelled', { defaultValue: 'Invitation cancelled' }));
    },
    onError: (err) => toast.error(getApiError(err, t('common.error'))),
  });

  const { pageItems: invitationPage, pagination: invitationPagination } = useClientPage(
    invitations,
    activeWorkspaceId,
    10
  );

  const openInviteModal = () => setModalState({ isOpen: true, mode: 'invite', member: null });
  const openEditModal = (member) => setModalState({ isOpen: true, mode: 'edit', member });

  if (isLoading) {
    return <div className="p-8 text-center text-muted-foreground">{t('common.loading')}</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">{t('workspace.members')}</h2>
          <p className="text-sm text-muted-foreground">{t('workspace.members_desc')}</p>
        </div>
        <Button
          onClick={openInviteModal}
          className="gap-2 bg-[color:var(--color-primary)] hover:bg-[color:var(--color-primary)]/90 text-primary-foreground"
        >
          <Plus className="w-4 h-4" />
          {t('workspace.invite_member')}
        </Button>
      </div>

      {(search || memberTotal > 10) && (
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            aria-label={t('workspace.search_members')}
            placeholder={t('workspace.search_members')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-[color:var(--color-ai)]"
          />
        </div>
      )}

      <div className="rounded-xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('common.user')}</TableHead>
              <TableHead>{t('workspace.role')}</TableHead>
              <TableHead>{t('common.joined')}</TableHead>
              <TableHead className="w-[80px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member) => {
              const isOwner = member.user_id === activeWorkspace?.owner_id;

              return (
                <TableRow key={member.user_id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-[11px]">
                        <AvatarFace name={member.user?.full_name} src={member.user?.avatar_url} />
                      </div>
                      <div>
                        <p className="font-medium text-foreground">{member.user?.full_name}</p>
                        <div className="flex items-center gap-1.5 text-muted-foreground text-[11px] mt-0.5">
                          <Mail className="w-3 h-3" /> {member.user?.email}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {Boolean(member.role?.name || member.workspace_role) && (
                        <Badge
                          variant="outline"
                          className="font-medium capitalize text-[10px] px-2 py-0.5"
                        >
                          {member.role?.name || member.workspace_role}
                        </Badge>
                      )}
                      {isOwner && (
                        <Badge
                          variant="glass"
                          className="bg-primary/10 text-primary border-primary/20 text-[9px]"
                        >
                          {t('workspace.owner')}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-xs">
                    {member.joined_at ? format(new Date(member.joined_at), 'MMM d, yyyy') : '-'}
                  </TableCell>
                  <TableCell className="text-right">
                    {!isOwner && (
                      <DropdownMenu
                        mode="click"
                        align="end"
                        trigger={
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-8 h-8 rounded-md text-muted-foreground hover:text-foreground"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        }
                        content={
                          <div className="w-40 p-1">
                            <button
                              onClick={() => openEditModal(member)}
                              className="w-full flex items-center gap-2 px-2 py-1.5 text-xs rounded-md transition-colors hover:bg-muted text-foreground font-medium"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              {t('common.edit')}
                            </button>
                            <div className="h-px bg-border my-1" />
                            <button
                              onClick={() => setRemoveMemberTarget(member)}
                              className="w-full flex items-center gap-2 px-2 py-1.5 text-xs rounded-md transition-colors hover:bg-rose-500/10 text-rose-500 font-medium"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              {t('common.delete', { defaultValue: 'Remove' })}
                            </button>
                          </div>
                        }
                      />
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
            {members.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="p-8 text-center text-muted-foreground">
                  {search ? t('workspace.no_member_match') : t('workspace.no_members')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <Pagination
        page={pager.page}
        pageSize={pager.pageSize}
        total={memberTotal}
        onPageChange={pager.setPage}
        onPageSizeChange={pager.setPageSize}
      />

      {invitations.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
            <Clock className="w-4 h-4" />
            {t('workspace.pending_invitations', { defaultValue: 'Pending Invitations' })}
            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
              {invitations.length}
            </Badge>
          </h3>
          <div className="rounded-xl border border-border bg-card shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('common.email', { defaultValue: 'Email' })}</TableHead>
                  <TableHead>{t('workspace.role', { defaultValue: 'Role' })}</TableHead>
                  <TableHead>{t('workspace.expires', { defaultValue: 'Expires' })}</TableHead>
                  <TableHead className="w-[80px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invitationPage.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center">
                          <Mail className="w-4 h-4" />
                        </div>
                        <span className="font-medium text-foreground">{inv.email}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="font-medium capitalize text-[10px] px-2 py-0.5"
                      >
                        {inv.role?.name || '-'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-xs">
                      {inv.expires_at ? format(new Date(inv.expires_at), 'MMM d, yyyy') : '-'}
                    </TableCell>
                    <TableCell className="text-right">
                      <button
                        onClick={() => setCancelInvTarget(inv)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 px-2 py-1 rounded-md transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                        {t('common.cancel', { defaultValue: 'Cancel' })}
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination {...invitationPagination} />
        </div>
      )}

      <AnimatePresence>
        {modalState.isOpen && (
          <WorkspaceMemberModal
            mode={modalState.mode}
            member={modalState.member}
            onClose={() => setModalState({ isOpen: false, mode: 'invite', member: null })}
          />
        )}
      </AnimatePresence>

      <ConfirmDeleteDialog
        isOpen={!!removeMemberTarget}
        onClose={() => setRemoveMemberTarget(null)}
        onConfirm={() => {
          removeMutation.mutate(removeMemberTarget.user_id);
          setRemoveMemberTarget(null);
        }}
        title={t('workspace.remove_member_title', 'Remove member')}
        description={t('workspace.remove_member_desc', {
          name: removeMemberTarget?.user?.full_name,
          defaultValue: '"{{name}}" will be removed from the workspace.',
        })}
        isDeleting={removeMutation.isPending}
      />

      <ConfirmDeleteDialog
        isOpen={!!cancelInvTarget}
        onClose={() => setCancelInvTarget(null)}
        onConfirm={() => {
          cancelInvMutation.mutate(cancelInvTarget.id);
          setCancelInvTarget(null);
        }}
        title={t('workspace.cancel_invite_title', 'Cancel invitation')}
        description={t('workspace.cancel_invite_desc', {
          email: cancelInvTarget?.email,
          defaultValue: 'The invitation sent to {{email}} will be cancelled.',
        })}
        confirmWord="cancel"
        isDeleting={cancelInvMutation.isPending}
      />
    </div>
  );
}
