import DatePicker from '@/components/ui/DatePicker';
import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/Button';

// ── Edit sprint inline form ────────────────────────────────────────────
export function EditSprintForm({ sprint, onSave, onCancel, t }) {
  const [form, setForm] = useState({
    name: sprint.name,
    goal: sprint.goal || '',
    start_date: sprint.start_date || '',
    end_date: sprint.end_date || '',
  });

  return (
    <div className="px-4 py-3 space-y-2.5">
      <div className="flex gap-2">
        <input
          autoFocus
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          placeholder={t('sprintBoard.form.name_placeholder')}
          className="flex-1 bg-background border border-border rounded-md px-3 py-1.5 text-sm outline-none focus:border-[color:var(--color-ai)]"
        />
        <input
          value={form.goal}
          onChange={(e) => setForm((f) => ({ ...f, goal: e.target.value }))}
          placeholder={t('sprintBoard.form.goal_placeholder')}
          className="flex-1 bg-background border border-border rounded-md px-3 py-1.5 text-sm outline-none focus:border-[color:var(--color-ai)]"
        />
      </div>
      <div className="flex gap-2 items-center">
        <div className="flex items-center gap-1.5">
          <label className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest shrink-0">
            {t('sprintBoard.form.plan')}
          </label>
          <DatePicker
            size="sm"
            value={form.start_date}
            onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
          />
          <span className="text-muted-foreground text-xs">→</span>
          <DatePicker
            size="sm"
            value={form.end_date}
            onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))}
          />
        </div>
        <div className="flex gap-1.5 ml-auto">
          <Button
            size="sm"
            onClick={() =>
              onSave({
                name: form.name.trim(),
                goal: form.goal.trim() || null,
                start_date: form.start_date || null,
                end_date: form.end_date || null,
              })
            }
            disabled={!form.name.trim()}
            className="flex items-center gap-1"
          >
            <Check className="w-3.5 h-3.5" /> {t('sprintBoard.form.save')}
          </Button>
          <Button variant="ghost" size="sm" onClick={onCancel}>
            {t('sprintBoard.form.cancel')}
          </Button>
        </div>
      </div>
    </div>
  );
}
