import { useQuery } from '@tanstack/react-query';
import { getImpactCountAction } from '../actions/get-impact-count-action';

export const useImpactCount = (nodeIds: string[]) =>
  useQuery({
    queryKey: ['impact-count', nodeIds],
    queryFn: () => getImpactCountAction(nodeIds),
    enabled: nodeIds.length > 0,
    refetchInterval: 1000 * 60,
  });
