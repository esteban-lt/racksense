import { describe, expect, it } from 'vitest';
import { isRecent, parseAssignStatus, parseServiceRequest, parseServiceState, secondsLeft } from '@/lib/service-state';

describe('parseServiceState', () => {
  it('keeps a known state and falls back to operational', () => {
    expect(parseServiceState('maintenance')).toBe('maintenance');
    expect(parseServiceState('broken')).toBe('operational');
    expect(parseServiceState(undefined)).toBe('operational');
  });
});

describe('parseAssignStatus', () => {
  it('keeps a known status and falls back to idle', () => {
    expect(parseAssignStatus('waiting')).toBe('waiting');
    expect(parseAssignStatus(undefined)).toBe('idle');
  });
});

describe('parseServiceRequest', () => {
  const request = { to: 'damaged', channel: 'web', status: 'waiting', ts: 0 };

  it('reads the object from the REST API', () => {
    expect(parseServiceRequest(request, 5000)).toEqual({ to: 'damaged', channel: 'web', status: 'waiting', updatedAt: 5000 });
  });

  it('reads the JSON string from the socket', () => {
    expect(parseServiceRequest(JSON.stringify(request), 5000)?.status).toBe('waiting');
  });

  it('ignores missing, invalid or idle requests', () => {
    expect(parseServiceRequest(undefined, 0)).toBeUndefined();
    expect(parseServiceRequest('not json', 0)).toBeUndefined();
    expect(parseServiceRequest({ ...request, status: 'none' }, 0)).toBeUndefined();
  });
});

describe('secondsLeft', () => {
  it('counts down from the start and stops at zero', () => {
    expect(secondsLeft(10_000, 30, 10_000)).toBe(30);
    expect(secondsLeft(10_000, 30, 25_500)).toBe(15);
    expect(secondsLeft(10_000, 30, 50_000)).toBe(0);
  });
});

describe('isRecent', () => {
  it('is true only within the window', () => {
    expect(isRecent(10_000, 30_000)).toBe(true);
    expect(isRecent(10_000, 80_000)).toBe(false);
    expect(isRecent(undefined, 10_000)).toBe(false);
  });
});
