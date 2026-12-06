import type { RackStatus, RackSummary } from '@/interfaces/rack-summary';
import { rackApi } from '../api/rack-api';
import { resolveRackStatus } from '@/lib/rack-status';
import { parseRackService } from '@/lib/service-state';
import { toAttributes } from '@/lib/to-attributes';
import { deviceApi } from '@/app/devices/api/device-api';
import type { Data as Asset } from '../interfaces/get-assets-response';
import type { RfidLinks } from '../interfaces/rfid-links';

const getNodeStatus = async (nodeId: string): Promise<Pick<RackSummary, 'status' | 'service'>> => {
  const [telemetry, attributes] = await Promise.all([
    deviceApi.getLatestTelemetry(nodeId),
    deviceApi.getAttributes(nodeId, ['active', 'service_state', 'service_request']),
  ]);
  const byKey = new Map(attributes.map((attribute) => [attribute.key, attribute]));
  const request = byKey.get('service_request');

  return {
    status: resolveRackStatus(
      telemetry.status?.[0]?.value,
      toAttributes(attributes).active === true,
      telemetry.status?.[0]?.ts,
    ),
    service: parseRackService(byKey.get('service_state'), request && { value: request.value, ts: request.lastUpdateTs }),
  };
};

export const getRackSummaryAction = async (asset: Asset, links: RfidLinks): Promise<RackSummary> => {
  const attribute = toAttributes(await rackApi.getAttributes(asset.id.id));
  const node = links.nodeByRackId[asset.id.id];

  return {
    rack: {
      id: asset.id.id,
      name: String(attribute.rack_name ?? asset.name),
      location: String(attribute.location ?? ''),
      rfidUid: attribute.rfid_uid ? String(attribute.rfid_uid) : undefined,
      nodeId: node?.id,
      nodeName: node?.name,
    },
    ...(node ? await getNodeStatus(node.id) : { status: 'offline' as RackStatus }),
  };
}
