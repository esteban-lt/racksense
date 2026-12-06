import type { ServiceState } from './node-control';

export type RfidAction = 'service_change' | 'none';

// One badge read on a node, joined with the state change it confirmed
export interface RfidActivity {
  timestamp: number;
  uid: string;
  granted: boolean;
  action: RfidAction;
  change?: { from: ServiceState; to: ServiceState };
  channel?: string;
  reason?: string;
}
