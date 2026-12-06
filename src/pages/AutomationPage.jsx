import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Workflow, Plus, Zap, ToggleLeft, AlertCircle, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import automationService from '@/services/automationService';
import { useAuth } from '@/hooks/useAuth';
import { useProjectPermissions } from '@/hooks/useProjectPermissions';
import { getApiError } from '@/lib/apiError';
import projectService from '@/services/projectService';
import sprintService from '@/services/sprintService';

import { Card, MotionCard } from '@/components/ui/Card';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { Button } from '@/components/ui/Button';

import { RuleCard, TemplateCard } from '@/components/automation/RuleCards';
import { RuleModal } from '@/components/automation/RuleModal';
import { TEMPLATES } from '@/components/automation/rules';
// ── Config ────────────────────────────────────────────────────────────────────

export default function AutomationPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { id: projectId } = useParams();
  const [modalState, setModalState] = useState(null); // null | { mode: 'create'|'edit', rule?: {} }
  const [deletingId, setDeletingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // This project (the project list is paged: it is no longer an array)
  const { data: project } = useQuery({
    queryKey: ['projects', projectId],
    queryFn: () => projectService.getProject(projectId),
    enabled: !!projectId,
    staleTime: 5 * 60 * 1000,
  });

  // Sprints for the sprint action value selector
  const { data: sprints = [] } = useQuery({
    queryKey: ['sprints', projectId],
    queryFn: () => sprintService.getSprints(projectId),
    enabled: !!projectId,
    staleTime: 2 * 60 * 1000,
    select: (data) => data || [],
  });

  // Members for the user action value selector
  const { data: members = [] } = useQuery({
    queryKey: ['project-members', projectId],
    queryFn: () => projectService.listAllMembers(projectId),
    enabled: !!projectId,
    staleTime: 5 * 60 * 1000,
    select: (data) => data || [],
  });

  // Rules
  const { data: rules = [], isLoading } = useQuery({
    queryKey: ['automation-rules', projectId],
    queryFn: () => automationService.getRules(projectId),
    enabled: !!projectId,
    staleTime: 30 * 1000,
    select: (data) => data || [],
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['automation-rules', projectId] });

  // Only the project owner or a PM (project.settings) may change rules
  const { user: currentUser } = useAuth();
  const { can } = useProjectPermissions(projectId);
  const canManage = project?.owner_id === currentUser?.id || can('project.settings');

  // Create
  const createMutation = useMutation({
    mutationFn: (data) => automationService.createRule(projectId, data),
    onSuccess: () => {
      invalidate();
      setModalState(null);
      toast.success(t('automationPage.created', 'Automation rule created'));
    },
    onError: (err) =>
      toast.error(getApiError(err, t('automationPage.create_failed', 'Could not create the rule'))),
  });

  // Update
  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => automationService.updateRule(id, data),
    onSuccess: () => {
      invalidate();
      setModalState(null);
      toast.success(t('automationPage.updated', 'Rule updated'));
    },
    onError: (err) =>
      toast.error(getApiError(err, t('automationPage.update_failed', 'Update failed'))),
  });

  // Toggle
  const toggleMutation = useMutation({
    mutationFn: (ruleId) => automationService.toggleRule(ruleId),
    onMutate: async (ruleId) => {
      await qc.cancelQueries({ queryKey: ['automation-rules', projectId] });
      const previousRules = qc.getQueryData(['automation-rules', projectId]);
      qc.setQueryData(['automation-rules', projectId], (old) =>
        old?.map((r) => (r.id === ruleId ? { ...r, is_active: !r.is_active } : r))
      );
      return { previousRules };
    },
    onError: (err, ruleId, context) => {
      if (context?.previousRules) {
        qc.setQueryData(['automation-rules', projectId], context.previousRules);
      }
      toast.error(
        getApiError(err, t('automationPage.toggle_failed', 'Could not change the status'))
      );
    },
    onSettled: () => invalidate(),
  });

  // Delete
  const deleteMutation = useMutation({
    mutationFn: (ruleId) => automationService.deleteRule(ruleId),
    onMutate: (ruleId) => setDeletingId(ruleId),
    onSuccess: () => {
      invalidate();
      setDeletingId(null);
      toast.success(t('automationPage.deleted', 'Rule deleted'));
    },
    onError: (err) => {
      toast.error(getApiError(err, t('automationPage.delete_failed', 'Delete failed')));
      setDeletingId(null);
    },
  });

  const handleSave = (formData) => {
    if (modalState?.mode === 'edit') {
      updateMutation.mutate({ id: modalState.rule.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const openCreate = (prefill = null) => {
    setModalState({
      mode: 'create',
      rule: prefill ? { ...prefill, name: t(prefill.nameKey, prefill.name), id: null } : null,
    });
  };

  const activeCount = rules.filter((r) => r.is_active).length;

  return (
    <div className="max-w-4xl mx-auto pb-12">
      {/* Header */}
      <div className="px-5 pt-6 pb-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[color:var(--color-ai)]/10 border border-[color:var(--color-ai)]/20 text-[color:var(--color-ai)]">
              <Workflow className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground tracking-tight">
                {t('automationPage.title')}
              </h1>
              <p className="text-[12px] text-muted-foreground mt-0.5">
                {t('automationPage.subtitle')}
              </p>
            </div>
          </div>

          <Button
            onClick={() => openCreate()}
            disabled={!projectId || !canManage}
            className="flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('automationPage.create')}</span>
          </Button>
        </div>
      </div>

      {/* Body */}
      <div className="px-5">
        {!projectId ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
            <Workflow className="w-10 h-10 text-muted-foreground/30" />
            <p className="text-[14px] text-muted-foreground">
              {t('automationPage.pick_project', 'Choose a project to see its automation rules')}
            </p>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-6">
            {/* Stats row */}
            <div className="grid grid-cols-3 gap-3">
              {[
                {
                  label: t('automationPage.total_rules'),
                  value: rules.length,
                  icon: Workflow,
                  color: 'text-[color:var(--color-ai)]',
                  bg: 'bg-[color:var(--color-ai)]/10',
                },
                {
                  label: t('automationPage.status.active'),
                  value: activeCount,
                  icon: Zap,
                  color: 'text-emerald-500',
                  bg: 'bg-emerald-500/10',
                },
                {
                  label: t('automationPage.status.inactive'),
                  value: rules.length - activeCount,
                  icon: ToggleLeft,
                  color: 'text-muted-foreground',
                  bg: 'bg-muted/50',
                },
              ].map((stat) => (
                <MotionCard
                  key={stat.label}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-3 p-3.5"
                >
                  <div className={`p-2 rounded-lg ${stat.bg}`}>
                    <stat.icon className={`w-4 h-4 ${stat.color}`} />
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground">{stat.label}</p>
                    <p className="text-xl font-bold text-foreground">{stat.value}</p>
                  </div>
                </MotionCard>
              ))}
            </div>

            {/* Rules list */}
            {isLoading ? (
              <div className="space-y-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-24 rounded-xl bg-muted/30 animate-pulse" />
                ))}
              </div>
            ) : rules.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/10 py-16 flex flex-col items-center gap-3 text-center">
                <div className="w-12 h-12 rounded-2xl bg-muted/50 flex items-center justify-center border border-border">
                  <Workflow className="w-6 h-6 text-muted-foreground/30" />
                </div>
                <div>
                  <h3 className="text-[14px] font-medium text-foreground mt-4">
                    {t('automationPage.no_rules')}
                  </h3>
                  <p className="text-[12px] text-muted-foreground mt-1 mb-6 text-center max-w-sm">
                    {t('automationPage.no_rules_desc')}
                  </p>
                </div>
                <Button
                  onClick={() => openCreate()}
                  disabled={!canManage}
                  className="flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  {t('automationPage.create')}
                </Button>
              </div>
            ) : (
              <div>
                <div className="flex-1 mt-6">
                  <h2 className="text-[13px] font-semibold text-foreground mb-4">
                    {t('automationPage.my_rules')}
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-3">
                  <AnimatePresence mode="popLayout">
                    {rules.map((rule) => (
                      <RuleCard
                        key={rule.id}
                        rule={rule}
                        members={members}
                        sprints={sprints}
                        onToggle={(r) => toggleMutation.mutate(r.id)}
                        onEdit={(r) => setModalState({ mode: 'edit', rule: r })}
                        onDelete={(r) => setDeleteTarget(r)}
                        isDeleting={deletingId === rule.id}
                        canManage={canManage}
                        t={t}
                      />
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            )}

            {/* Templates */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <h2 className="text-[13px] font-semibold text-foreground flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  {t('automationPage.templates')}
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {TEMPLATES.map((tpl, i) => (
                  <TemplateCard key={i} tpl={tpl} onUse={canManage ? openCreate : () => {}} t={t} />
                ))}
              </div>
            </div>

            {/* How it works */}
            <Card className="bg-muted/20 p-4">
              <div className="flex items-center gap-2 mb-3">
                <AlertCircle className="w-3.5 h-3.5 text-muted-foreground" />
                <h3 className="text-[12px] font-semibold text-foreground">
                  {t('automationPage.how_it_works')}
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px] text-muted-foreground">
                {[
                  {
                    step: '1',
                    title: t('automationPage.step_1_title'),
                    desc: t('automationPage.step_1_desc'),
                  },
                  {
                    step: '2',
                    title: t('automationPage.step_2_title'),
                    desc: t('automationPage.step_2_desc'),
                  },
                  {
                    step: '3',
                    title: t('automationPage.step_3_title'),
                    desc: t('automationPage.step_3_desc'),
                  },
                ].map((item) => (
                  <div key={item.step} className="flex gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[color:var(--color-ai)]/15 text-[color:var(--color-ai)] text-[10px] font-bold">
                      {item.step}
                    </span>
                    <div>
                      <p className="font-semibold text-foreground">{item.title}</p>
                      <p className="mt-0.5 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Modal */}
      <AnimatePresence>
        {modalState && (
          <RuleModal
            rule={modalState.rule}
            sprints={sprints}
            members={members}
            onClose={() => setModalState(null)}
            onSave={handleSave}
            isSaving={createMutation.isPending || updateMutation.isPending}
          />
        )}
      </AnimatePresence>

      <ConfirmDeleteDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          deleteMutation.mutate(deleteTarget.id);
          setDeleteTarget(null);
        }}
        title={t('automationPage.delete_title', 'Delete automation rule')}
        description={t('automationPage.delete_desc', {
          name: deleteTarget?.name,
          defaultValue: 'Rule "{{name}}" will be permanently deleted.',
        })}
        isDeleting={deleteMutation.isPending}
      />
    </div>
  );
}
