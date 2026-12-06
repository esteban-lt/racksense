import { addDays, differenceInCalendarDays, startOfDay, subDays } from 'date-fns';
import type { OperatorsData } from '@/app/operators/actions/get-operators-action';
import type { Alarm } from '@/interfaces/alarm';
import type { RackSummary } from '@/interfaces/rack-summary';
import { findRackTagConflicts } from '@/lib/operators';
import { badgeVariants, statusLabels } from '@/lib/rack-status';
import { serviceStateBadgeVariants, serviceStateLabels } from '@/lib/service-state';
import type { AttentionItem } from './interfaces/attention-item';

interface Sources {
  summaries: RackSummary[];
  unacknowledged?: number;
  operators?: OperatorsData;
}

const rackItems = ({ rack, status, latest, service }: RackSummary): AttentionItem[] => {
  const href = `/racks/${rack.id}`;
  const items: AttentionItem[] = [];

  if (status === 'alarm' || status === 'warning') {
    items.push({
      id: `${rack.id}-status`,
      title: `Rack ${rack.name}`,
      description: latest ? `Inclinación de ${latest.tilt.toFixed(1)}°` : rack.location,
      href,
      badge: { label: statusLabels[status], variant: badgeVariants[status] },
    });
  }
  if (status === 'offline' && rack.nodeId) {
    items.push({
      id: `${rack.id}-offline`,
      title: `Rack ${rack.name}`,
      description: `${rack.nodeName} no envía datos`,
      href,
      badge: { label: statusLabels.offline, variant: badgeVariants.offline },
    });
  }
  if (service && service.state !== 'operational') {
    items.push({
      id: `${rack.id}-service`,
      title: `Rack ${rack.name}`,
      description: 'Fuera de operación',
      href,
      badge: { label: serviceStateLabels[service.state], variant: serviceStateBadgeVariants[service.state] },
    });
  }

  return items;
};

export const buildAttentionItems = ({ summaries, unacknowledged = 0, operators }: Sources): AttentionItem[] => {
  const items = summaries.flatMap(rackItems);

  if (unacknowledged > 0) {
    items.push({
      id: 'alarms',
      title: unacknowledged === 1 ? '1 alarma sin reconocer' : `${unacknowledged} alarmas sin reconocer`,
      description: 'Revisa y reconoce las alarmas activas',
      href: '/alarms',
      badge: { label: 'Alarmas', variant: 'warning' },
    });
  }
  if (!operators) return items;

  const unsynced = operators.nodes.filter(({ isSynced }) => !isSynced);
  if (unsynced.length) {
    items.push({
      id: 'operators-sync',
      title: 'Nodos sin la lista de operadores',
      description: unsynced.map(({ name }) => name).join(', '),
      href: '/operators',
      badge: { label: 'Operadores', variant: 'outline' },
    });
  }
  findRackTagConflicts(operators.operators, summaries).forEach(({ operator, rack }) => {
    items.push({
      id: `conflict-${operator.uid}`,
      title: `La credencial ${operator.name || operator.uid} es el tag del rack ${rack.name}`,
      description: 'Puede confirmar cambios de estado desde el propio rack',
      href: '/operators',
      badge: { label: 'Credencial', variant: 'danger' },
    });
  });

  return items;
};

export const buildAlarmsByDay = (alarms: Alarm[], days: number, now = Date.now()) => {
  const start = startOfDay(subDays(now, days - 1));
  const types = [...new Set(alarms.map(({ type }) => type))].sort();
  const rows = Array.from({ length: days }, (_, index) => ({
    day: addDays(start, index).getTime(),
    ...Object.fromEntries(types.map((_, typeIndex) => [`type${typeIndex}`, 0])),
  })) as Record<string, number>[];

  alarms.forEach(({ type, createdTs }) => {
    const row = rows[differenceInCalendarDays(createdTs, start)];
    if (row) row[`type${types.indexOf(type)}`]++;
  });

  return { rows, types };
};

export const signalLabel = (rssi: number) => (rssi >= -60 ? 'Buena' : rssi >= -75 ? 'Regular' : 'Débil');

const compareVersions = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

export const latestFirmware = (versions: (string | undefined)[]) =>
  versions.filter((version): version is string => !!version).sort(compareVersions).at(-1);
