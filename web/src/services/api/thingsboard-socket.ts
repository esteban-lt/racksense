import type { SocketCommand, SocketMessage } from './interfaces/socket-message';
import { session } from './session';
import { refreshSession } from './thingsboard-client';

export type SocketStatus = 'connecting' | 'connected' | 'disconnected';

interface Subscription {
  command: SocketCommand;
  onMessage: (message: SocketMessage) => void;
}

const SOCKET_URL = `${import.meta.env.VITE_TB_API_URL.replace(/^http/, 'ws')}/api/ws`;
const MAX_RECONNECT_DELAY_MS = 30_000;
const IDLE_CLOSE_DELAY_MS = 1_000;

let socket: WebSocket | null = null;
let status: SocketStatus = 'disconnected';
let nextCommandId = 1;
let reconnectAttempts = 0;
let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
const subscriptions = new Map<number, Subscription>();
const statusListeners = new Set<() => void>();

const setStatus = (nextStatus: SocketStatus) => {
  status = nextStatus;
  statusListeners.forEach((listener) => listener());
};

const tokenExpiresSoon = (token: string) => {
  const { exp } = JSON.parse(atob(token.split('.')[1]));
  return exp * 1000 - Date.now() < 60_000;
};

const toCommand = (commandId: number, { command }: Subscription) => ({ ...command, cmdId: commandId });

const send = (commands: SocketCommand[]) => {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ cmds: commands }));
};

const scheduleReconnect = () => {
  if (!subscriptions.size) return;

  const delay = Math.min(1000 * 2 ** reconnectAttempts++, MAX_RECONNECT_DELAY_MS);
  reconnectTimer = setTimeout(connect, delay);
};

const connect = async () => {
  if (socket || status === 'connecting' || !subscriptions.size) return;

  let token = session.getToken();
  if (!token) return;

  setStatus('connecting');

  if (tokenExpiresSoon(token)) {
    try {
      token = (await refreshSession()).token;
    } catch {
      setStatus('disconnected');
      scheduleReconnect();
      return;
    }
  }

  const authToken = token;
  socket = new WebSocket(SOCKET_URL);

  socket.onopen = () => {
    reconnectAttempts = 0;
    setStatus('connected');
    socket?.send(JSON.stringify({
      authCmd: { cmdId: 0, token: authToken },
      cmds: [...subscriptions].map(([commandId, subscription]) => toCommand(commandId, subscription)),
    }));
  };

  socket.onmessage = (event) => {
    const message: SocketMessage = JSON.parse(event.data);
    subscriptions.get(message.cmdId)?.onMessage(message);
  };

  socket.onclose = () => {
    socket = null;
    setStatus('disconnected');
    scheduleReconnect();
  };
};

export const thingsboardSocket = {
  subscribe: (command: SocketCommand, onMessage: (message: SocketMessage) => void) => {
    const commandId = nextCommandId++;
    const subscription = { command, onMessage };

    clearTimeout(idleTimer);
    subscriptions.set(commandId, subscription);

    if (socket) send([toCommand(commandId, subscription)]);
    else connect();

    return () => {
      subscriptions.delete(commandId);
      send([{ type: `${command.type}_UNSUBSCRIBE`, cmdId: commandId }]);

      // Close when idle; the delay avoids reconnecting on quick remounts
      if (!subscriptions.size) idleTimer = setTimeout(thingsboardSocket.disconnect, IDLE_CLOSE_DELAY_MS);
    };
  },

  disconnect: () => {
    clearTimeout(reconnectTimer);
    subscriptions.clear();
    socket?.close();
  },

  getStatus: () => status,

  onStatusChange: (listener: () => void) => {
    statusListeners.add(listener);
    return () => {
      statusListeners.delete(listener);
    };
  },
};
