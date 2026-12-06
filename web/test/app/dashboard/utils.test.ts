import { describe, expect, it } from 'vitest';
import { buildAlarmsByDay, buildAttentionItems, latestFirmware, signalLabel } from '@/app/dashboard/utils';
import type { Alarm } from '@/interfaces/alarm';
import type { RackSummary } from '@/interfaces/rack-summary';

const summary = (overrides: Partial<RackSummary> = {}): RackSummary => ({
  rack: { id: 'r1', name: 'A-01', location: 'Pasillo A', rfidUid: 'AABBCCDD', nodeId: 'n1', nodeName: 'Nodo 1' },
  status: 'ok',
  ...overrides,
});

describe('buildAttentionItems', () => {
  it('returns nothing when everything is fine', () => {
    expect(buildAttentionItems({ summaries: [summary()], unacknowledged: 0 })).toEqual([]);
  });

  it('lists racks in alarm, offline and out of service', () => {
    const items = buildAttentionItems({
      summaries: [
        summary({ status: 'alarm' }),
        summary({ rack: { id: 'r2', name: 'A-02', location: '', nodeId: 'n2', nodeName: 'Nodo 2' }, status: 'offline', service: { state: 'damaged' } }),
      ],
    });

    expect(items.map(({ id, badge }) => [id, badge.label])).toEqual([
      ['r1-status', 'Alarma'],
      ['r2-offline', 'Sin conexión'],
      ['r2-service', 'Dañado'],
    ]);
  });

  it('skips offline racks without a node', () => {
    const rack = { id: 'r1', name: 'A-01', location: '' };
    expect(buildAttentionItems({ summaries: [summary({ rack, status: 'offline' })] })).toEqual([]);
  });

  it('adds unacknowledged alarms, unsynced nodes and rack tag conflicts', () => {
    const items = buildAttentionItems({
      summaries: [summary()],
      unacknowledged: 2,
      operators: {
        operators: [{ uid: 'AABBCCDD', name: 'Ana', addedAt: 0 }],
        nodes: [{ id: 'n1', name: 'Nodo 1', isSynced: false }],
      },
    });

    expect(items.map(({ title, href }) => [title, href])).toEqual([
      ['2 alarmas sin reconocer', '/alarms'],
      ['Nodos sin la lista de operadores', '/operators'],
      ['La credencial Ana es el tag del rack A-01', '/operators'],
    ]);
  });
});

describe('buildAlarmsByDay', () => {
  const now = new Date(2026, 11, 6, 12).getTime();
  const alarm = (type: string, createdTs: number): Alarm =>
    ({ id: `${type}-${createdTs}`, nodeId: 'n1', type, severity: 'major', status: 'active-unack', createdTs });

  it('counts alarms per day and type, oldest day first', () => {
    const { rows, types } = buildAlarmsByDay(
      [
        alarm('Inclinación', new Date(2026, 11, 6, 9).getTime()),
        alarm('Inclinación', new Date(2026, 11, 6, 10).getTime()),
        alarm('Impacto', new Date(2026, 11, 4, 23).getTime()),
        alarm('Impacto', new Date(2026, 10, 20).getTime()),
      ],
      3,
      now,
    );

    expect(types).toEqual(['Impacto', 'Inclinación']);
    expect(rows).toEqual([
      { day: new Date(2026, 11, 4).getTime(), type0: 1, type1: 0 },
      { day: new Date(2026, 11, 5).getTime(), type0: 0, type1: 0 },
      { day: new Date(2026, 11, 6).getTime(), type0: 0, type1: 2 },
    ]);
  });
});

describe('node health helpers', () => {
  it('labels the signal strength', () => {
    expect([-55, -70, -85].map(signalLabel)).toEqual(['Buena', 'Regular', 'Débil']);
  });

  it('finds the newest firmware with numeric ordering', () => {
    expect(latestFirmware(['1.3.1', undefined, '1.10.0', '1.9.2'])).toBe('1.10.0');
    expect(latestFirmware([undefined])).toBeUndefined();
  });
});
