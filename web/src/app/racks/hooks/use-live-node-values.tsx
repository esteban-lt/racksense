import { useEffect } from 'react';
import { hashKey, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { onStaleCheck } from '@/lib/stale-check';
import type { EntityData } from '@/services/api/interfaces/get-entities-query-response';
import { mergeLatestValues, RACK_LINK_QUERIES, rackTagChanged } from '../actions/apply-live-values-action';
import { rackSocket } from '../api/rack-socket';

type LatestValues = EntityData['latest'];

// Must be stable (defined at module level): they are effect dependencies
export interface LiveNodeValuesHandlers<T> {
  nodeIdOf: (item: T) => string | undefined;
  applyLiveValues: (item: T, latest: LatestValues) => T;
  hasChanged: (previous: T, next: T) => boolean;
}

// Applies the values the nodes push over the socket to the cached data of a query
export const useLiveNodeValues = <T,>(queryKey: QueryKey, nodeIds: string[], handlers: LiveNodeValuesHandlers<T>) => {
  const queryClient = useQueryClient();
  const queryHash = hashKey(queryKey);
  const nodeIdsKey = nodeIds.join(',');

  useEffect(() => {
    if (!nodeIdsKey) return;

    const { nodeIdOf, applyLiveValues, hasChanged } = handlers;
    const latestByNodeId = new Map<string, LatestValues>();

    const applyLatest = (item: T) => {
      const latest = latestByNodeId.get(nodeIdOf(item) ?? '');
      return latest ? applyLiveValues(item, latest) : item;
    };

    const updateCache = (update: (item: T) => T) =>
      queryClient.setQueryData<T | T[]>(JSON.parse(queryHash), (cached) => {
        if (cached === undefined) return undefined;
        return Array.isArray(cached) ? cached.map(update) : update(cached as T);
      });

    // A node that stops publishing sends nothing, so it is checked again on a timer
    const stopStaleCheck = onStaleCheck(() =>
      updateCache((item) => {
        const next = applyLatest(item);
        return hasChanged(item, next) ? next : item;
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

      updateCache(applyLatest);
    });

    return () => {
      stopStaleCheck();
      unsubscribe();
    };
  }, [queryClient, queryHash, nodeIdsKey, handlers]);
}
