import { thingsboardSocket } from '@/services/api/thingsboard-socket';

const STALE_CHECK_MS = 5_000;

// Runs the check only while the socket is connected: without it, old values mean nothing about the nodes
export const onStaleCheck = (check: () => void) => {
  const timer = setInterval(() => {
    if (thingsboardSocket.getStatus() === 'connected') check();
  }, STALE_CHECK_MS);

  return () => clearInterval(timer);
};
