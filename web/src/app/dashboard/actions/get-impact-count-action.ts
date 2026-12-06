import { deviceApi } from '@/app/devices/api/device-api';

const DAY_IN_MS = 24 * 60 * 60 * 1000;

export const getImpactCountAction = async (nodeIds: string[], now = Date.now()) => {
  const histories = await Promise.all(
    nodeIds.map((nodeId) => deviceApi.getTelemetryHistory(nodeId, ['impact_g'], { startTs: now - DAY_IN_MS, endTs: now, agg: 'NONE' })),
  );

  return histories.reduce((total, history) => total + (history.impact_g?.length ?? 0), 0);
}
