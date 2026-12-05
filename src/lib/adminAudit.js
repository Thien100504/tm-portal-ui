/** Admin log: the actions an entry can have, and its details in words. */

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
