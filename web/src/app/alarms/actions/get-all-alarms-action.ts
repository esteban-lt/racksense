import type { Alarm } from '@/interfaces/alarm';
import { getRfidLinksAction } from '@/app/racks/actions/get-rfid-links-action';
import { alarmApi } from '../api/alarm-api';
import type { AlarmFilters } from '../interfaces/alarm-filters';
import { alarmQueryParams, toAlarm } from './get-alarms-action';

const PAGE_SIZE = 500;
const MAX_PAGES = 20;

export const getAllAlarmsAction = async (filters: AlarmFilters) => {
  const links = await getRfidLinksAction();
  const alarms: Alarm[] = [];

  for (let page = 0; page < MAX_PAGES; page++) {
    const response = await alarmApi.getAlarms({ pageSize: PAGE_SIZE, page, ...alarmQueryParams(filters) });
    alarms.push(...response.data.map((alarm) => toAlarm(alarm, links)));
    if (!response.hasNext) break;
  }

  return alarms;
}
