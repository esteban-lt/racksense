// Tilt and impact response for the rack model. Apply the result to this hierarchy:
//   tiltGroup (rotation: the lean reported by the sensor)
//     └ swayGroup (shear: the frame flexes above its anchored feet after a hit)
//         └ Rack_Root (its "Cargo" children lag behind and settle)
import type { Object3D } from 'three';

const MOTION = {
  // how the lean follows the reported tilt: quick, with a touch of overshoot
  tiltHz: 2.0,
  tiltDamping: 0.7,
  // first sway mode of the frame after an impact (steel racks ring for a while)
  swayHz: 3.1,
  swayDamping: 0.09,
  swayPerG: 0.011,     // peak shear (top displacement / height) per g of impact
  // faster, smaller vibration on top of the sway
  ringHz: 13,
  ringDamping: 0.05,
  ringPerG: 0.0016,
  // cargo slides a little relative to its shelf and settles
  cargoHz: 4.2,
  cargoDamping: 0.3,
  cargoMaxSlide: 0.035,
};

// Below these the motion is considered settled
const POSITION_EPSILON = 1e-5;
const VELOCITY_EPSILON = 1e-4;

// Longer frames are integrated in several steps of at most this length
const MAX_STEP_SECONDS = 1 / 240;

interface Oscillator {
  position: number;
  velocity: number;
}

const TAU = Math.PI * 2;
const oscillator = (): Oscillator => ({ position: 0, velocity: 0 });
const axes = () => ({ x: oscillator(), z: oscillator() });

// Damped spring step (semi-implicit Euler); returns the acceleration so it can drive other springs
const spring = (state: Oscillator, target: number, hz: number, damping: number, deltaSeconds: number, drive = 0) => {
  const angularFrequency = TAU * hz;
  const acceleration =
    -angularFrequency * angularFrequency * (state.position - target) - 2 * damping * angularFrequency * state.velocity + drive;
  state.velocity += acceleration * deltaSeconds;
  state.position += state.velocity * deltaSeconds;
  return acceleration;
};

export const createRackMotion = () => {
  const tilt = axes();
  const sway = axes();
  const ring = axes();
  const target = { x: 0, z: 0 };
  const cargoByLevel = new Map<number, ReturnType<typeof axes>>();
  let levels: { level: number; height: number }[] = [];

  return {
    setLevels(heights: number[]) {
      levels = heights.map((height, index) => ({ level: index + 1, height }));
      cargoByLevel.clear();
      for (const { level } of levels) cargoByLevel.set(level, axes());
    },

    // Lean in degrees: around X (front/back) and around Z (left/right)
    setTilt(xDegrees: number, zDegrees: number) {
      target.x = (xDegrees * Math.PI) / 180;
      target.z = (zDegrees * Math.PI) / 180;
    },

    // Impact of `g` pushing the rack along (directionX, directionZ)
    hit(directionX: number, directionZ: number, g: number) {
      const length = Math.hypot(directionX, directionZ) || 1;
      const unitX = directionX / length;
      const unitZ = directionZ / length;
      sway.x.velocity += unitX * g * MOTION.swayPerG * TAU * MOTION.swayHz;
      sway.z.velocity += unitZ * g * MOTION.swayPerG * TAU * MOTION.swayHz;
      ring.x.velocity += unitX * g * MOTION.ringPerG * TAU * MOTION.ringHz;
      ring.z.velocity += unitZ * g * MOTION.ringPerG * TAU * MOTION.ringHz;
    },

    step(deltaSeconds: number) {
      let remaining = Math.min(deltaSeconds, 0.1);
      while (remaining > 1e-6) {
        const stepSeconds = Math.min(remaining, MAX_STEP_SECONDS);
        remaining -= stepSeconds;
        spring(tilt.x, target.x, MOTION.tiltHz, MOTION.tiltDamping, stepSeconds);
        spring(tilt.z, target.z, MOTION.tiltHz, MOTION.tiltDamping, stepSeconds);
        const frameAccelerationX =
          spring(sway.x, 0, MOTION.swayHz, MOTION.swayDamping, stepSeconds) + spring(ring.x, 0, MOTION.ringHz, MOTION.ringDamping, stepSeconds);
        const frameAccelerationZ =
          spring(sway.z, 0, MOTION.swayHz, MOTION.swayDamping, stepSeconds) + spring(ring.z, 0, MOTION.ringHz, MOTION.ringDamping, stepSeconds);
        // each shelf accelerates in proportion to its height; cargo lags behind it
        for (const { level, height } of levels) {
          const cargo = cargoByLevel.get(level)!;
          spring(cargo.x, 0, MOTION.cargoHz, MOTION.cargoDamping, stepSeconds, -frameAccelerationX * height);
          spring(cargo.z, 0, MOTION.cargoHz, MOTION.cargoDamping, stepSeconds, -frameAccelerationZ * height);
        }
      }
    },

    // True while something is still moving (lets the scene render on demand)
    active() {
      return (
        Math.abs(tilt.x.position - target.x) > POSITION_EPSILON ||
        Math.abs(tilt.z.position - target.z) > POSITION_EPSILON ||
        [tilt.x, tilt.z, sway.x, sway.z, ring.x, ring.z].some((state) => Math.abs(state.velocity) > VELOCITY_EPSILON) ||
        Math.abs(sway.x.position) > POSITION_EPSILON ||
        Math.abs(sway.z.position) > POSITION_EPSILON
      );
    },

    apply(tiltGroup: Object3D, swayGroup: Object3D, rackRoot: Object3D) {
      tiltGroup.rotation.set(tilt.x.position, 0, tilt.z.position);
      const shearX = sway.x.position + ring.x.position;
      const shearZ = sway.z.position + ring.z.position;
      swayGroup.matrixAutoUpdate = false;
      swayGroup.matrix.set(1, shearX, 0, 0,  0, 1, 0, 0,  0, shearZ, 1, 0,  0, 0, 0, 1);
      swayGroup.matrixWorldNeedsUpdate = true;

      const slide = (value: number) => Math.max(-MOTION.cargoMaxSlide, Math.min(MOTION.cargoMaxSlide, value));
      for (const mesh of rackRoot.getObjectByName('Cargo')?.children ?? []) {
        const cargo = cargoByLevel.get(mesh.userData.level);
        if (!cargo) continue;
        mesh.position.x = slide(cargo.x.position);
        mesh.position.z = slide(cargo.z.position);
      }
    },
  };
};
