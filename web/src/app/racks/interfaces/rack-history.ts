import type { ImpactEvent } from '@/interfaces/impact-event';

export type HistoryRange = '1h' | '6h' | '24h' | '7d';

export interface TelemetryPoint {
  timestamp: number;
  tilt?: number;
  tiltX?: number;
  tiltY?: number;
  vibrationRms?: number;
}

export interface RackHistory {
  telemetry: TelemetryPoint[];
  impacts: ImpactEvent[];
}
