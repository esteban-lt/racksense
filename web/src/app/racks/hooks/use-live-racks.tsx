import type { QueryKey } from '@tanstack/react-query';
import type { RackSummary } from '@/interfaces/rack-summary';
import { applyLiveValuesAction } from '../actions/apply-live-values-action';
import { useLiveNodeValues, type LiveNodeValuesHandlers } from './use-live-node-values';

const handlers: LiveNodeValuesHandlers<RackSummary> = {
  nodeIdOf: (summary) => summary.rack.nodeId,
  applyLiveValues: (summary, latest) => applyLiveValuesAction(summary, latest),
  hasChanged: (previous, next) => next.status !== previous.status,
};

export const useLiveRacks = (queryKey: QueryKey, nodeIds: string[]) => useLiveNodeValues(queryKey, nodeIds, handlers);
