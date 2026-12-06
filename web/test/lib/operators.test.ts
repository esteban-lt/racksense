import { describe, expect, it } from 'vitest';
import type { Operator } from '@/interfaces/operator';
import {
  isNodeSynced,
  parseOperatorUids,
  parseOperators,
  removeOperator,
  resolveOperators,
  toOperatorUids,
  upsertOperator,
  type NodeOperators,
} from '@/lib/operators';

const ana: Operator = { uid: '04CAFC42C01C90', name: 'Ana', addedAt: 100 };
const luis: Operator = { uid: '04260A42C01C95', name: 'Luis', addedAt: 200 };

const node = (extra: Partial<NodeOperators> = {}): NodeOperators => ({ nodeId: 'n1', nodeName: 'Nodo 1', ...extra });

describe('parseOperators', () => {
  it('reads the list from an object or a JSON string and normalizes the UIDs', () => {
    expect(parseOperators([{ uid: '04:ca:fc:42:c0:1c:90', name: 'Ana', addedAt: 100 }])).toEqual([ana]);
    expect(parseOperators(JSON.stringify([luis]))).toEqual([luis]);
  });

  it('skips entries without a UID and ignores values that are not a list', () => {
    expect(parseOperators([{ name: 'Sin UID' }, luis])).toEqual([luis]);
    expect(parseOperators('not json')).toEqual([]);
    expect(parseOperators({ uid: 'AABBCCDD' })).toEqual([]);
  });
});

describe('parseOperatorUids', () => {
  it('splits the comma-separated list and drops empty values', () => {
    expect(parseOperatorUids('04cafc42c01c90, 04260A42C01C95,')).toEqual([ana.uid, luis.uid]);
    expect(parseOperatorUids('')).toEqual([]);
    expect(parseOperatorUids(undefined)).toEqual([]);
  });
});

describe('resolveOperators', () => {
  it('takes the list saved last', () => {
    const nodes = [
      node({ operators: { value: [ana], updatedAt: 1 } }),
      node({ nodeId: 'n2', operators: { value: [ana, luis], updatedAt: 2 } }),
    ];
    expect(resolveOperators(nodes)).toEqual([ana, luis]);
  });

  it('falls back to badges added by hand, without names', () => {
    const nodes = [node({ operatorUids: { value: [ana.uid], updatedAt: 50 } })];
    expect(resolveOperators(nodes)).toEqual([{ uid: ana.uid, name: '', addedAt: 50 }]);
  });

  it('is empty when no node has badges', () => {
    expect(resolveOperators([node()])).toEqual([]);
  });
});

describe('isNodeSynced', () => {
  it('compares the badges the node validates with the list', () => {
    expect(isNodeSynced(node({ operatorUids: { value: [ana.uid, luis.uid], updatedAt: 1 } }), [ana, luis])).toBe(true);
    expect(isNodeSynced(node({ operatorUids: { value: [ana.uid], updatedAt: 1 } }), [ana, luis])).toBe(false);
  });

  it('treats a node without badges as synced only with an empty list', () => {
    expect(isNodeSynced(node(), [])).toBe(true);
    expect(isNodeSynced(node(), [ana])).toBe(false);
  });
});

describe('list changes', () => {
  it('adds a new operator at the end with the current time', () => {
    expect(upsertOperator([ana], { uid: luis.uid, name: 'Luis' }, 200)).toEqual([ana, luis]);
  });

  it('renames an existing operator and keeps its date', () => {
    expect(upsertOperator([ana], { uid: ana.uid, name: 'Ana María' }, 999)).toEqual([{ ...ana, name: 'Ana María' }]);
  });

  it('removes an operator and builds the UID list for the node', () => {
    const operators = removeOperator([ana, luis], ana.uid);
    expect(operators).toEqual([luis]);
    expect(toOperatorUids(operators)).toBe(luis.uid);
    expect(toOperatorUids([])).toBe('');
  });
});
