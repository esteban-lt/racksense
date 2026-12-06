import type { ServiceRequest, ServiceState } from './node-control';
import type { Rack } from './rack';
import type { ImpactEvent } from './impact-event';
import type { Thresholds } from './thresholds';
import type { NodeStatus, TelemetrySample } from './telemetry-sample';

export type RackStatus = NodeStatus | 'offline';

export interface RackSummary {
  rack: Rack;
  status: RackStatus;
  latest?: TelemetrySample;
  lastImpact?: ImpactEvent;
  thresholds?: Thresholds;
  service?: RackService;
}

export interface RackService {
  state: ServiceState;
  request?: ServiceRequest;
}
