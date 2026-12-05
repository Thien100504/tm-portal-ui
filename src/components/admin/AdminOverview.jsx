import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  Activity,
  Briefcase,
  CheckCircle2,
  FolderKanban,
  Loader2,
  UserPlus,
  Users,
} from 'lucide-react';

import adminService from '@/services/adminService';
import { Card } from '@/components/ui/Card';
import AvatarFace from '@/components/ui/AvatarFace';

/** System overview: users, workspaces, projects, tasks, newest accounts. */
export default function AdminOverview() {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: adminService.getOverview,
    staleTime: 30_000,
  });

  if (isLoading || !data) {
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[color:var(--color-ai)]" />
      </div>
    );
  }
  const { users, workspaces, projects, tasks } = data;
  const donePct = tasks.total ? Math.round((tasks.done / tasks.total) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Figure
          icon={Users}
          color="text-[color:var(--color-primary)]"
          label={t('admin.ov_users')}
          value={users.total}
          lines={[
            t('admin.ov_users_active', { count: users.active }),
            t('admin.ov_users_blocked', { count: users.blocked }),
            t('admin.ov_users_admins', { count: users.admins }),
          ]}
        />
        <Figure
          icon={Briefcase}
          color="text-[color:var(--color-ai)]"
          label={t('admin.ov_workspaces')}
          value={workspaces.total}
          lines={[
            t('admin.ov_ws_team', { count: workspaces.team }),
            t('admin.ov_ws_personal', { count: workspaces.personal }),
            t('admin.ov_archived', { count: workspaces.archived }),
          ]}
        />
        <Figure
          icon={FolderKanban}
          color="text-amber-500"
          label={t('admin.ov_projects')}
          value={projects.total}
          lines={[
            t('admin.ov_projects_active', { count: projects.total - projects.archived }),
            t('admin.ov_archived', { count: projects.archived }),
          ]}
        />
        <Figure
          icon={CheckCircle2}
          color="text-[color:var(--color-success)]"
          label={t('admin.ov_tasks')}
          value={tasks.total}
          lines={[
            t('admin.ov_tasks_done', { count: tasks.done, pct: donePct }),
            t('admin.ov_tasks_overdue', { count: tasks.overdue }),
            t('admin.ov_tasks_new', { count: tasks.created_7d }),
          ]}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Card className="p-4 border border-border space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
            <Activity className="w-3.5 h-3.5" /> {t('admin.ov_last_7_days')}
          </h3>
          <Meter label={t('admin.ov_active_7d')} value={users.active_7d} total={users.total} />
          <Meter label={t('admin.ov_new_7d')} value={users.new_7d} total={users.total} />
          <Meter label={t('admin.ov_tasks_done_label')} value={tasks.done} total={tasks.total} />
        </Card>

        <Card className="p-4 border border-border">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2 mb-3">
            <UserPlus className="w-3.5 h-3.5" /> {t('admin.ov_recent_users')}
          </h3>
          <ul className="space-y-2">
            {data.recent_users.map((u) => (
              <li key={u.id} className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold">
                  <AvatarFace name={u.full_name} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-foreground truncate">{u.full_name}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{u.email}</p>
                </div>
                <span className="text-[10px] text-muted-foreground">
                  {format(new Date(u.created_at), 'dd/MM/yyyy')}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function Figure({ icon: Icon, color, label, value, lines }) {
  return (
    <Card className="p-4 border border-border">
      <div className="flex items-center gap-2 mb-2">
        <div className={`p-1.5 rounded-lg bg-muted/50 ${color}`}>
          <Icon className="w-4 h-4" />
        </div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
      </div>
      <p className="text-2xl font-bold text-foreground leading-none mb-2">{value}</p>
      <ul className="text-[11px] text-muted-foreground space-y-0.5">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </Card>
  );
}

/** A labelled bar: value out of total. */
function Meter({ label, value, total }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between text-[11px] mb-1">
        <span className="text-foreground">{label}</span>
        <span className="text-muted-foreground tabular-nums">
          {value} / {total} ({pct}%)
        </span>
      </div>
      <div
        className="h-1.5 rounded-full bg-muted overflow-hidden"
        role="meter"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={total}
      >
        <div
          className="h-full rounded-full bg-[color:var(--color-ai)]"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
