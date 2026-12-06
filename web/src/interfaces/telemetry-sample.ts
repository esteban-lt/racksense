export type NodeStatus = 'ok' | 'warning' | 'alarm';

export interface TelemetrySample {
  timestamp: number;
  tilt: number;
  tiltX: number;
  tiltY: number;
  vibrationRms: number;
  accelX: number;
  accelY: number;
  accelZ: number;
  rssi: number;
  temperature?: number;
  humidity?: number;
  status: NodeStatus;
}
