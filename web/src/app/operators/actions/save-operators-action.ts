import { deviceApi } from '@/app/devices/api/device-api';
import type { Operator } from '@/interfaces/operator';
import { toOperatorUids } from '@/lib/operators';
import { runInBatches } from '@/lib/run-in-batches';

// Every node keeps the whole list: the names stay in ThingsBoard (server scope) and only the UIDs
// go to the node (shared scope), so the MQTT message stays small. An empty list is saved as an empty
// value instead of deleting it, because the node ignores deletions and would keep its cached badges.
export const saveOperatorsAction = (operators: Operator[], nodeIds: string[]) =>
  runInBatches(nodeIds, async (nodeId) => {
    await deviceApi.saveServerAttributes(nodeId, { operators });
    await deviceApi.saveSharedAttributes(nodeId, { operator_uids: toOperatorUids(operators) });
  });
