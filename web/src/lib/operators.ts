import type { Operator } from '@/interfaces/operator';
import type { RackSummary } from '@/interfaces/rack-summary';
import { normalizeRfidUid } from './rfid-uid';

// Enough for the project; operator_uids also has to fit in the node's MQTT buffer (1024 bytes)
export const MAX_OPERATORS = 10;
export const MAX_OPERATOR_NAME_LENGTH = 40;

// What one node has: the list with names (server attribute) and the badges it validates (shared attribute)
export interface NodeOperators {
  nodeId: string;
  nodeName: string;
  operators?: { value: Operator[]; updatedAt: number };
  operatorUids?: { value: string[]; updatedAt: number };
}

const parseJson = (value: string) => {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return undefined;
  }
};

export const parseOperators = (value: unknown): Operator[] => {
  const raw = typeof value === 'string' ? parseJson(value) : value;
  if (!Array.isArray(raw)) return [];

  return raw.flatMap((item) => {
    const { uid, name, addedAt } = (item ?? {}) as Record<string, unknown>;
    if (typeof uid !== 'string' || !normalizeRfidUid(uid)) return [];
    return [{ uid: normalizeRfidUid(uid), name: typeof name === 'string' ? name : '', addedAt: Number(addedAt) || 0 }];
  });
};

export const parseOperatorUids = (value: unknown): string[] =>
  typeof value === 'string' ? value.split(',').map(normalizeRfidUid).filter(Boolean) : [];

export const toOperatorUids = (operators: Operator[]) => operators.map(({ uid }) => uid).join(',');

const newest = <T extends { updatedAt: number }>(values: (T | undefined)[]) =>
  values.filter((value) => value !== undefined).sort((a, b) => b.updatedAt - a.updatedAt)[0];

// Every node gets the same list; the one saved last wins. Badges added by hand in ThingsBoard
// before this module existed show up without a name.
export const resolveOperators = (nodes: NodeOperators[]): Operator[] => {
  const operators = newest(nodes.map((node) => node.operators));
  if (operators) return operators.value;

  const uids = newest(nodes.map((node) => node.operatorUids));
  return uids?.value.map((uid) => ({ uid, name: '', addedAt: uids.updatedAt })) ?? [];
};

// A node is synced when it validates exactly the badges of the list
export const isNodeSynced = (node: NodeOperators, operators: Operator[]) =>
  (node.operatorUids?.value ?? []).join(',') === toOperatorUids(operators);

export const upsertOperator = (operators: Operator[], { uid, name }: Pick<Operator, 'uid' | 'name'>, now = Date.now()): Operator[] =>
  operators.some((operator) => operator.uid === uid)
    ? operators.map((operator) => (operator.uid === uid ? { ...operator, name } : operator))
    : [...operators, { uid, name, addedAt: now }];

export const removeOperator = (operators: Operator[], uid: string) => operators.filter((operator) => operator.uid !== uid);

export const operatorLabel = (operator: Operator | undefined, uid: string) => operator?.name || uid;

export const findRackTagConflicts = (operators: Operator[], racks: RackSummary[]) =>
  operators.flatMap((operator) => {
    const rack = racks.find(({ rack }) => rack.rfidUid === operator.uid)?.rack;
    return rack ? [{ operator, rack }] : [];
  });
