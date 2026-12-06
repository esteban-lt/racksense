import type { RackStatus, RackSummary } from '@/interfaces/rack-summary';

export const statusLabels: Record<RackStatus, string> = {
  ok: 'Normal',
  warning: 'Advertencia',
  alarm: 'Alarma',
  offline: 'Sin conexión',
};

export const badgeVariants = {
  ok: 'normal',
  warning: 'warning',
  alarm: 'danger',
  offline: 'outline',
} as const;

export const statusColors: Record<RackStatus, string> = {
  ok: 'bg-green-500',
  warning: 'bg-orange-500',
  alarm: 'bg-red-500',
  offline: 'bg-muted-foreground',
};

export const countByStatus = (summaries: RackSummary[], status: RackStatus) =>
  summaries.filter((summary) => summary.status === status).length;

const VALID_STATUSES: RackStatus[] = ['ok', 'warning', 'alarm', 'offline'];

// The node publishes its status every 5 s; ThingsBoard's "active" flag takes much longer to drop
export const STALE_AFTER_MS = 20_000;

export const isStale = (timestamp: number | undefined, now: number) => timestamp !== undefined && now - timestamp > STALE_AFTER_MS;

export const resolveRackStatus = (
  rawStatus: string | undefined,
  isActive: boolean,
  statusTimestamp?: number,
  now = Date.now(),
): RackStatus => {
  if (!isActive || isStale(statusTimestamp, now)) return 'offline';
  if (VALID_STATUSES.includes(rawStatus as RackStatus)) return rawStatus as RackStatus;
  return 'offline';
}
