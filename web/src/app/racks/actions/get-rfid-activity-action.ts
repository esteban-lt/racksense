import { deviceApi } from '@/app/devices/api/device-api';
import type { RfidActivity } from '@/interfaces/rfid-activity';
import { buildRfidActivity } from '@/lib/rfid-activity';

export const RFID_ACTIVITY_DAYS = 30;
export const RFID_ACTIVITY_KEYS = ['access', 'service_event'];

export const getRfidActivityAction = async (nodeId: string, now = Date.now()): Promise<RfidActivity[]> => {
  const telemetry = await deviceApi.getTelemetryHistory(nodeId, RFID_ACTIVITY_KEYS, {
    startTs: now - RFID_ACTIVITY_DAYS * 24 * 60 * 60 * 1000,
    endTs: now,
    agg: 'NONE',
  });

  return buildRfidActivity(telemetry.access ?? [], telemetry.service_event ?? []);
}
