import type { NodeStatus, TelemetrySample } from '@/interfaces/telemetry-sample';
import type { LatestValue } from '@/services/api/interfaces/get-entities-query-response';
import { deviceApi } from '../api/device-api';
import type { GetTelemetryResponse } from '../interfaces/get-telemetry-response';

export const TELEMETRY_KEYS = ['status', 'rssi', 'tilt', 'tilt_x', 'tilt_y', 'vib_rms', 'ax', 'ay', 'az', 'temperature', 'humidity'];

const VALID_STATUSES: NodeStatus[] = ['ok', 'warning', 'alarm'];

// Live socket values carry one point per key, the REST response a list of points
export const toTelemetryResponse = (timeSeries: Record<string, LatestValue> = {}): GetTelemetryResponse =>
  Object.fromEntries(Object.entries(timeSeries).map(([key, point]) => [key, [point]]));

export const toTelemetrySample = (telemetry: GetTelemetryResponse): TelemetrySample | undefined => {
  const status = telemetry.status?.[0];
  if (!status || !VALID_STATUSES.includes(status.value as NodeStatus)) return undefined;

  const valueOf = (key: string) => Number(telemetry[key]?.[0]?.value ?? 0);
  const optionalValueOf = (key: string) => {
    const value = telemetry[key]?.[0]?.value;
    return value === undefined || value === '' ? undefined : Number(value);
  };

  return {
    timestamp: status.ts,
    tilt: valueOf('tilt'),
    tiltX: valueOf('tilt_x'),
    tiltY: valueOf('tilt_y'),
    vibrationRms: valueOf('vib_rms'),
    accelX: valueOf('ax'),
    accelY: valueOf('ay'),
    accelZ: valueOf('az'),
    rssi: valueOf('rssi'),
    temperature: optionalValueOf('temperature'),
    humidity: optionalValueOf('humidity'),
    status: status.value as NodeStatus,
  };
}

export const getLatestTelemetrySampleAction = async (deviceId: string): Promise<TelemetrySample | undefined> => {
  return toTelemetrySample(await deviceApi.getLatestTelemetry(deviceId, TELEMETRY_KEYS));
}
