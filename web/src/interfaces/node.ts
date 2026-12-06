export interface Node {
  id: string;
  name: string;
  mac?: string;
  ip?: string;
  firmwareVersion?: string;
  calibrated?: boolean;
  isActive: boolean;
  lastActivityTs?: number;
  rackId?: string;
  rackName?: string;
}
