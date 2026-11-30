import { Link } from 'react-router-dom';
import { Calendar, GanttChart, Goal, LayoutGrid, ListTodo, Sparkles, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import KanbanFilter from '@/components/KanbanFilter';
import AvatarFace from '@/components/ui/AvatarFace';
import { Button } from '@/components/ui/Button';

/** Title, view switcher (board / list / calendar), team, filters and links of the board. */
export default function KanbanHeader({
  projectId,
  projectWorkspace,
  wsSettings,
  activeView,
  handleViewChange,
  membersOn,
  members,
  onOpenMembers,
  filters,
  setFilters,
  sprints,
  isWaterfall,
  sprintOn,
}) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-between pb-4 shrink-0">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-[color:var(--color-ai)]/10 border border-[color:var(--color-ai)]/20 text-[color:var(--color-ai)]">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground tracking-tight">
            {projectWorkspace?.type === 'personal' ? t('kanban.tasks_title') : t('kanban.title')}
          </h1>
          <p className="text-[12px] text-muted-foreground mt-0.5">
            {projectWorkspace?.type === 'personal'
              ? t('kanban.tasks_subtitle')
              : t('kanban.subtitle')}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {/* View Switcher */}
        <div className="flex items-center bg-muted/50 rounded-lg p-1 border border-border shadow-sm">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleViewChange('board')}
            className={`h-7 px-2.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-all ${activeView === 'board' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            {t('kanban.view_board')}
          </Button>
          {wsSettings.enable_list_view !== false && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleViewChange('list')}
              className={`h-7 px-2.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-all ${activeView === 'list' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
            >
              <ListTodo className="w-3.5 h-3.5" />
              {t('kanban.view_list')}
            </Button>
          )}
          {wsSettings.enable_calendar !== false && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleViewChange('calendar')}
              className={`h-7 px-2.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-all ${activeView === 'calendar' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
            >
              <Calendar className="w-3.5 h-3.5" />
              {t('kanban.view_calendar')}
            </Button>
          )}
        </div>

        {/* Avatar Stack for Team Members */}
        {membersOn && (
          <button
            onClick={onOpenMembers}
            className="flex items-center gap-2 text-xs font-medium bg-card hover:bg-muted px-2.5 py-1.5 rounded-md border border-border transition-colors shadow-sm group"
          >
            <div className="flex -space-x-1.5">
              {members.slice(0, 4).map((m) => (
                <div
                  key={m.user_id}
                  className="w-6 h-6 rounded-full bg-gradient-to-tr from-primary to-ai text-[9px] font-bold text-white flex items-center justify-center ring-2 ring-card group-hover:ring-muted transition-colors shadow-sm"
                  title={m.user?.full_name}
                >
                  <AvatarFace name={m.user?.full_name} src={m.user?.avatar_url} />
                </div>
              ))}
              {members.length > 4 && (
                <div className="w-6 h-6 rounded-full bg-muted text-[9px] font-bold text-muted-foreground flex items-center justify-center ring-2 ring-card group-hover:ring-muted transition-colors shadow-sm">
                  +{members.length - 4}
                </div>
              )}
              {members.length === 0 && <Users className="w-3.5 h-3.5 text-muted-foreground" />}
            </div>
            <span className="text-muted-foreground">{t('kanban.team')}</span>
          </button>
        )}

        <KanbanFilter
          filters={filters}
          setFilters={setFilters}
          members={members}
          sprints={sprints}
          showAssignees={membersOn}
        />

        {isWaterfall && (
          <Link
            to={`/projects/${projectId}/waterfall`}
            className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground bg-card hover:bg-muted border border-border px-3 py-1.5 rounded-md transition-colors shadow-sm"
          >
            <GanttChart className="w-3.5 h-3.5" /> {t('sidebar.waterfall')}
          </Link>
        )}

        {sprintOn && (
          <Link
            to={`/projects/${projectId}/sprints`}
            className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground bg-card hover:bg-muted border border-border px-3 py-1.5 rounded-md transition-colors shadow-sm"
          >
            <Goal className="w-3.5 h-3.5" /> Sprints
          </Link>
        )}
      </div>
    </div>
  );
}
