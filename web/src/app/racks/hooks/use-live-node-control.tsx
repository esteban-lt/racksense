import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { NODE_CONTROL_KEYS } from '../actions/get-node-control-action';
import { rackSocket } from '../api/rack-socket';

// Refetches the node control when the node reports a change, e.g. a badge confirming a state change
export const useLiveNodeControl = (nodeId: string) => {
  const queryClient = useQueryClient();

  useEffect(
    () =>
      rackSocket.subscribeToNodeControl(nodeId, NODE_CONTROL_KEYS, () =>
        queryClient.invalidateQueries({ queryKey: ['node-control', nodeId] }),
      ),
    [queryClient, nodeId],
  );
}
