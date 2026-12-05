export type CalibrationStatus = 'none' | 'scheduled' | 'running' | 'ok' | 'failed';

export type ServiceState = 'operational' | 'inspection' | 'damaged' | 'maintenance';

export type ServiceRequestStatus = 'waiting' | 'applied' | 'expired' | 'cancelled';

export type AssignStatus = 'idle' | 'waiting' | 'done' | 'expired';

// A state change waiting for (or finished by) an operator badge on the node
export interface ServiceRequest {
  to: ServiceState;
  channel: string;
  status: ServiceRequestStatus;
  updatedAt: number;
}

export interface NodeControl {
  buzzerEnabled: boolean;
  calibrated: boolean;
  calibrationStatus: CalibrationStatus;
  calibratedAt?: number;
  serviceState: ServiceState;
  serviceRequest?: ServiceRequest;
  assignStatus: AssignStatus;
  assignUpdatedAt?: number;
}
