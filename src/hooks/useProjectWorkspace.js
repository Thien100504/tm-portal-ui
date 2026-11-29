import { useQuery } from '@tanstack/react-query';
import projectService from '@/services/projectService';
import workspaceService from '@/services/workspaceService';

// A personal workspace is for one person: features that need a team stay off
// unless the workspace itself says otherwise (older personal workspaces may not
// store every flag). Team workspaces default to on, like the API's require_feature.
const PERSONAL_OFF = new Set([
  'enable_members',
  'enable_sprint',
  'enable_epics',
  'enable_story_points',
  'enable_workload',
  'enable_automation',
  'enable_time_tracking',
]);

export function isFeatureOn(workspace, key) {
  const value = workspace?.settings?.[key];
  if (value !== undefined && value !== null) return value !== false;
  return !(workspace?.type === 'personal' && PERSONAL_OFF.has(key));
}

/**
 * The workspace a project belongs to (not necessarily the active one), and its
 * feature flags. Shares the ['workspaces'] and ['project', id] queries with the pages.
 */
export function useProjectWorkspace(projectId) {
  const { data: workspaces = [], isLoading: workspacesLoading } = useQuery({
    queryKey: ['workspaces'],
    queryFn: workspaceService.getWorkspaces,
  });
  const { data: project, isLoading: projectLoading } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectService.getProject(projectId),
    enabled: !!projectId,
    staleTime: 30_000,
  });
  const workspace = workspaces.find((w) => w.id === project?.workspace_id);
  return {
    workspace,
    isLoading: workspacesLoading || (!!projectId && projectLoading),
    isOn: (key) => isFeatureOn(workspace, key),
  };
}
