import { useEffect } from 'react';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import type { RfidActivity } from '@/interfaces/rfid-activity';
import { getRfidActivityAction, RFID_ACTIVITY_KEYS } from '../actions/get-rfid-activity-action';
import { rackSocket } from '../api/rack-socket';

const rfidActivityQuery = (nodeId: string) => ({
  queryKey: ['rfid-activity', nodeId],
  queryFn: () => getRfidActivityAction(nodeId),
  staleTime: 1000 * 60 * 5,
});

const useLiveRfidActivity = (nodeIds: string[]) => {
  const queryClient = useQueryClient();
  const nodeIdsKey = nodeIds.join(',');

  useEffect(() => {
    const unsubscribes = nodeIdsKey.split(',').filter(Boolean).map((nodeId) =>
      rackSocket.subscribeToNodeKeys(
        nodeId,
        RFID_ACTIVITY_KEYS.map((key) => ({ type: 'TIME_SERIES', key })),
        () => queryClient.invalidateQueries({ queryKey: ['rfid-activity', nodeId] }),
      ),
    );
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, [queryClient, nodeIdsKey]);
};

export const useRfidActivity = (nodeId: string) => {
  useLiveRfidActivity([nodeId]);
  return useQuery(rfidActivityQuery(nodeId));
}

export const useRecentRfidActivity = (nodeIds: string[], limit: number) => {
  useLiveRfidActivity(nodeIds);

  return useQueries({
    queries: nodeIds.map(rfidActivityQuery),
    combine: (results) => ({
      isLoading: results.some(({ isLoading }) => isLoading),
      activity: results
        .flatMap(({ data = [] }, index): (RfidActivity & { nodeId: string })[] => data.map((row) => ({ ...row, nodeId: nodeIds[index] })))
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, limit),
    }),
  });
}
