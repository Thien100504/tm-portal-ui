import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { getApiError } from '@/lib/apiError';
import chatService from '@/services/chatService';

const MAX_SHOWN = 10;

// Per kind: the question, the button, whether it destroys, the success toast
// and the data to refresh. The server makes the card; the model cannot.
const KINDS = {
  delete_tasks: {
    title: (t, a) => t('assistant.confirm.delete_tasks', { count: a.titles?.length || 0 }),
    button: 'delete',
    hint: 'hint',
    done: 'done',
    destructive: true,
    listTitles: true,
    toast: (t, res) => t('chatbot.toast.tasks_deleted', { count: res.count }),
    refresh: ['tasks', 'projects', 'epics'],
  },
  delete_rule: {
    title: (t, a) => t('assistant.confirm.delete_rule', { name: a.titles?.[0] || '' }),
    button: 'delete',
    hint: 'hint',
    done: 'done',
    destructive: true,
    toast: (t, res) => t('chatbot.toast.rule_deleted', { name: res.name }),
    refresh: ['automation-rules'],
  },
  complete_sprint: {
    title: (t, a) => t('assistant.confirm.complete_sprint', { name: a.titles?.[0] || '' }),
    button: 'complete',
    hint: 'hint_complete',
    done: 'done_complete',
    toast: (t, res) => t('chatbot.toast.sprint_completed', { name: res.name }),
    refresh: ['sprints', 'tasks', 'projects'],
  },
  complete_phase: {
    title: (t, a) => t('assistant.confirm.complete_phase', { name: a.titles?.[0] || '' }),
    button: 'complete',
    hint: 'hint_complete',
    done: 'done_complete',
    toast: (t, res) => t('chatbot.toast.phase_completed', { name: res.name }),
    refresh: ['phases', 'tasks', 'projects'],
  },
};

/**
 * An action the assistant asked for: a delete, or completing a sprint or a
 * phase. Nothing happens until the user presses the button here: the server
 * then checks the one-time token and the user's rights.
 */
export default function ConfirmCard({ action, sessionId }) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [state, setState] = useState('pending'); // pending | busy | done | cancelled | expired
  const [error, setError] = useState('');
  const lang = i18n.language?.startsWith('vi') ? 'vi' : 'en';
  const kind = KINDS[action.kind] || KINDS.delete_tasks;

  const decide = async (confirm) => {
    setState('busy');
    setError('');
    try {
      const res = await chatService.resolveAction(sessionId, action.token, { confirm, lang });
      if (res.status !== 'done') {
        setState('cancelled');
        return;
      }
      toast.success(kind.toast(t, res));
      kind.refresh.forEach((key) => qc.invalidateQueries({ queryKey: [key] }));
      setState('done');
    } catch (err) {
      if (err?.response?.status === 404) {
        setState('expired');
      } else {
        setError(getApiError(err, t('common.error')));
        setState('pending');
      }
    }
  };

  const title = kind.title(t, action);

  return (
    <div
      role="group"
      aria-label={title}
      className={`mt-2 rounded-lg border p-2.5 text-[12px] ${
        kind.destructive
          ? 'border-destructive/30 bg-destructive/5'
          : 'border-[color:var(--color-ai)]/30 bg-[color:var(--color-ai)]/5'
      }`}
    >
      <div className="flex items-start gap-2">
        <AlertTriangle
          className={`w-4 h-4 shrink-0 mt-0.5 ${
            kind.destructive ? 'text-destructive' : 'text-[color:var(--color-ai)]'
          }`}
        />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-foreground">{title}</p>
          {kind.listTitles && (
            <ul className="mt-1 list-disc pl-4 text-muted-foreground">
              {action.titles.slice(0, MAX_SHOWN).map((name, n) => (
                <li key={n} className="truncate">
                  {name}
                </li>
              ))}
            </ul>
          )}
          {state === 'pending' || state === 'busy' ? (
            <>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {t(`assistant.confirm.${kind.hint}`)}
              </p>
              {error && <p className="mt-1 text-[11px] text-destructive">{error}</p>}
              <div className="mt-2 flex gap-2">
                <Button
                  size="sm"
                  variant={kind.destructive ? 'destructive' : 'default'}
                  onClick={() => decide(true)}
                  disabled={state === 'busy'}
                >
                  {state === 'busy' && <Loader2 className="w-3 h-3 animate-spin" />}
                  {t(`assistant.confirm.${kind.button}`)}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => decide(false)}
                  disabled={state === 'busy'}
                >
                  {t('assistant.confirm.cancel')}
                </Button>
              </div>
            </>
          ) : (
            <p
              className={`mt-1.5 flex items-center gap-1 text-[11px] ${
                state === 'done' ? 'text-emerald-600' : 'text-muted-foreground'
              }`}
            >
              {state === 'done' ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
              {t(`assistant.confirm.${state === 'done' ? kind.done : state}`)}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
