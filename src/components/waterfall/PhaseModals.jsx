import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, Sparkles } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import { todayDay } from '@/lib/gantt';

import { TEMPLATE, isoOf } from '@/components/waterfall/gantt';

const inputClass =
  'w-full bg-background border border-border rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-[color:var(--color-ai)] focus:ring-1 focus:ring-[color:var(--color-ai)] transition-all';

const labelClass =
  'text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5';

export function PhaseFormModal({ phase, onSubmit, onClose, isPending }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    name: phase?.name || '',
    description: phase?.description || '',
    start_date: phase?.start_date || '',
    end_date: phase?.end_date || '',
  });
  const submit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSubmit({
      name: form.name.trim(),
      description: form.description.trim() || null,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
    });
  };
  return (
    <Modal
      title={phase ? t('waterfall.edit_phase') : t('waterfall.add_phase')}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="phase-form" size="sm" disabled={isPending}>
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {t('common.save')}
          </Button>
        </div>
      }
    >
      <form id="phase-form" onSubmit={submit} className="p-5 flex flex-col gap-4">
        <div>
          <label className={labelClass}>{t('waterfall.phase_name')}</label>
          <input
            autoFocus
            value={form.name}
            maxLength={100}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className={inputClass}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>{t('waterfall.start_date')}</label>
            <DatePicker
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>{t('waterfall.end_date')}</label>
            <DatePicker
              value={form.end_date}
              min={form.start_date || undefined}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })}
            />
          </div>
        </div>
        <div>
          <label className={labelClass}>{t('waterfall.description')}</label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className={`${inputClass} resize-none scrollbar-thin`}
          />
        </div>
      </form>
    </Modal>
  );
}

export function TemplateModal({ defaultStart, onSubmit, onClose, isPending }) {
  const { t } = useTranslation();
  const [start, setStart] = useState(defaultStart || isoOf(todayDay()));
  const [days, setDays] = useState(14);
  return (
    <Modal
      title={t('waterfall.template_title')}
      icon={<Sparkles className="w-4 h-4 text-[color:var(--color-ai)]" />}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            size="sm"
            disabled={isPending}
            onClick={() =>
              onSubmit({
                names: TEMPLATE.map((key) => t(`waterfall.phases.${key}`)),
                start_date: start || null,
                days_per_phase: Math.max(1, Math.min(365, Number(days) || 14)),
              })
            }
          >
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {t('waterfall.template_create')}
          </Button>
        </div>
      }
    >
      <div className="p-5 flex flex-col gap-4">
        <ol className="text-[13px] space-y-1 list-decimal list-inside text-muted-foreground">
          {TEMPLATE.map((key) => (
            <li key={key}>{t(`waterfall.phases.${key}`)}</li>
          ))}
        </ol>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>{t('waterfall.start_date')}</label>
            <DatePicker value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>{t('waterfall.days_per_phase')}</label>
            <input
              type="number"
              min={1}
              max={365}
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">{t('waterfall.template_hint')}</p>
      </div>
    </Modal>
  );
}

export function OverrideModal({ ctx, onConfirm, onClose, isPending }) {
  const { t } = useTranslation();
  const isStart = ctx.action === 'start';
  return (
    <Modal
      title={isStart ? t('waterfall.gate_start_title') : t('waterfall.gate_complete_title')}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button size="sm" disabled={isPending} onClick={onConfirm}>
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {isStart ? t('waterfall.start_anyway') : t('waterfall.complete_anyway')}
          </Button>
        </div>
      }
    >
      <p className="p-5 text-[13px] text-muted-foreground">
        {isStart
          ? t('waterfall.gate_start_body', { name: ctx.phase.name })
          : t('waterfall.gate_complete_body', { name: ctx.phase.name })}
      </p>
    </Modal>
  );
}
