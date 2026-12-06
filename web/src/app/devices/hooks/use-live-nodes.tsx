import type { QueryKey } from '@tanstack/react-query';
import { useLiveNodeValues, type LiveNodeValuesHandlers } from '@/app/racks/hooks/use-live-node-values';
import type { NodeSummary } from '@/interfaces/node-summary';
import { applyLiveNodeValuesAction } from '../actions/apply-live-node-values-action';

const handlers: LiveNodeValuesHandlers<NodeSummary> = {
  nodeIdOf: (summary) => summary.node.id,
  applyLiveValues: (summary, latest) => applyLiveNodeValuesAction(summary, latest),
  hasChanged: (previous, next) => next.node.isActive !== previous.node.isActive,
};

export const useLiveNodes = (queryKey: QueryKey, nodeIds: string[]) => useLiveNodeValues(queryKey, nodeIds, handlers);
