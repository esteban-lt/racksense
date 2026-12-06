import type { RfidAction, RfidActivity } from '@/interfaces/rfid-activity';
import { parseServiceState } from './service-state';
import { parseJson } from './utils';

interface RawPoint {
  ts: number;
  value: unknown;
}

// The node sends the badge read and the applied change as two events a few ms apart
const MATCH_WINDOW_MS = 10_000;

export const rfidActionLabels: Record<RfidAction, string> = {
  service_change: 'Cambio de estado',
  none: 'Ninguna',
};

const parseObject = (value: unknown): Record<string, unknown> | undefined => {
  const parsed = typeof value === 'string' ? parseJson(value) : value;
  return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : undefined;
};

const parseAccess = ({ ts, value }: RawPoint): RfidActivity[] => {
  const access = parseObject(value);
  if (typeof access?.uid !== 'string') return [];
  return [{ timestamp: ts, uid: access.uid, granted: access.granted === true, action: access.action === 'service_change' ? 'service_change' : 'none' }];
};

const parseServiceEvent = ({ ts, value }: RawPoint) => {
  const event = parseObject(value);
  if (!event) return [];
  return [{
    timestamp: ts,
    uid: String(event.badge_uid ?? ''),
    change: { from: parseServiceState(event.from), to: parseServiceState(event.to) },
    channel: String(event.channel ?? ''),
    reason: String(event.reason ?? ''),
  }];
};

// Newest first. A change applied without network has no badge read (that one is lost), so it shows on its own.
export const buildRfidActivity = (accessPoints: RawPoint[], eventPoints: RawPoint[]): RfidActivity[] => {
  const rows = accessPoints.flatMap(parseAccess);
  const matched = new Set<number>();

  eventPoints.flatMap(parseServiceEvent).forEach(({ timestamp, uid, ...details }) => {
    const index = rows.findIndex(
      (row, rowIndex) => !matched.has(rowIndex) && row.action === 'service_change' && row.uid === uid && Math.abs(row.timestamp - timestamp) <= MATCH_WINDOW_MS,
    );

    if (index >= 0) {
      matched.add(index);
      rows[index] = { ...rows[index], ...details };
    } else {
      rows.push({ timestamp, uid, granted: true, action: 'service_change', ...details });
    }
  });

  return rows.sort((a, b) => b.timestamp - a.timestamp);
};
