import type { CameraPresetId, ParticleMode } from './jarvisCommands';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface CameraPresetTarget {
  id: CameraPresetId;
  label: string;
  position: Vec3Tuple;
  target: Vec3Tuple;
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPresetTarget> = {
  full: {
    id: 'full',
    label: 'Full Armor',
    position: { x: 0.22, y: 1.54, z: 4.65 },
    target: { x: 0, y: 0.9, z: 0 },
  },
  reactor: {
    id: 'reactor',
    label: 'Arc Reactor',
    position: { x: 0.25, y: 1.66, z: 1.55 },
    target: { x: 0, y: 1.62, z: 0.24 },
  },
  head: {
    id: 'head',
    label: 'Helmet Visor',
    position: { x: -0.35, y: 2.25, z: 1.35 },
    target: { x: 0, y: 2.18, z: 0.08 },
  },
  left: {
    id: 'left',
    label: 'Left Gauntlet',
    position: { x: 1.35, y: 1.28, z: 1.55 },
    target: { x: 0.72, y: 1.15, z: 0.16 },
  },
  right: {
    id: 'right',
    label: 'Right Gauntlet',
    position: { x: -1.35, y: 1.28, z: 1.55 },
    target: { x: -0.72, y: 1.15, z: 0.16 },
  },
};

export type ExplodablePartId =
  | 'helmet'
  | 'faceplate'
  | 'chestLeft'
  | 'chestRight'
  | 'reactorBezel'
  | 'pauldronLeft'
  | 'pauldronRight'
  | 'armLeft'
  | 'armRight'
  | 'dorsalLeft'
  | 'dorsalRight'
  | 'abdomen'
  | 'thighs';

export const EXPLODE_OFFSETS: Record<ExplodablePartId, Vec3Tuple> = {
  helmet: { x: 0, y: 0.28, z: 0 },
  faceplate: { x: 0, y: 0.3, z: 0.28 },
  chestLeft: { x: 0.22, y: 0.06, z: 0.26 },
  chestRight: { x: -0.22, y: 0.06, z: 0.26 },
  reactorBezel: { x: 0, y: 0, z: 0.34 },
  pauldronLeft: { x: 0.36, y: 0.18, z: 0.02 },
  pauldronRight: { x: -0.36, y: 0.18, z: 0.02 },
  armLeft: { x: 0.34, y: -0.05, z: 0.06 },
  armRight: { x: -0.34, y: -0.05, z: 0.06 },
  dorsalLeft: { x: 0.2, y: 0.12, z: -0.34 },
  dorsalRight: { x: -0.2, y: 0.12, z: -0.34 },
  abdomen: { x: 0, y: -0.08, z: 0.14 },
  thighs: { x: 0, y: -0.2, z: 0 },
};

export function dampValue(
  current: number,
  target: number,
  lambda: number,
  delta: number,
): number {
  if (delta <= 0) return current;
  const factor = 1 - Math.exp(-lambda * delta);
  return current + (target - current) * factor;
}

export interface ParticleStepParams {
  positions: Float32Array;
  velocities: Float32Array;
  phases: Float32Array;
  count: number;
  mode: ParticleMode;
  dt: number;
  elapsed: number;
  repulsorCharge: number;
  pointerWorldX: number;
  pointerWorldY: number;
}

/**
 * Pure deterministic simulation step for 3D energy particles around the Mark III suit.
 */
export function stepParticleField({
  positions,
  velocities,
  phases,
  count,
  mode,
  dt,
  elapsed,
  repulsorCharge,
  pointerWorldX,
  pointerWorldY,
}: ParticleStepParams): void {
  const clampedDt = Math.min(Math.max(dt, 0.001), 0.05);
  const chargeBoost = 0.65 + (repulsorCharge / 100) * 0.85;
  const centerY = 1.55;

  for (let i = 0; i < count; i++) {
    const ix = i * 3;
    const iy = ix + 1;
    const iz = ix + 2;

    let x = positions[ix];
    let y = positions[iy];
    let z = positions[iz];
    let vx = velocities[ix];
    let vy = velocities[iy];
    let vz = velocities[iz];
    const phase = phases[i];

    if (mode === 'orbit') {
      const rx = x;
      const rz = z;
      const radius = Math.sqrt(rx * rx + rz * rz) + 0.001;
      const targetRadius = 1.15 + (phase % 1) * 1.45;
      const radialPull = (targetRadius - radius) * 2.2;

      const tangentX = -rz / radius;
      const tangentZ = rx / radius;
      const orbitSpeed = (1.1 + (phase % 0.7)) * chargeBoost;

      vx += (tangentX * orbitSpeed - vx) * clampedDt * 2.8;
      vz += (tangentZ * orbitSpeed - vz) * clampedDt * 2.8;
      vx += (rx / radius) * radialPull * clampedDt;
      vz += (rz / radius) * radialPull * clampedDt;

      const targetY = centerY + Math.sin(elapsed * 1.1 + phase * 6.28) * 0.85;
      vy += (targetY - y) * clampedDt * 2.4;
    } else if (mode === 'repel') {
      const dx = x - pointerWorldX;
      const dy = y - pointerWorldY;
      const dz = z;
      const distSq = dx * dx + dy * dy + dz * dz + 0.08;
      const dist = Math.sqrt(distSq);

      if (dist < 2.1) {
        const push = ((2.1 - dist) / 2.1) * 6.5 * chargeBoost;
        vx += (dx / dist) * push * clampedDt;
        vy += (dy / dist) * push * clampedDt;
        vz += (dz / dist) * push * clampedDt;
      }

      vx += -x * 0.45 * clampedDt;
      vy += (centerY - y) * 0.45 * clampedDt;
      vz += -z * 0.45 * clampedDt;
    } else {
      vx += Math.sin(elapsed * 0.7 + phase * 11.3) * 0.25 * clampedDt;
      vy += (0.18 + Math.cos(elapsed * 0.9 + phase * 7.1) * 0.22) * clampedDt;
      vz += Math.cos(elapsed * 0.6 + phase * 9.7) * 0.25 * clampedDt;
      vx += -x * 0.16 * clampedDt;
      vz += -z * 0.16 * clampedDt;
    }

    const drag = Math.exp(-1.6 * clampedDt);
    vx *= drag;
    vy *= drag;
    vz *= drag;

    x += vx * clampedDt;
    y += vy * clampedDt;
    z += vz * clampedDt;

    if (y > 3.4 || y < 0.08 || x * x + z * z > 12.25) {
      const angle = (phase * 17.3 + elapsed * 0.5) % (Math.PI * 2);
      const r = 0.85 + (phase % 1) * 1.5;
      x = Math.cos(angle) * r;
      z = Math.sin(angle) * r;
      y = mode === 'float' ? 0.15 + (phase % 0.6) : 0.6 + (phase % 1) * 1.9;
      vx *= 0.2;
      vy *= 0.2;
      vz *= 0.2;
    }

    positions[ix] = x;
    positions[iy] = y;
    positions[iz] = z;
    velocities[ix] = vx;
    velocities[iy] = vy;
    velocities[iz] = vz;
  }
}

export interface ConstellationNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  tone: 'primary' | 'accent';
}

export interface ConstellationStepParams {
  nodes: ConstellationNode[];
  width: number;
  height: number;
  mode: ParticleMode;
  dt: number;
  elapsed: number;
  pointerX: number;
  pointerY: number;
  burstImpulse: number;
}

/**
 * Pure deterministic simulation step for 2D constellation particle network overlay.
 */
export function stepConstellationParticles({
  nodes,
  width,
  height,
  mode,
  dt,
  elapsed,
  pointerX,
  pointerY,
  burstImpulse,
}: ConstellationStepParams): void {
  const clampedDt = Math.min(Math.max(dt, 0.001), 0.05);
  const cx = width * 0.5;
  const cy = height * 0.5;

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];

    if (mode === 'orbit') {
      const dx = n.x - cx;
      const dy = n.y - cy;
      const dist = Math.hypot(dx, dy) + 1;
      const targetR = Math.min(width, height) * (0.22 + (n.phase % 0.45));
      const radialPull = (targetR - dist) * 0.35;
      const tx = -dy / dist;
      const ty = dx / dist;
      const speed = 75 + (n.phase % 1) * 65;

      n.vx += (tx * speed - n.vx) * clampedDt * 2.1;
      n.vy += (ty * speed - n.vy) * clampedDt * 2.1;
      n.vx += (dx / dist) * radialPull * clampedDt;
      n.vy += (dy / dist) * radialPull * clampedDt;
    } else if (mode === 'repel') {
      const dx = n.x - pointerX;
      const dy = n.y - pointerY;
      const dist = Math.hypot(dx, dy) + 1;
      if (dist < 220) {
        const push = ((220 - dist) / 220) * 520;
        n.vx += (dx / dist) * push * clampedDt;
        n.vy += (dy / dist) * push * clampedDt;
      }
      n.vx += Math.sin(elapsed * 0.6 + n.phase * 9.1) * 26 * clampedDt;
      n.vy += Math.cos(elapsed * 0.5 + n.phase * 7.3) * 26 * clampedDt;
    } else {
      // float mode: gentle holographic drift
      n.vx += Math.sin(elapsed * 0.45 + n.phase * 12.7) * 22 * clampedDt;
      n.vy += Math.cos(elapsed * 0.4 + n.phase * 8.9) * 18 * clampedDt;
    }

    if (burstImpulse > 0.05) {
      const bx = n.x - cx;
      const by = n.y - cy;
      const bDist = Math.hypot(bx, by) + 1;
      n.vx += (bx / bDist) * burstImpulse * 280 * clampedDt;
      n.vy += (by / bDist) * burstImpulse * 280 * clampedDt;
    }

    const drag = Math.exp(-1.15 * clampedDt);
    n.vx *= drag;
    n.vy *= drag;

    n.x += n.vx * clampedDt;
    n.y += n.vy * clampedDt;

    if (n.x < -30) n.x = width + 25;
    else if (n.x > width + 30) n.x = -25;
    if (n.y < -30) n.y = height + 25;
    else if (n.y > height + 30) n.y = -25;
  }
}
