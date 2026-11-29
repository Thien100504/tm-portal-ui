import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PowerOff } from 'lucide-react';
import { isFeatureOn, useProjectWorkspace } from '@/hooks/useProjectWorkspace';

/**
 * Project pages for a feature the project's workspace has turned off (sprints,
 * roadmap, automation, members in a personal workspace) show this notice
 * instead of a page whose every request the API refuses.
 */
export default function FeatureGate({ feature, children }) {
  const { t } = useTranslation();
  const { id: projectId } = useParams();
  const { workspace, isLoading } = useProjectWorkspace(projectId);

  if (isLoading) return null;
  // Unknown project or workspace: let the page show its own not-found / no-access state
  if (!workspace || isFeatureOn(workspace, feature)) return children;

  return (
    <div className="flex flex-col items-center justify-center py-20 text-center text-muted-foreground">
      <PowerOff className="w-12 h-12 opacity-30 mb-3" />
      <p className="text-sm font-medium text-foreground">{t('feature_gate.title')}</p>
      <p className="mt-1 max-w-sm text-[12px]">
        {workspace.type === 'personal'
          ? t('feature_gate.personal_hint')
          : t('feature_gate.team_hint')}
      </p>
      <Link
        to={`/projects/${projectId}/kanban`}
        className="mt-4 text-[12px] font-semibold text-[color:var(--color-primary)] hover:underline"
      >
        {t('feature_gate.back')}
      </Link>
    </div>
  );
}
