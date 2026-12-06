import { useQuery } from '@tanstack/react-query';
import { getNodeControlAction, isCalibrationInProgress } from '../actions/get-node-control-action';

export const useNodeControl = (nodeId: string | undefined) => {
  return useQuery({
    queryKey: ['node-control', nodeId],
    queryFn: () => getNodeControlAction(nodeId!),
    enabled: !!nodeId,
    staleTime: 1000 * 30,
    refetchInterval: (query) => (isCalibrationInProgress(query.state.data?.calibrationStatus) ? 1500 : false),
  });
}
