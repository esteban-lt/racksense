import { deviceApi } from '@/app/devices/api/device-api';

const HOUR_IN_MS = 60 * 60 * 1000;

export const getTiltSparklineAction = async (nodeId: string, now = Date.now()) => {
  const telemetry = await deviceApi.getTelemetryHistory(nodeId, ['tilt'], { startTs: now - HOUR_IN_MS, endTs: now, interval: 60_000, agg: 'AVG' });

  return (telemetry.tilt ?? []).map(({ ts, value }) => ({ timestamp: ts, tilt: Number(value) })).sort((a, b) => a.timestamp - b.timestamp);
}
