import type { RfidAction, RfidActivity } from '@/interfaces/rfid-activity';
import { parseServiceState } from './service-state';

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
  try {
    const raw = typeof value === 'string' ? JSON.parse(value) : value;
    return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
};

const parseAccess = ({ ts, value }: RawPoint): RfidActivity[] => {
  const access = parseObject(value);
  if (typeof access?.uid !== 'string') return [];
  return [{ ts, uid: access.uid, granted: access.granted === true, action: access.action === 'service_change' ? 'service_change' : 'none' }];
};

const parseServiceEvent = ({ ts, value }: RawPoint) => {
  const event = parseObject(value);
  if (!event) return [];
  return [{
    ts,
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

  eventPoints.flatMap(parseServiceEvent).forEach(({ ts, uid, ...details }) => {
    const index = rows.findIndex(
      (row, i) => !matched.has(i) && row.action === 'service_change' && row.uid === uid && Math.abs(row.ts - ts) <= MATCH_WINDOW_MS,
    );

    if (index >= 0) {
      matched.add(index);
      rows[index] = { ...rows[index], ...details };
    } else {
      rows.push({ ts, uid, granted: true, action: 'service_change', ...details });
    }
  });

  return rows.sort((a, b) => b.ts - a.ts);
};
