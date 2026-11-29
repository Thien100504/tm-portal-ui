import { Columns3, Goal, GanttChart, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const METHODS = [
  { value: 'kanban', icon: Columns3 },
  { value: 'scrum', icon: Goal },
  { value: 'waterfall', icon: GanttChart },
];

/**
 * How a project is run: Kanban (a board), Scrum (sprints) or Waterfall
 * (phases one after another). Scrum is offered only when the workspace uses
 * sprints (a personal workspace does not); the API checks the same rule.
 */
export default function MethodologyPicker({ value, onChange, sprintOn }) {
  const { t } = useTranslation();
  const options = METHODS.filter((m) => m.value !== 'scrum' || sprintOn);

  return (
    <div>
      <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
        {t('methodology.label')}
      </label>
      <div className={`grid gap-2 ${options.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {options.map(({ value: key, icon: Icon }) => {
          const active = value === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(key)}
              className={`relative text-left rounded-lg border px-3 py-2.5 transition-colors ${
                active
                  ? 'border-[color:var(--color-ai)] bg-[color:var(--color-ai)]/10'
                  : 'border-border hover:bg-muted'
              }`}
            >
              <div className="flex items-center gap-1.5 text-[13px] font-medium">
                <Icon className="w-3.5 h-3.5" />
                {t(`methodology.${key}`)}
                {active && <Check className="w-3.5 h-3.5 ml-auto text-[color:var(--color-ai)]" />}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1 leading-snug">
                {t(`methodology.${key}_hint`)}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
