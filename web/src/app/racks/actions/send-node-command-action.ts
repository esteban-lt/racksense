import { isAxiosError } from 'axios';
import type { ServiceState } from '@/interfaces/node-control';
import { deviceApi } from '@/app/devices/api/device-api';

export type NodeCommand =
  | { method: 'silenceAlarm' }
  | { method: 'setBuzzer'; enabled: boolean }
  | { method: 'calibrate' }
  | { method: 'requestServiceState'; to: ServiceState; reason: string }
  | { method: 'cancelServiceRequest' }
  | { method: 'assignRack' };

export class NodeCommandRejectedError extends Error {}

const paramsOf = (command: NodeCommand) => {
  switch (command.method) {
    case 'setBuzzer':
      return command.enabled;
    case 'requestServiceState':
      return { to: command.to, reason: command.reason, channel: 'web' };
    default:
      return {};
  }
}

export const sendNodeCommandAction = async (nodeId: string, command: NodeCommand) => {
  const reply = await deviceApi.sendRpc(nodeId, command.method, paramsOf(command));

  if (typeof reply === 'object' && reply !== null && 'ok' in reply && reply.ok === false) {
    throw new NodeCommandRejectedError(String('error' in reply ? reply.error : 'rejected'));
  }
}

// Errors the firmware answers with
const rejectedMessages: Record<string, string> = {
  'calibration in progress': 'Ya hay una calibración en curso.',
  'already in that state': 'El rack ya está en ese estado.',
  'no pending request': 'No hay un cambio pendiente.',
  'unknown state': 'El estado no es válido.',
};

export const nodeCommandErrorMessage = (error: unknown) => {
  if (error instanceof NodeCommandRejectedError) return rejectedMessages[error.message] ?? 'El nodo rechazó el comando.';
  if (isAxiosError(error)) {
    const code = error.response?.status;
    if (code === 409) return 'El nodo está sin conexión.';
    if (code === 408 || code === 504 || error.code === 'ECONNABORTED') return 'El nodo no respondió a tiempo.';
  }
  return 'No se pudo enviar el comando.';
}
