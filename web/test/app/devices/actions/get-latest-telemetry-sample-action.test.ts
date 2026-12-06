import { describe, expect, it } from 'vitest';
import { toTelemetrySample } from '@/app/devices/actions/get-latest-telemetry-sample-action';

const series = (value: string | number, ts = 1000) => [{ ts, value: String(value) }];

describe('toTelemetrySample', () => {
  it('maps firmware keys to a numeric sample', () => {
    const sample = toTelemetrySample({
      status: series('alarm', 2000),
      tilt: series('12.5'),
      tilt_x: series('-3'),
      tilt_y: series('8'),
      vib_rms: series('0.04'),
      rssi: series('-61'),
    });

    expect(sample).toEqual({
      timestamp: 2000,
      tilt: 12.5,
      tiltX: -3,
      tiltY: 8,
      vibrationRms: 0.04,
      accelX: 0,
      accelY: 0,
      accelZ: 0,
      rssi: -61,
      status: 'alarm',
    });
  });

  it('returns nothing without a valid status', () => {
    expect(toTelemetrySample({ tilt: series(3) })).toBeUndefined();
    expect(toTelemetrySample({ status: series('offline'), tilt: series(3) })).toBeUndefined();
  });
});
