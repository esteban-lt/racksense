import { endOfDay, startOfDay } from 'date-fns';
import type { Alarm, AlarmSeverity, AlarmStatus } from '@/interfaces/alarm';
import { getRfidLinksAction } from '@/app/racks/actions/get-rfid-links-action';
import type { RfidLinks } from '@/app/racks/interfaces/rfid-links';
import { alarmApi } from '../api/alarm-api';
import type { AlarmData } from '../interfaces/get-alarms-response';
import type { AlarmFilters } from '../interfaces/alarm-filters';

export const alarmQueryParams = ({ severity, status, nodeId, dateRange }: AlarmFilters) => ({
  nodeId: nodeId === 'all' ? undefined : nodeId,
  severityList: severity === 'all' ? undefined : severity.toUpperCase(),
  statusList: status === 'all' ? undefined : status.toUpperCase(),
  startTime: dateRange?.from && startOfDay(dateRange.from).getTime(),
  endTime: dateRange?.from && endOfDay(dateRange.to ?? dateRange.from).getTime(),
});

export const toAlarm = (alarm: AlarmData, links: RfidLinks): Alarm => ({
  id: alarm.id.id,
  nodeId: alarm.originator.id,
  rackId: links.rackByNodeId[alarm.originator.id]?.id,
  rackName: links.rackByNodeId[alarm.originator.id]?.name,
  type: alarm.type,
  severity: alarm.severity.toLowerCase() as AlarmSeverity,
  status: alarm.status.toLowerCase().replace('_', '-') as AlarmStatus,
  createdAt: alarm.createdTime,
  acknowledgedAt: alarm.ackTs || undefined,
  clearedAt: alarm.clearTs || undefined,
});

export const getAlarmsAction = async (filters: AlarmFilters, pageSize: number = 10, page: number = 0) => {
  const [response, links] = await Promise.all([
    alarmApi.getAlarms({ pageSize, page, ...alarmQueryParams(filters) }),
    getRfidLinksAction(),
  ]);

  return { alarms: response.data.map((alarm) => toAlarm(alarm, links)), totalPages: response.totalPages };
}
