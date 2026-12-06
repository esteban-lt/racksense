import { describe, expect, it } from 'vitest';
import { buildRfidActivity } from '@/lib/rfid-activity';

const access = (ts: number, uid: string, granted: boolean, action = 'none') => ({
  ts,
  value: JSON.stringify({ uid, granted, action }),
});

const serviceEvent = (ts: number, badgeUid: string, extra: object = {}) => ({
  ts,
  value: JSON.stringify({ from: 'operational', to: 'maintenance', badge_uid: badgeUid, channel: 'ble', reason: 'Golpe', ...extra }),
});

describe('buildRfidActivity', () => {
  it('joins a badge read with the state change it confirmed', () => {
    const rows = buildRfidActivity([access(1000, 'AA', true, 'service_change')], [serviceEvent(1004, 'AA')]);

    expect(rows).toEqual([
      {
        timestamp: 1000,
        uid: 'AA',
        granted: true,
        action: 'service_change',
        change: { from: 'operational', to: 'maintenance' },
        channel: 'ble',
        reason: 'Golpe',
      },
    ]);
  });

  it('keeps a change applied without network on its own row', () => {
    const rows = buildRfidActivity([], [serviceEvent(5000, 'BB')]);

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ timestamp: 5000, uid: 'BB', granted: true, action: 'service_change' });
  });

  it('does not join events from another badge or far apart in time', () => {
    const rows = buildRfidActivity(
      [access(1000, 'AA', true, 'service_change')],
      [serviceEvent(1000, 'BB'), serviceEvent(60_000, 'AA')],
    );

    expect(rows).toHaveLength(3);
    expect(rows.find((row) => row.timestamp === 1000 && row.uid === 'AA')?.change).toBeUndefined();
  });

  it('lists denied and plain reads newest first and skips unreadable values', () => {
    const rows = buildRfidActivity(
      [access(1000, 'AA', true), access(3000, 'CC', false), { ts: 2000, value: 'not json' }],
      [],
    );

    expect(rows.map(({ timestamp, granted }) => [timestamp, granted])).toEqual([[3000, false], [1000, true]]);
  });

  it('accepts values that already arrive as objects', () => {
    const rows = buildRfidActivity([{ ts: 1, value: { uid: 'AA', granted: false, action: 'none' } }], []);
    expect(rows[0]).toMatchObject({ uid: 'AA', granted: false, action: 'none' });
  });
});
