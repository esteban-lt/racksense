import type { NodeSummary } from '@/interfaces/node-summary';
import { isStale } from '@/lib/rack-status';
import type { EntityData } from '@/services/api/interfaces/get-entities-query-response';
import { toTelemetryResponse, toTelemetrySample } from './get-latest-telemetry-sample-action';

export const applyLiveNodeValuesAction = (summary: NodeSummary, latest: EntityData['latest'], now = Date.now()): NodeSummary => {
  const active = latest.ATTRIBUTE?.active?.value;
  const reportedActive = active === undefined ? summary.node.isActive : active === 'true';
  const isActive = reportedActive && !isStale(latest.TIME_SERIES?.status?.ts, now);

  return {
    node: { ...summary.node, isActive },
    latest: isActive ? toTelemetrySample(toTelemetryResponse(latest.TIME_SERIES)) ?? summary.latest : undefined,
  };
}
