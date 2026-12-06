import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { keepPreviousData, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Navigate } from 'react-router-dom';
import {
  ShieldAlert,
  Users,
  FolderKanban,
  Lock,
  Unlock,
  Shield,
  User,
  Edit2,
  KeyRound,
  Search,
  Briefcase,
  Mail,
  Loader2,
  AlertCircle,
  LayoutDashboard,
  History,
} from 'lucide-react';
import { format } from 'date-fns';

import { useAuth } from '@/hooks/useAuth';
import adminService from '@/services/adminService';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import CustomSelect from '@/components/ui/CustomSelect';
import { Switch } from '@/components/ui/Switch';
import { Modal } from '@/components/ui/Modal';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { toast } from 'sonner';
import AvatarFace from '@/components/ui/AvatarFace';
import AdminOverview from '@/components/admin/AdminOverview';
import AdminWorkspaces from '@/components/admin/AdminWorkspaces';
import AdminProjects from '@/components/admin/AdminProjects';
import AdminAuditLog from '@/components/admin/AdminAuditLog';
import { StatusFilter } from '@/components/admin/StatusFilter';
import { Pagination } from '@/components/ui/Pagination';
import { useDebounce } from '@/hooks/useDebounce';
import { usePager } from '@/hooks/usePager';
import { passwordProblem } from '@/lib/passwordRules';

export default function AdminPage() {
  const { t } = useTranslation();
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [editModal, setEditModal] = useState({ open: false, user: null });

  // ── Queries ────────────────────────────────────────────────────────
  // users a page at a time, searched and filtered by the API
  const [userStatus, setUserStatus] = useState('all');
  const userQuery = useDebounce(searchQuery, 300);
  const userPager = usePager(`${userQuery}|${userStatus}`);
  const { data: userPage, isLoading: usersLoading } = useQuery({
    queryKey: ['admin', 'users', userQuery, userStatus, userPager.page, userPager.pageSize],
    queryFn: () =>
      adminService.listUsers({
        q: userQuery,
        status: userStatus,
        limit: userPager.pageSize,
        offset: userPager.offset,
      }),
    placeholderData: keepPreviousData,
    enabled: currentUser?.system_role === 'admin' && activeTab === 'users',
  });
  const filteredUsers = userPage?.items ?? [];

  // ── Mutations ──────────────────────────────────────────────────────
  const updateRoleMutation = useMutation({
    mutationFn: ({ userId, role }) => adminService.updateUserRole(userId, role),
    onSuccess: () => {
      toast.success(t('admin.role_updated_success'));
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
    },
    onError: () => toast.error(t('admin.role_update_failed')),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ userId, isActive }) => adminService.updateUserStatus(userId, isActive),
    onSuccess: (data) => {
      toast.success(
        data.is_active ? t('admin.user_unblocked_success') : t('admin.user_blocked_success')
      );
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
    },
    onError: () => toast.error(t('admin.status_update_failed')),
  });

  const handleRoleChange = (userId, newRole) => {
    if (userId === currentUser.id) return toast.error(t('admin.cannot_demote_self'));
    updateRoleMutation.mutate({ userId, role: newRole });
  };

  const handleStatusChange = (userId, currentActive) => {
    if (userId === currentUser.id) return toast.error(t('admin.cannot_block_self'));
    updateStatusMutation.mutate({ userId, isActive: !currentActive });
  };

  const tabs = [
    { id: 'overview', label: t('admin.tab_overview'), icon: LayoutDashboard },
    { id: 'users', label: t('admin.tab_users'), icon: Users },
    { id: 'workspaces', label: t('admin.tab_workspaces'), icon: Briefcase },
    { id: 'projects', label: t('admin.tab_projects'), icon: FolderKanban },
    { id: 'audit', label: t('admin.tab_audit'), icon: History },
  ];

  // On a reload the signed-in user is loaded after the page: wait for it, or an
  // admin who reloads /admin is sent to the dashboard
  if (!currentUser) {
    return (
      <div role="status" className="flex h-64 items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[color:var(--color-ai)]" />
      </div>
    );
  }
  if (currentUser.system_role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3.5">
        <div className="p-2.5 rounded-xl bg-gradient-to-tr from-[color:var(--color-primary)] to-[color:var(--color-ai)] text-white shadow-md shrink-0">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <div className="flex flex-col justify-center">
          <h1 className="text-2xl font-bold text-foreground tracking-tight leading-none mb-1.5">
            {t('admin.title')}
          </h1>
          <p className="text-sm text-muted-foreground leading-none">{t('admin.subtitle')}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-border overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'border-[color:var(--color-primary)] text-[color:var(--color-primary)]'
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ═══════════ Tab: Users ═══════════ */}
      <AnimatePresence mode="wait">
        {activeTab === 'users' && (
          <motion.div
            key="users"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="space-y-4"
          >
            {/* Search */}
            <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  aria-label={t('admin.search_placeholder')}
                  placeholder={t('admin.search_placeholder')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-[color:var(--color-ai)] focus:border-[color:var(--color-ai)]"
                />
              </div>
              <StatusFilter
                value={userStatus}
                onChange={setUserStatus}
                options={['all', 'active', 'blocked']}
              />
            </div>

            {/* Users Table */}
            <Card className="border border-border overflow-hidden">
              <div className="overflow-x-auto">
                {usersLoading ? (
                  <div className="py-20 flex justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[color:var(--color-ai)]" />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        <TableHead className="py-3.5 px-4 h-auto">
                          {t('admin.column_name')}
                        </TableHead>
                        <TableHead className="py-3.5 px-4 h-auto">
                          {t('admin.column_role')}
                        </TableHead>
                        <TableHead className="py-3.5 px-4 h-auto">
                          {t('admin.column_status')}
                        </TableHead>
                        <TableHead className="py-3.5 px-4 h-auto">
                          {t('admin.column_joined')}
                        </TableHead>
                        <TableHead className="py-3.5 px-4 h-auto text-right">
                          {t('admin.column_actions')}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="text-xs">
                      {filteredUsers.length > 0 ? (
                        filteredUsers.map((userItem) => (
                          <TableRow
                            key={userItem.id}
                            className="hover:bg-muted/20 transition-colors"
                          >
                            <TableCell className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[color:var(--color-primary)]/20 to-[color:var(--color-ai)]/20 flex items-center justify-center font-bold text-xs text-[color:var(--color-ai)]">
                                  <AvatarFace name={userItem.full_name} src={userItem.avatar_url} />
                                </div>
                                <div>
                                  <p className="font-semibold text-foreground flex items-center gap-1.5">
                                    {userItem.full_name}
                                    {userItem.id === currentUser.id && (
                                      <Badge
                                        variant="glass"
                                        className="text-[8px] px-1 py-px bg-[color:var(--color-ai)]/15 text-[color:var(--color-ai)] scale-90"
                                      >
                                        {t('common.you')}
                                      </Badge>
                                    )}
                                  </p>
                                  <p className="text-[10px] text-muted-foreground">
                                    {userItem.email}
                                  </p>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="py-3 px-4">
                              <CustomSelect
                                options={[
                                  {
                                    value: 'user',
                                    label: t('admin.role_user'),
                                    icon: <User className="w-3.5 h-3.5 text-muted-foreground" />,
                                  },
                                  {
                                    value: 'admin',
                                    label: t('admin.role_admin'),
                                    icon: (
                                      <Shield className="w-3.5 h-3.5 text-[color:var(--color-ai)]" />
                                    ),
                                  },
                                ]}
                                value={userItem.system_role}
                                onChange={(val) => handleRoleChange(userItem.id, val)}
                                disabled={
                                  userItem.id === currentUser.id || updateRoleMutation.isPending
                                }
                              />
                            </TableCell>
                            <TableCell className="py-3 px-4">
                              {userItem.is_active ? (
                                <Badge
                                  variant="success"
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-semibold"
                                >
                                  <Unlock className="w-2.5 h-2.5" /> {t('admin.filter_active')}
                                </Badge>
                              ) : (
                                <Badge
                                  variant="destructive"
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-semibold"
                                >
                                  <Lock className="w-2.5 h-2.5" /> {t('admin.blocked')}
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="py-3 px-4 text-muted-foreground/80">
                              {format(new Date(userItem.created_at), 'dd/MM/yyyy')}
                            </TableCell>
                            <TableCell className="py-3 px-4">
                              <div className="flex items-center justify-end gap-3">
                                <button
                                  onClick={() => setEditModal({ open: true, user: userItem })}
                                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-foreground hover:bg-muted rounded-lg transition-colors border border-border/50"
                                >
                                  <Edit2 className="w-3 h-3" />{' '}
                                  {t('common.edit', { defaultValue: 'Edit' })}
                                </button>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] text-muted-foreground">
                                    {userItem.is_active ? t('admin.block') : t('admin.unblock')}
                                  </span>
                                  <Switch
                                    checked={userItem.is_active}
                                    disabled={
                                      userItem.id === currentUser.id ||
                                      updateStatusMutation.isPending
                                    }
                                    onCheckedChange={() =>
                                      handleStatusChange(userItem.id, userItem.is_active)
                                    }
                                  />
                                </div>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell
                            colSpan={5}
                            className="py-12 text-center text-muted-foreground"
                          >
                            {t('admin.no_users_found')}
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                )}
              </div>
            </Card>
            <Pagination
              page={userPager.page}
              pageSize={userPager.pageSize}
              total={userPage?.total ?? 0}
              onPageChange={userPager.setPage}
              onPageSizeChange={userPager.setPageSize}
            />
          </motion.div>
        )}

        {activeTab !== 'users' && (
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            {activeTab === 'overview' && <AdminOverview />}
            {activeTab === 'workspaces' && <AdminWorkspaces />}
            {activeTab === 'projects' && <AdminProjects />}
            {activeTab === 'audit' && <AdminAuditLog />}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit User Modal */}
      <AnimatePresence>
        {editModal.open && (
          <EditUserModal
            user={editModal.user}
            currentUserId={currentUser.id}
            onClose={() => setEditModal({ open: false, user: null })}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Edit User Modal ───────────────────────────────────────────────────
function EditUserModal({ user, currentUserId, onClose }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState(user.full_name);
  const [email, setEmail] = useState(user.email);
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState(null);

  const profileMutation = useMutation({
    mutationFn: (data) => adminService.updateUserProfile(user.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      toast.success(t('admin.profile_updated', { defaultValue: 'User profile updated' }));
    },
    onError: (err) => setError(err.translatedMessage || t('common.error')),
  });

  const passwordMutation = useMutation({
    mutationFn: (pw) => adminService.resetPassword(user.id, pw),
    onSuccess: () => {
      setNewPassword('');
      toast.success(
        t('admin.password_reset_success', { defaultValue: 'Password reset successfully' })
      );
    },
    onError: (err) => setError(err.translatedMessage || t('common.error')),
  });

  const handleSave = async (e) => {
    e.preventDefault();
    setError(null);
    // Validate first so that nothing is saved when the password is rejected
    // the sign-up rules: an admin cannot set a weaker password than a user can
    const problem = newPassword ? passwordProblem(newPassword, t) : null;
    if (problem) return setError(problem);
    const updates = {};
    if (fullName !== user.full_name) updates.full_name = fullName;
    if (email !== user.email) updates.email = email;
    try {
      if (Object.keys(updates).length > 0) await profileMutation.mutateAsync(updates);
      if (newPassword) await passwordMutation.mutateAsync(newPassword);
      onClose();
    } catch {
      // the mutation's onError already shows the message in the form
    }
  };

  const isSaving = profileMutation.isPending || passwordMutation.isPending;
  const isSelf = user.id === currentUserId;

  return (
    <Modal
      title={t('admin.edit_user', { defaultValue: 'Edit User' })}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t('common.cancel', { defaultValue: 'Cancel' })}
          </Button>
          <Button type="submit" form="edit-user-form" disabled={isSaving} size="sm">
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {t('common.save', { defaultValue: 'Save' })}
          </Button>
        </div>
      }
    >
      <form id="edit-user-form" onSubmit={handleSave} className="p-5 flex flex-col gap-4">
        {error && (
          <div className="flex items-center gap-2 p-3 text-xs text-[color:var(--color-destructive)] bg-[color:var(--color-destructive)]/10 rounded-lg">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <p className="font-medium">{error}</p>
          </div>
        )}

        {/* User info header */}
        <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg border border-border/50">
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[color:var(--color-primary)]/20 to-[color:var(--color-ai)]/20 flex items-center justify-center font-bold text-sm text-[color:var(--color-ai)]">
            <AvatarFace name={user.full_name} src={user.avatar_url} />
          </div>
          <div>
            <p className="font-semibold text-foreground text-[13px] flex items-center gap-2">
              {user.full_name}
              {isSelf && (
                <Badge
                  variant="glass"
                  className="text-[8px] px-1 py-px bg-[color:var(--color-ai)]/15 text-[color:var(--color-ai)]"
                >
                  You
                </Badge>
              )}
            </p>
            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
              <Mail className="w-3 h-3" /> {user.email}
            </p>
          </div>
        </div>

        {/* Full name */}
        <div>
          <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
            {t('admin.field_name', { defaultValue: 'Full Name' })}
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-[color:var(--color-ai)] focus:ring-1 focus:ring-[color:var(--color-ai)] transition-all"
          />
        </div>

        {/* Email */}
        <div>
          <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
            {t('common.email', { defaultValue: 'Email' })}
          </label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-background border border-border rounded-lg text-[13px] focus:outline-none focus:border-[color:var(--color-ai)] focus:ring-1 focus:ring-[color:var(--color-ai)] transition-all"
            />
          </div>
        </div>

        {/* Reset password */}
        <div>
          <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
            {t('admin.reset_password', { defaultValue: 'Reset Password' })}
            <span className="normal-case tracking-normal font-normal ml-1 opacity-60">
              ({t('common.optional', { defaultValue: 'optional' })})
            </span>
          </label>
          <div className="relative">
            <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t('admin.new_password_placeholder', {
                defaultValue: 'Leave empty to keep current',
              })}
              className="w-full pl-9 pr-3 py-2 bg-background border border-border rounded-lg text-[13px] focus:outline-none focus:border-[color:var(--color-ai)] focus:ring-1 focus:ring-[color:var(--color-ai)] transition-all"
            />
          </div>
          <p className="text-[10px] text-muted-foreground mt-1">
            {t('admin.password_hint', {
              defaultValue: 'Minimum 6 characters. Only fill if you want to change.',
            })}
          </p>
        </div>
      </form>
    </Modal>
  );
}
