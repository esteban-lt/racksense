import type { NodeSummary } from '@/interfaces/node-summary';
import { isStale } from '@/lib/rack-status';
import { toAttributes } from '@/lib/to-attributes';
import { deviceApi } from '../api/device-api';
import { getRfidLinksAction } from '@/app/racks/actions/get-rfid-links-action';
import { getLatestTelemetrySampleAction } from './get-latest-telemetry-sample-action';

export const getDevicesAction = async (pageSize: number = 50, page: number = 0): Promise<NodeSummary[]> => {
  const [devices, links] = await Promise.all([
    deviceApi.getDevices(pageSize, page),
    getRfidLinksAction(),
  ]);

  return Promise.all(
    devices.data.map(async (device): Promise<NodeSummary> => {
      const attributes = await deviceApi.getAttributes(device.id.id, ['active', 'lastActivityTime', 'mac', 'ip', 'firmware_version', 'calibrated']);
      const attribute = toAttributes(attributes);
      const rack = links.rackByNodeId[device.id.id];
      const latest = attribute.active === true ? await getLatestTelemetrySampleAction(device.id.id) : undefined;
      const isActive = latest !== undefined && !isStale(latest.timestamp, Date.now());

      return {
        node: {
          id: device.id.id,
          name: device.name,
          mac: attribute.mac ? String(attribute.mac) : undefined,
          ip: attribute.ip ? String(attribute.ip) : undefined,
          firmwareVersion: attribute.firmware_version ? String(attribute.firmware_version) : undefined,
          calibrated: attribute.calibrated === undefined ? undefined : attribute.calibrated === true,
          isActive,
          lastActivityAt: attribute.lastActivityTime ? Number(attribute.lastActivityTime) : undefined,
          rackId: rack?.id,
          rackName: rack?.name,
        },
        latest: isActive ? latest : undefined,
      };
    }),
  );
}
