import { useQuery } from '@tanstack/react-query';
import { getTiltSparklineAction } from '../actions/get-tilt-sparkline-action';

export const useTiltSparkline = (nodeId: string) =>
  useQuery({
    queryKey: ['tilt-sparkline', nodeId],
    queryFn: () => getTiltSparklineAction(nodeId),
    refetchInterval: 1000 * 60,
  });
