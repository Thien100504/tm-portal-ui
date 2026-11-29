import { useQuery } from '@tanstack/react-query';
import projectService from '@/services/projectService';
import phaseService from '@/services/phaseService';

/**
 * A project's methodology and, for a Waterfall project, its phases in order.
 * Shares the ['project', id] query with the pages and ['phases', id] with the
 * Waterfall page.
 */
export function useProjectPhases(projectId) {
  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectService.getProject(projectId),
    enabled: !!projectId,
    staleTime: 30_000,
  });
  const isWaterfall = project?.methodology === 'waterfall';
  const { data: phases = [], isLoading } = useQuery({
    queryKey: ['phases', projectId],
    queryFn: () => phaseService.getPhases(projectId),
    enabled: !!projectId && isWaterfall,
  });
  return {
    project,
    isWaterfall,
    phases,
    isLoading,
    phaseOptions: phases.map((p) => ({ value: p.id, label: `${p.position + 1}. ${p.name}` })),
  };
}
