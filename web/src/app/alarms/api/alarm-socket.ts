import { thingsboardSocket } from '@/services/api/thingsboard-socket';

export const alarmSocket = {
  subscribeToCount: (statusList: string[], onCount: (count: number) => void) =>
    thingsboardSocket.subscribe(
      {
        type: 'ALARM_COUNT',
        query: {
          entityFilter: { type: 'entityType', entityType: 'DEVICE' },
          statusList,
          severityList: [],
          typeList: [],
          searchPropagatedAlarms: false,
        },
      },
      ({ count }) => onCount(count ?? 0),
    ),

  subscribeToActiveCount: (onCount: (count: number) => void) => alarmSocket.subscribeToCount(['ACTIVE'], onCount),
};
