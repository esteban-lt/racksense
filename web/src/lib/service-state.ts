import type { RackService } from '@/interfaces/rack-summary';
import type { AssignStatus, ServiceRequest, ServiceRequestStatus, ServiceState } from '@/interfaces/node-control';

// Keep in sync with SERVICE_REQUEST_MS and ASSIGN_WINDOW_MS in esp32/firmware/firmware.ino
export const SERVICE_REQUEST_SECONDS = 30;
export const ASSIGN_WINDOW_SECONDS = 30;
export const MAX_REASON_LENGTH = 60;

export const SERVICE_STATES: ServiceState[] = ['operational', 'inspection', 'damaged', 'maintenance'];

export const serviceStateLabels: Record<ServiceState, string> = {
  operational: 'Operativo',
  inspection: 'En inspección',
  damaged: 'Dañado',
  maintenance: 'En mantenimiento',
};

export const serviceStateBadgeVariants = {
  operational: 'normal',
  inspection: 'warning',
  damaged: 'danger',
  maintenance: 'secondary',
} as const;

// Where a change was requested from
export const channelLabels: Record<string, string> = {
  web: 'Web',
  mobile: 'App móvil',
  ble: 'Bluetooth',
  thingsboard: 'ThingsBoard',
};

export const channelLabel = (channel: string | undefined) => (channel ? channelLabels[channel] ?? channel : '');

const REQUEST_STATUSES: ServiceRequestStatus[] = ['waiting', 'applied', 'expired', 'cancelled'];
const ASSIGN_STATUSES: AssignStatus[] = ['idle', 'waiting', 'done', 'expired'];

export const parseServiceState = (value: unknown): ServiceState =>
  SERVICE_STATES.includes(value as ServiceState) ? (value as ServiceState) : 'operational';

export const parseAssignStatus = (value: unknown): AssignStatus =>
  ASSIGN_STATUSES.includes(value as AssignStatus) ? (value as AssignStatus) : 'idle';

const parseJson = (value: string) => {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return undefined;
  }
};

// The REST API returns the attribute as an object, the socket as a JSON string.
// The node's own ts is 0 without NTP, so the time comes from the attribute update.
export const parseServiceRequest = (value: unknown, updatedAt: number): ServiceRequest | undefined => {
  const raw = typeof value === 'string' ? parseJson(value) : value;
  if (!raw || typeof raw !== 'object') return undefined;

  const { to, channel, status } = raw as Record<string, unknown>;
  if (!REQUEST_STATUSES.includes(status as ServiceRequestStatus)) return undefined;

  return {
    to: parseServiceState(to),
    channel: String(channel ?? ''),
    status: status as ServiceRequestStatus,
    updatedAt,
  };
};

export const parseRackService = (
  state: { value: unknown } | undefined,
  request: { value: unknown; ts: number } | undefined,
): RackService | undefined =>
  state || request
    ? { state: parseServiceState(state?.value), request: request && parseServiceRequest(request.value, request.ts) }
    : undefined;

export const secondsLeft = (startedAt: number, windowSeconds: number, now: number) =>
  Math.max(0, Math.ceil((startedAt + windowSeconds * 1000 - now) / 1000));

// A finished request or assignment is shown for a while after it happens
export const isRecent = (updatedAt: number | undefined, now: number, seconds = 60) =>
  updatedAt !== undefined && now - updatedAt < seconds * 1000;
