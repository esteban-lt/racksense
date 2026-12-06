import { formatDate } from '@/lib/utils';
import type { HistoryRange } from '../interfaces/rack-history';

export const formatTick = (timestamp: number, range: HistoryRange) =>
  range === '7d'
    ? new Date(timestamp).toLocaleDateString('es', { day: '2-digit', month: '2-digit' })
    : new Date(timestamp).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });

// The tooltip passes the series label, so the time comes from the hovered point
export const tooltipTime = (_: unknown, [item]: readonly { payload?: { timestamp: number } }[]) =>
  item?.payload ? formatDate(item.payload.timestamp) : '';
