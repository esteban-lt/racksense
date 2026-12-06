import { useQuery } from '@tanstack/react-query';
import { subDays } from 'date-fns';
import { getAllAlarmsAction } from '@/app/alarms/actions/get-all-alarms-action';

export const ALARM_DAYS = 7;

export const useAlarmsByDay = () =>
  useQuery({
    queryKey: ['alarms', 'by-day'],
    queryFn: () =>
      getAllAlarmsAction({
        severity: 'all',
        status: 'all',
        nodeId: 'all',
        dateRange: { from: subDays(new Date(), ALARM_DAYS - 1), to: new Date() },
      }),
    refetchInterval: 1000 * 60 * 5,
  });
