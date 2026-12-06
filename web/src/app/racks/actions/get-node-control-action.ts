import type { CalibrationStatus, NodeControl } from '@/interfaces/node-control';
import { parseAssignStatus, parseServiceRequest, parseServiceState } from '@/lib/service-state';
import { deviceApi } from '@/app/devices/api/device-api';

const CALIBRATION_STATUSES: CalibrationStatus[] = ['none', 'scheduled', 'running', 'ok', 'failed'];

export const isCalibrationInProgress = (status: CalibrationStatus | undefined) => status === 'scheduled' || status === 'running';

export const NODE_CONTROL_KEYS = [
  'buzzer_enabled',
  'calibrated',
  'calib_status',
  'calib_ts',
  'service_state',
  'service_request',
  'assign_status',
];

export const getNodeControlAction = async (nodeId: string): Promise<NodeControl> => {
  const attributes = await deviceApi.getAttributes(nodeId, NODE_CONTROL_KEYS);
  const byKey = new Map(attributes.map((attribute) => [attribute.key, attribute]));
  const valueOf = (key: string): unknown => byKey.get(key)?.value;

  const status = valueOf('calib_status') as CalibrationStatus;
  const calibratedAt = Number(valueOf('calib_ts'));
  const assignAttribute = byKey.get('assign_status');
  const requestAttribute = byKey.get('service_request');

  return {
    buzzerEnabled: valueOf('buzzer_enabled') !== false,
    calibrated: valueOf('calibrated') === true,
    calibrationStatus: CALIBRATION_STATUSES.includes(status) ? status : 'none',
    calibratedAt: calibratedAt > 0 ? calibratedAt : undefined,
    serviceState: parseServiceState(valueOf('service_state')),
    serviceRequest: requestAttribute && parseServiceRequest(requestAttribute.value, requestAttribute.lastUpdateTs),
    assignStatus: parseAssignStatus(assignAttribute?.value),
    assignUpdatedAt: assignAttribute?.lastUpdateTs,
  };
}
