import type { Alarm } from '@/interfaces/alarm';
import { exportFileName, exportToXlsx, toExcelDate, type ExportColumn } from '@/lib/xlsx-export';
import type { AlarmFilters } from '../interfaces/alarm-filters';
import { isActive, isUnacknowledged, severityLabels } from '../utils';
import { getAllAlarmsAction } from './get-all-alarms-action';

export const alarmColumns: ExportColumn<Alarm>[] = [
  { header: 'Fecha y hora', width: 20, value: (alarm) => toExcelDate(alarm.createdAt) },
  { header: 'Rack', width: 14, value: (alarm) => alarm.rackName },
  { header: 'Tipo', width: 24, value: (alarm) => alarm.type },
  { header: 'Severidad', width: 14, value: (alarm) => severityLabels[alarm.severity] },
  { header: 'Estado', width: 12, value: (alarm) => (isActive(alarm) ? 'Activa' : 'Limpiada') },
  { header: 'Reconocida', width: 12, value: (alarm) => (isUnacknowledged(alarm) ? 'No' : 'Sí') },
  { header: 'Reconocida el', width: 20, value: (alarm) => alarm.acknowledgedAt && toExcelDate(alarm.acknowledgedAt) },
  { header: 'Limpiada el', width: 20, value: (alarm) => alarm.clearedAt && toExcelDate(alarm.clearedAt) },
];

export const exportAlarmsAction = async (filters: AlarmFilters) => {
  const alarms = await getAllAlarmsAction(filters);
  await exportToXlsx(alarms, alarmColumns, 'Alarmas', exportFileName('alarmas'));
  return alarms.length;
}
