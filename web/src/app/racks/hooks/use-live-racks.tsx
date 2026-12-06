import { useEffect } from 'react';
import { hashKey, useQueryClient, type QueryKey } from '@tanstack/react-query';
import type { RackSummary } from '@/interfaces/rack-summary';
import type { EntityData } from '@/services/api/interfaces/get-entities-query-response';
import { applyLiveValuesAction, mergeLatestValues, RACK_LINK_QUERIES, rackTagChanged } from '../actions/apply-live-values-action';
import { rackSocket } from '../api/rack-socket';
import { onStaleCheck } from '@/lib/stale-check';

export const useLiveRacks = (queryKey: QueryKey, nodeIds: string[]) => {
  const queryClient = useQueryClient();
  const queryHash = hashKey(queryKey);
  const nodeIdsKey = nodeIds.join(',');

  useEffect(() => {
    if (!nodeIdsKey) return;

    const latestByNodeId = new Map<string, EntityData['latest']>();

    const applyLiveValues = (summary: RackSummary) => {
      const latest = latestByNodeId.get(summary.rack.nodeId ?? '');
      return latest ? applyLiveValuesAction(summary, latest) : summary;
    };

    const updateCache = (update: (summary: RackSummary) => RackSummary) =>
      queryClient.setQueryData<RackSummary | RackSummary[]>(JSON.parse(queryHash), (cached) =>
        Array.isArray(cached) ? cached.map(update) : cached && update(cached),
      );

    // A node that stops publishing sends nothing, so its status is checked again on a timer
    const stopStaleCheck = onStaleCheck(() =>
      updateCache((summary) => {
        const next = applyLiveValues(summary);
        return next.status === summary.status ? summary : next;
      }),
    );

    const unsubscribe = rackSocket.subscribeToNodes(nodeIdsKey.split(','), (nodes) => {
      let rackLinksChanged = false;

      nodes.forEach(({ entityId, latest }) => {
        const previous = latestByNodeId.get(entityId.id);
        const merged = mergeLatestValues(previous, latest);
        if (rackTagChanged(previous, merged)) rackLinksChanged = true;
        latestByNodeId.set(entityId.id, merged);
      });

      if (rackLinksChanged) {
        RACK_LINK_QUERIES.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
        return;
      }

      updateCache(applyLiveValues);
    });

    return () => {
      stopStaleCheck();
      unsubscribe();
    };
  }, [queryClient, queryHash, nodeIdsKey]);
}
