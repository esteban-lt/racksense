import { toTelemetrySample } from '@/app/devices/actions/get-latest-telemetry-sample-action';
import type { RackSummary } from '@/interfaces/rack-summary';
import { resolveRackStatus } from '@/lib/rack-status';
import { parseRackService } from '@/lib/service-state';
import type { EntityData } from '@/services/api/interfaces/get-entities-query-response';

type LatestValues = EntityData['latest'];

export const mergeLatestValues = (previous: LatestValues = {}, next: LatestValues): LatestValues => ({
  TIME_SERIES: { ...previous.TIME_SERIES, ...next.TIME_SERIES },
  ATTRIBUTE: { ...previous.ATTRIBUTE, ...next.ATTRIBUTE },
});

// Queries that hold node-rack links, refetched when a node reads another rack's RFID tag
export const RACK_LINK_QUERIES = ['devices', 'racks', 'dashboard', 'rack'];

export const rackTagChanged = (previous: LatestValues | undefined, next: LatestValues) => {
  const previousTag = previous?.ATTRIBUTE?.rack_uid?.value;
  return previousTag !== undefined && previousTag !== next.ATTRIBUTE?.rack_uid?.value;
};

export const applyLiveValuesAction = (summary: RackSummary, latest: LatestValues, now = Date.now()): RackSummary => {
  const timeSeries = latest.TIME_SERIES ?? {};
  const status = resolveRackStatus(
    timeSeries.status?.value,
    latest.ATTRIBUTE?.active?.value === 'true',
    timeSeries.status?.ts,
    now,
  );
  const impact = timeSeries.impact_g;
  const telemetry = Object.fromEntries(Object.entries(timeSeries).map(([key, value]) => [key, [value]]));

  const attributes = latest.ATTRIBUTE ?? {};
  const service = parseRackService(attributes.service_state, attributes.service_request) ?? summary.service;

  return {
    ...summary,
    status,
    service,
    latest: status === 'offline' ? undefined : toTelemetrySample(telemetry),
    lastImpact: impact?.ts ? { ts: impact.ts, impactG: Number(impact.value) } : summary.lastImpact,
  };
}
