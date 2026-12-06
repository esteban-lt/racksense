import { deviceApi } from '@/app/devices/api/device-api';
import type { Operator } from '@/interfaces/operator';
import { isNodeSynced, parseOperatorUids, parseOperators, resolveOperators, type NodeOperators } from '@/lib/operators';

export interface OperatorNode {
  id: string;
  name: string;
  isSynced: boolean;
}

export interface OperatorsData {
  operators: Operator[];
  nodes: OperatorNode[];
}

const getNodeOperators = async (nodeId: string, nodeName: string): Promise<NodeOperators> => {
  const attributes = await deviceApi.getAttributes(nodeId, ['operators', 'operator_uids']);
  const operators = attributes.find(({ key }) => key === 'operators');
  const operatorUids = attributes.find(({ key }) => key === 'operator_uids');

  return {
    nodeId,
    nodeName,
    operators: operators && { value: parseOperators(operators.value), updatedAt: operators.lastUpdateTs },
    operatorUids: operatorUids && { value: parseOperatorUids(operatorUids.value), updatedAt: operatorUids.lastUpdateTs },
  };
};

export const getOperatorsAction = async (): Promise<OperatorsData> => {
  const devices = await deviceApi.getDevices(100);
  const nodes = await Promise.all(devices.data.map((device) => getNodeOperators(device.id.id, device.name)));
  const operators = resolveOperators(nodes);

  return {
    operators,
    nodes: nodes.map((node) => ({ id: node.nodeId, name: node.nodeName, isSynced: isNodeSynced(node, operators) })),
  };
}
