import { AuraRankInfo, ZONES, ZoneDef, VehicleSpec } from './types';

export const STARTING_NET_WORTH = 1_000_000_000_000;
export const ISLAND_RADIUS = 740;
export const RING_HIGHWAY_RADIUS = 605;

export const SOUTH_BRIDGE_BOUNDS = {
  halfWidth: 11.5,
  startZ: 224,
  endZ: 412,
  peakRise: 13.8,
} as const;

export interface StuntRampDef {
  x: number;
  z: number;
  halfWidth: number;
  length: number;
  maxHeight: number;
  /** Direction vector along which ramp rises from 0 -> maxHeight */
  dirX: number;
  dirZ: number;
}

export const GRAND_PRIX_STUNT_RAMPS: StuntRampDef[] = [
  { x: 400, z: -175, halfWidth: 5.5, length: 24, maxHeight: 5.8, dirX: 1, dirZ: 0 },
  { x: 370, z: -215, halfWidth: 5.5, length: 24, maxHeight: 5.8, dirX: 0, dirZ: -1 },
  { x: 438, z: -212, halfWidth: 5.5, length: 24, maxHeight: 6.2, dirX: -1, dirZ: 0 },
];

export function evaluateSouthBridgeY(z: number): number {
  const span = SOUTH_BRIDGE_BOUNDS.endZ - SOUTH_BRIDGE_BOUNDS.startZ;
  const t = Math.max(0, Math.min(1, (z - SOUTH_BRIDGE_BOUNDS.startZ) / span));
  const base = 0.6 * (1 - t);
  return base + SOUTH_BRIDGE_BOUNDS.peakRise * Math.sin(Math.PI * t);
}

export const RESERVE_BOUNDS = {
  minX: -58,
  maxX: 58,
  minZ: -192,
  maxZ: -56,
  floorY: 1.2,
  ceilingY: 44,
  pedestalZ: -98,
  megaMountainZ: -150,
} as const;

export const CAMERA_PITCH_MIN = -1.12; // ~64 deg looking UP at towering Reserve ceiling, Money Trees & sky
export const CAMERA_PITCH_MAX = 1.05; // ~60 deg looking DOWN from high aerial vantage

export interface AabbCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

export interface BridgeSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  width: number;
}

const AURA_RANKS: Array<{ level: number; title: string; minXp: number }> = [
  { level: 1, title: 'Street Lion', minXp: 0 },
  { level: 2, title: 'Crorepati Bhai', minXp: 250 },
  { level: 3, title: 'Billionaire Boss', minXp: 700 },
  { level: 4, title: 'Trillionaire Maharaja', minXp: 1500 },
  { level: 5, title: 'God of Aura', minXp: 3000 },
];

export function calculateAuraRank(xp: number): AuraRankInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  let currentIdx = 0;
  for (let i = AURA_RANKS.length - 1; i >= 0; i--) {
    if (safeXp >= AURA_RANKS[i].minXp) {
      currentIdx = i;
      break;
    }
  }
  const current = AURA_RANKS[currentIdx];
  const next = AURA_RANKS[currentIdx + 1];
  if (!next) {
    return {
      level: current.level,
      title: current.title,
      minXp: current.minXp,
      nextXp: current.minXp,
      progress: 1,
    };
  }
  const span = Math.max(1, next.minXp - current.minXp);
  const progress = Math.min(1, Math.max(0, (safeXp - current.minXp) / span));
  return {
    level: current.level,
    title: current.title,
    minXp: current.minXp,
    nextXp: next.minXp,
    progress,
  };
}

export function formatNetWorth(amount: number): string {
  const rounded = Math.max(0, Math.round(amount));
  return `$${rounded.toLocaleString('en-US')}`;
}

export function formatCompactWealth(amount: number): string {
  if (amount >= 1e12) return `$${(amount / 1e12).toFixed(2)}T`;
  if (amount >= 1e9) return `$${(amount / 1e9).toFixed(1)}B`;
  if (amount >= 1e6) return `$${(amount / 1e6).toFixed(1)}M`;
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

// Parametric Sky-Bridge path from ground ramp (68, 0, 8) arching to Floating Sky Platform (116, 36, -116)
export const SKY_PLATFORM_CENTER = { x: 116, y: 36, z: -116, radius: 24 };

const BRIDGE_CTRL = [
  { x: 68, y: 0, z: 8 },
  { x: 96, y: 10, z: -14 },
  { x: 128, y: 24, z: -56 },
  { x: 118, y: 36, z: -102 },
];

export function evaluateSkyBridge(t: number): BridgeSample {
  const u = Math.max(0, Math.min(1, t));
  const inv = 1 - u;
  const p0 = BRIDGE_CTRL[0];
  const p1 = BRIDGE_CTRL[1];
  const p2 = BRIDGE_CTRL[2];
  const p3 = BRIDGE_CTRL[3];

  const b0 = inv * inv * inv;
  const b1 = 3 * inv * inv * u;
  const b2 = 3 * inv * u * u;
  const b3 = u * u * u;

  const x = b0 * p0.x + b1 * p1.x + b2 * p2.x + b3 * p3.x;
  const y = b0 * p0.y + b1 * p1.y + b2 * p2.y + b3 * p3.y;
  const z = b0 * p0.z + b1 * p1.z + b2 * p2.z + b3 * p3.z;

  // Derivative for tangent
  const dx =
    3 * inv * inv * (p1.x - p0.x) +
    6 * inv * u * (p2.x - p1.x) +
    3 * u * u * (p3.x - p2.x);
  const dz =
    3 * inv * inv * (p1.z - p0.z) +
    6 * inv * u * (p2.z - p1.z) +
    3 * u * u * (p3.z - p2.z);
  const len = Math.hypot(dx, dz) || 1;

  return {
    x,
    y,
    z,
    tx: dx / len,
    tz: dz / len,
    width: 12.5,
  };
}

// Precompute bridge samples for fast ground height queries
export const SKY_BRIDGE_SAMPLES: BridgeSample[] = Array.from({ length: 49 }, (_, i) =>
  evaluateSkyBridge(i / 48)
);

/**
 * Computes ground / drivable deck height at world (x, z), considering currentY so
 * ground beneath the elevated sky-bridge remains drivable while players on the bridge stay on the deck.
 */
export function getGroundHeightAt(x: number, z: number, currentY = 0): number {
  // 1. Floating Sky-Platform check
  const dxP = x - SKY_PLATFORM_CENTER.x;
  const dzP = z - SKY_PLATFORM_CENTER.z;
  const distP = Math.hypot(dxP, dzP);
  if (distP <= SKY_PLATFORM_CENTER.radius + 1.5 && currentY >= SKY_PLATFORM_CENTER.y - 6) {
    return SKY_PLATFORM_CENTER.y;
  }

  // 2. Floating Dollar Sky-Bridge ramp & arch check
  let bestDistSq = Infinity;
  let bestY = 0;
  for (let i = 0; i < SKY_BRIDGE_SAMPLES.length; i++) {
    const s = SKY_BRIDGE_SAMPLES[i];
    const dx = x - s.x;
    const dz = z - s.z;
    const dSq = dx * dx + dz * dz;
    const halfW = s.width * 0.62;
    if (dSq < halfW * halfW && dSq < bestDistSq) {
      // Only snap to elevated deck if player is near its elevation (or on the ground ramp entry)
      if (s.y <= 3.5 || Math.abs(currentY - s.y) < 7.5 || currentY > s.y - 2) {
        bestDistSq = dSq;
        bestY = s.y;
      }
    }
  }
  if (bestDistSq < Infinity) {
    return bestY;
  }

  // 3. Palace front grand steps (z from -4 to -14, x in [-9, 9]) & Colossal Sheru Bhai Reserve floor (1.2m)
  if (
    Math.abs(x) <= Math.abs(RESERVE_BOUNDS.maxX) &&
    z <= RESERVE_BOUNDS.maxZ &&
    z >= RESERVE_BOUNDS.minZ
  ) {
    return RESERVE_BOUNDS.floorY;
  }
  if (Math.abs(x) <= 27 && z <= -14 && z >= -56) {
    return 1.2;
  }
  if (Math.abs(x) <= 10 && z < -4 && z > -14) {
    const t = (-4 - z) / 10;
    return 1.2 * Math.max(0, Math.min(1, t));
  }

  // 4. Pier over Golden Coin Harbor (x in [-11, 11], z in [138, 224])
  if (Math.abs(x) <= 12 && z >= 138 && z <= 224) {
    return 0.6;
  }

  // 4b. Southern Golden Cable-Stayed Suspension Bridge (z in [224, 412])
  if (
    Math.abs(x) <= SOUTH_BRIDGE_BOUNDS.halfWidth + 0.8 &&
    z > SOUTH_BRIDGE_BOUNDS.startZ &&
    z <= SOUTH_BRIDGE_BOUNDS.endZ
  ) {
    return evaluateSouthBridgeY(z);
  }

  // 4c. Sheru Grand Prix Infield Golden Mega-Stunt Ramps
  for (let i = 0; i < GRAND_PRIX_STUNT_RAMPS.length; i++) {
    const r = GRAND_PRIX_STUNT_RAMPS[i];
    const relX = x - r.x;
    const relZ = z - r.z;
    const along = relX * r.dirX + relZ * r.dirZ;
    const across = Math.abs(-relX * r.dirZ + relZ * r.dirX);
    const halfLen = r.length * 0.5;
    if (across <= r.halfWidth && along >= -halfLen && along <= halfLen) {
      const frac = (along + halfLen) / r.length;
      return r.maxHeight * frac;
    }
  }

  // 5. Island perimeter shoreline drop into Golden Coin Sea
  const distFromCenter = Math.hypot(x, z);
  if (distFromCenter > ISLAND_RADIUS) {
    const t = Math.min(1, (distFromCenter - ISLAND_RADIUS) / 40);
    return -1.4 * t;
  }

  return 0;
}

/**
 * Static world wall colliders that leave Palace front doors (x in [-6.5, 6.5]),
 * Vault door corridor (when open), and Showroom doors completely walkable/drivable.
 */
export function buildWorldColliders(vaultDoorOpenAmount: number): AabbCollider[] {
  const list: AabbCollider[] = [
    // Palace front facade left & right of open central doorway (x in [-6.5, 6.5] is open!)
    { minX: -28, maxX: -6.8, minZ: -16.5, maxZ: -13.5 },
    { minX: 6.8, maxX: 28, minZ: -16.5, maxZ: -13.5 },
    // Palace side walls
    { minX: -28.5, maxX: -25.8, minZ: -56, maxZ: -13.5 },
    { minX: 25.8, maxX: 28.5, minZ: -56, maxZ: -13.5 },
    // Palace rear wall left & right of Vault Door (x in [-5.5, 5.5] is the Vault passage)
    { minX: -28, maxX: -5.8, minZ: -57.5, maxZ: -54.5 },
    { minX: 5.8, maxX: 28, minZ: -57.5, maxZ: -54.5 },

    // Colossal Sheru Bhai Reserve outer fortress walls (116m wide x 136m deep: x in [-58, 58], z in [-192, -56])
    { minX: -59.5, maxX: -56.5, minZ: -193, maxZ: -55 },
    { minX: 56.5, maxX: 59.5, minZ: -193, maxZ: -55 },
    { minX: -59.5, maxX: 59.5, minZ: -193.5, maxZ: -190.5 },
    // Reserve front wing walls extending outward from Palace rear corners
    { minX: -59.5, maxX: -26.5, minZ: -57.5, maxZ: -54.5 },
    { minX: 26.5, maxX: 59.5, minZ: -57.5, maxZ: -54.5 },

    // Waterfall cliff rock mass behind pool
    { minX: -145, maxX: -120, minZ: -74, maxZ: -38 },

    // Showroom outer walls (front +X side open at z in [68, 88])
    { minX: -112, maxX: -109, minZ: 56, maxZ: 142 },
    { minX: -112, maxX: -64, minZ: 54, maxZ: 57 },
    { minX: -112, maxX: -64, minZ: 140, maxZ: 143 },

    // Dollar Canyon north & south cash-wall cliffs (wide 24m highway through z in [70, 94])
    { minX: 58, maxX: 122, minZ: 46, maxZ: 64 },
    { minX: 58, maxX: 122, minZ: 100, maxZ: 118 },

    // Outer District Hero Structures (leaving all boulevards, Ring Expressway & tracks 100% open!)
    // Burj Sheru Mega-Tower structural core (z in [-460, -414], wide plaza open in front at z=-348)
    { minX: -24, maxX: 24, minZ: -460, maxZ: -414 },
    // Great 24K Gold Pyramid core (far NW desert, centered at (-410, -230))
    { minX: -450, maxX: -370, minZ: -270, maxZ: -190 },
    // Royale Gold Casino main palace hull (far SW strip, centered at (-425, 295))
    { minX: -456, maxX: -394, minZ: 268, maxZ: 322 },
  ];

  // When Vault Door is mostly closed, block the doorway cleanly
  if (vaultDoorOpenAmount < 0.6) {
    list.push({ minX: -5.8, maxX: 5.8, minZ: -57.2, maxZ: -54.8 });
  }

  return list;
}

export function resolveCircleAabbCollisions(
  x: number,
  z: number,
  y: number,
  radius: number,
  colliders: AabbCollider[]
): { x: number; z: number; hit: boolean } {
  let outX = x;
  let outZ = z;
  let hit = false;

  // Skip ground-level building colliders when flying high in the Private Jet or on Sky-Platform
  if (y > 14) {
    return { x: outX, z: outZ, hit: false };
  }

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const closestX = Math.max(c.minX, Math.min(outX, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(outZ, c.maxZ));
    const dx = outX - closestX;
    const dz = outZ - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      hit = true;
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        outX += (dx / dist) * push;
        outZ += (dz / dist) * push;
      } else {
        // Push out along nearest edge
        const toMinX = Math.abs(outX - c.minX);
        const toMaxX = Math.abs(c.maxX - outX);
        const toMinZ = Math.abs(outZ - c.minZ);
        const toMaxZ = Math.abs(c.maxZ - outZ);
        const m = Math.min(toMinX, toMaxX, toMinZ, toMaxZ);
        if (m === toMinX) outX = c.minX - radius;
        else if (m === toMaxX) outX = c.maxX + radius;
        else if (m === toMinZ) outZ = c.minZ - radius;
        else outZ = c.maxZ + radius;
      }
    }
  }

  // Keep land actors on island + pier (allow open ocean only when flying)
  const onPier = Math.abs(outX) <= 11.5 && outZ >= 135 && outZ <= 224;
  if (!onPier) {
    const distCenter = Math.hypot(outX, outZ);
    const maxLandRadius = ISLAND_RADIUS - 3;
    if (distCenter > maxLandRadius) {
      const scale = maxLandRadius / distCenter;
      outX *= scale;
      outZ *= scale;
      hit = true;
    }
  }

  return { x: outX, z: outZ, hit };
}

export function computeVaultDoorTarget(playerX: number, playerZ: number): number {
  const dist = Math.hypot(playerX - 0, playerZ - -56);
  return dist < 13 ? 1 : 0;
}

export function computePalaceDoorTarget(playerX: number, playerZ: number): number {
  const dist = Math.hypot(playerX - 0, playerZ - -14.4);
  return dist < 15.5 ? 1 : 0;
}

export function detectCurrentZone(x: number, z: number): ZoneDef {
  if (
    Math.abs(x) <= RESERVE_BOUNDS.maxX + 2 &&
    z <= RESERVE_BOUNDS.maxZ &&
    z >= RESERVE_BOUNDS.minZ - 4
  ) {
    return ZONES[1]; // Colossal Sheru Bhai Reserve
  }
  if (Math.abs(x) <= 34 && z <= 32 && z >= -56) {
    return ZONES[0]; // Palace
  }
  let closest = ZONES[0];
  let bestDist = Infinity;
  for (let i = 0; i < ZONES.length; i++) {
    const zDef = ZONES[i];
    const d = Math.hypot(x - zDef.x, z - zDef.z);
    if (d < bestDist) {
      bestDist = d;
      closest = zDef;
    }
  }
  return closest;
}

export interface VehiclePhysicsState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  vx: number;
  vz: number;
  steerAngle: number;
  bodyRoll: number;
  bodyPitch: number;
  nitroCharge: number;
  isDrifting: boolean;
  nitroActive: boolean;
}

export interface VehicleInput {
  throttle: number; // -1..1
  steer: number; // -1..1 (positive = left)
  handbrake: boolean;
  nitro: boolean;
}

export function stepVehiclePhysics(
  state: VehiclePhysicsState,
  input: VehicleInput,
  spec: VehicleSpec,
  dt: number
): VehiclePhysicsState {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  let { x, y, z, yaw, speed, vx, vz, steerAngle, bodyRoll, bodyPitch, nitroCharge } = state;

  const nitroActive = input.nitro && nitroCharge > 2 && input.throttle > 0.1;
  if (nitroActive) {
    nitroCharge = Math.max(0, nitroCharge - 28 * clampedDt);
  } else {
    nitroCharge = Math.min(100, nitroCharge + 11 * clampedDt);
  }

  const maxSpeed = spec.topSpeed * (nitroActive ? spec.nitroMultiplier : 1);
  const accelForce = spec.accel * (nitroActive ? 1.55 : 1);

  if (input.throttle > 0.05) {
    speed += accelForce * input.throttle * clampedDt;
  } else if (input.throttle < -0.05) {
    if (speed > 2) {
      speed -= spec.accel * 1.9 * clampedDt;
    } else {
      speed += spec.accel * 0.65 * input.throttle * clampedDt;
    }
  } else {
    // Natural rolling drag
    const drag = Math.exp(-2.2 * clampedDt);
    speed *= drag;
    if (Math.abs(speed) < 0.08) speed = 0;
  }

  const isDrifting = input.handbrake && Math.abs(speed) > 9 && Math.abs(input.steer) > 0.15;
  if (input.handbrake) {
    speed *= Math.exp(-(isDrifting ? 0.65 : 3.2) * clampedDt);
  }

  speed = Math.max(-spec.topSpeed * 0.35, Math.min(maxSpeed, speed));

  // Steering responsiveness scales cleanly with speed
  const speedRatio = Math.min(1, Math.abs(speed) / 14);
  const steerDir = speed >= -0.1 ? 1 : -1;
  const turnRate = spec.handling * (isDrifting ? 1.38 : 1.0) * speedRatio;
  yaw += input.steer * turnRate * steerDir * clampedDt;

  const targetSteerAngle = input.steer * 0.52;
  steerAngle += (targetSteerAngle - steerAngle) * (1 - Math.exp(-12 * clampedDt));

  // Forward vector (yaw = 0 faces +Z)
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const targetVx = fx * speed;
  const targetVz = fz * speed;

  // Lateral grip blending creates authentic arcade drift slip
  const gripLambda = isDrifting ? 3.2 : 11.5;
  const blend = 1 - Math.exp(-gripLambda * clampedDt);
  vx += (targetVx - vx) * blend;
  vz += (targetVz - vz) * blend;

  x += vx * clampedDt;
  z += vz * clampedDt;

  const groundY = getGroundHeightAt(x, z, y);
  y += (groundY - y) * (1 - Math.exp(-14 * clampedDt));

  const targetRoll = -input.steer * Math.min(1, Math.abs(speed) / 28) * (isDrifting ? 0.14 : 0.08);
  const targetPitch = (nitroActive ? -0.055 : input.throttle > 0.1 ? -0.025 : input.throttle < -0.1 ? 0.035 : 0);
  bodyRoll += (targetRoll - bodyRoll) * (1 - Math.exp(-9 * clampedDt));
  bodyPitch += (targetPitch - bodyPitch) * (1 - Math.exp(-8 * clampedDt));

  return {
    x,
    y,
    z,
    yaw,
    speed,
    vx,
    vz,
    steerAngle,
    bodyRoll,
    bodyPitch,
    nitroCharge,
    isDrifting,
    nitroActive,
  };
}

export interface JetFlightState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  nitroCharge: number;
  airborne: boolean;
}

export function stepJetPhysics(
  state: JetFlightState,
  input: { throttle: number; steer: number; ascend: boolean; descend: boolean; boost: boolean },
  dt: number
): JetFlightState {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  let { x, y, z, yaw, pitch, roll, speed, nitroCharge } = state;

  const boosting = input.boost && nitroCharge > 2;
  if (boosting) {
    nitroCharge = Math.max(0, nitroCharge - 20 * clampedDt);
  } else {
    nitroCharge = Math.min(100, nitroCharge + 10 * clampedDt);
  }

  const maxSpeed = boosting ? 105 : 74;
  if (input.throttle > 0.05) {
    speed = Math.min(maxSpeed, speed + (boosting ? 48 : 30) * input.throttle * clampedDt);
  } else if (input.throttle < -0.05) {
    speed = Math.max(0, speed + 32 * input.throttle * clampedDt);
  } else {
    // Cruise drag in air, rolling stop on runway
    if (y > 2) {
      speed = Math.max(24, speed * Math.exp(-0.25 * clampedDt));
    } else {
      speed *= Math.exp(-1.5 * clampedDt);
      if (speed < 0.2) speed = 0;
    }
  }

  const airborne = y > 1.2 || speed > 22;
  const turnSpeed = airborne ? 1.15 : 1.5;
  yaw += input.steer * turnSpeed * Math.min(1, speed / 12) * clampedDt;

  let targetPitch = 0;
  if (airborne && input.ascend) targetPitch = 0.38;
  else if (airborne && input.descend) targetPitch = -0.34;
  else if (airborne && speed > 30 && y < 6 && input.throttle > 0.2) targetPitch = 0.2;

  pitch += (targetPitch - pitch) * (1 - Math.exp(-5 * clampedDt));
  const targetRoll = airborne ? -input.steer * 0.52 : 0;
  roll += (targetRoll - roll) * (1 - Math.exp(-6 * clampedDt));

  const cosPitch = Math.cos(pitch);
  const vx = Math.sin(yaw) * cosPitch * speed;
  const vy = Math.sin(pitch) * speed;
  const vz = Math.cos(yaw) * cosPitch * speed;

  x += vx * clampedDt;
  y += vy * clampedDt;
  z += vz * clampedDt;

  const floorY = Math.max(0, getGroundHeightAt(x, z, y));
  if (y < floorY) {
    y = floorY;
    pitch = Math.max(0, pitch);
  }
  if (y > 240) y = 240;

  // Keep inside extended mega-empire airspace (radius 1150m)
  const dist = Math.hypot(x, z);
  if (dist > 1150) {
    const s = 1150 / dist;
    x *= s;
    z *= s;
  }

  return {
    x,
    y,
    z,
    yaw,
    pitch,
    roll,
    speed,
    nitroCharge,
    airborne: y > floorY + 0.8,
  };
}

export interface FallingTreeBillState {
  originX: number;
  originZ: number;
  canopyY: number;
  groundY: number;
  radialOffset: number;
  angle: number;
  y: number;
  fallSpeed: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  spinSpeed: number;
  billScale: number;
}

export interface FallingBillTransform {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
}

/**
 * Steps a single fluttering $100 bill falling continuously from a Money Tree canopy
 * down to the cash mound below, with aerodynamic glide sway, banking, and seamless respawn.
 */
export function stepFallingTreeBill(
  bill: FallingTreeBillState,
  dt: number,
  elapsed: number
): FallingBillTransform {
  const safeDt = Math.min(Math.max(dt, 0), 0.1);
  const t = elapsed * bill.swayFreq + bill.phase;

  // Aerodynamic paper flutter: slows slightly when horizontal, glides faster when banked
  const flutterMod = 0.76 + 0.34 * Math.abs(Math.sin(t));
  bill.y -= bill.fallSpeed * flutterMod * safeDt;

  if (bill.y <= bill.groundY) {
    // Respawn seamlessly inside the upper hanging canopy fringe at a rotated angle
    bill.y = bill.canopyY;
    bill.angle = (bill.angle + 2.39996) % (Math.PI * 2);
  }

  const totalDrop = Math.max(0.5, bill.canopyY - bill.groundY);
  const progress = Math.max(0, Math.min(1, (bill.canopyY - bill.y) / totalDrop));

  // Pendulum side-to-side leaf flutter + subtle outward spiral drift
  const sway = Math.sin(t) * bill.swayAmp;
  const crossSway = Math.cos(t * 0.78) * (bill.swayAmp * 0.65);
  const driftRadius = bill.radialOffset * (0.85 + progress * 0.52);
  const spiralAngle = bill.angle + progress * 0.55;

  const x = bill.originX + Math.cos(spiralAngle) * driftRadius + sway;
  const z = bill.originZ + Math.sin(spiralAngle) * driftRadius + crossSway;

  // Smooth fade-in detaching from canopy & settle-fade as bill lands on the cash hill
  let fadeScale = 1;
  if (progress < 0.1) {
    fadeScale = progress / 0.1;
  } else if (progress > 0.9) {
    fadeScale = (1 - progress) / 0.1;
  }

  return {
    x,
    y: bill.y,
    z,
    rotX: Math.sin(t * 1.15) * 0.68 + 0.25,
    rotY: elapsed * bill.spinSpeed + bill.phase,
    rotZ: Math.cos(t) * 0.78,
    scale: bill.billScale * Math.max(0.05, fadeScale),
  };
}

export interface CameraPoseResult {
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
}

export function clampCameraPitch(pitch: number): number {
  return Math.max(CAMERA_PITCH_MIN, Math.min(CAMERA_PITCH_MAX, pitch));
}

/**
 * Computes a smooth, floor-safe 3rd-person camera pose that supports BOTH:
 * - Positive pitch (0 .. +1.05 rad): orbiting overhead looking down
 * - Negative pitch (-1.12 .. 0 rad): heroic low-angle free-look tilting HIGH UPWARD
 *   toward towering Reserve ceilings, 8-story cash canyons, Palace domes, Money Trees & sky!
 */
export function computeThirdPersonCameraPose(params: {
  focusX: number;
  focusY: number;
  focusZ: number;
  totalYaw: number;
  pitch: number;
  baseDist: number;
  heightOffset: number;
  lookAtHeight: number;
}): CameraPoseResult {
  const { focusX, focusY, focusZ, totalYaw, baseDist, heightOffset, lookAtHeight } = params;
  const pitch = clampCameraPitch(params.pitch);
  const forwardX = Math.sin(totalYaw);
  const forwardZ = Math.cos(totalYaw);

  if (pitch >= 0) {
    const horizDist = Math.cos(pitch) * baseDist;
    const camX = focusX - forwardX * horizDist;
    const camZ = focusZ - forwardZ * horizDist;
    const camY = Math.max(focusY + 0.75, focusY + heightOffset + Math.sin(pitch) * baseDist * 0.65);
    return {
      camX,
      camY,
      camZ,
      lookX: focusX,
      lookY: focusY + lookAtHeight,
      lookZ: focusZ,
    };
  }

  // Negative pitch: smooth skyward / upward-looking free-look without ground clipping!
  const upAngle = -pitch; // 0 .. 1.12 rad
  const dropFactor = Math.min(1, upAngle / 0.62);
  const lowAngleHeight = Math.min(heightOffset, Math.max(0.92, lookAtHeight * 0.64));
  const camY = Math.max(focusY + 0.65, focusY + heightOffset - dropFactor * (heightOffset - lowAngleHeight));
  const effDist = baseDist * (1 - 0.18 * Math.sin(upAngle));
  const camX = focusX - forwardX * effDist;
  const camZ = focusZ - forwardZ * effDist;

  // Project look target forward & upward along the skyward view ray (C0-continuous at pitch = 0)
  const lookSpan = Math.max(8.5, effDist * 1.55);
  const forwardReach = lookSpan * 0.65 * Math.sin(upAngle);
  const lookX = focusX + forwardX * forwardReach;
  const lookZ = focusZ + forwardZ * forwardReach;
  const lookY = focusY + lookAtHeight + Math.tan(Math.min(upAngle, 1.12)) * lookSpan;

  return {
    camX,
    camY,
    camZ,
    lookX,
    lookY,
    lookZ,
  };
}

export interface SkyJetOrbitPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
}

/**
 * Computes the panoramic elliptical flight pose for Sheru Bhai's sky-circling
 * Gulfstream-class luxury Private Jet ("Sheru Air One") with exact velocity-tangent
 * heading, climb/descent pitch, and centripetal inward banking roll.
 */
export function evaluateSkyJetOrbit(elapsed: number): SkyJetOrbitPose {
  const omega = 0.21;
  const theta = elapsed * omega - 1.92;
  const cx = 16;
  const cz = 42;
  const rx = 98;
  const rz = 58;

  const x = cx + Math.cos(theta) * rx;
  const z = cz + Math.sin(theta) * rz;
  const y = 44.5 + Math.sin(theta * 2) * 3.6;

  // Analytical velocity vector (d/dt)
  const vx = -Math.sin(theta) * rx * omega;
  const vz = Math.cos(theta) * rz * omega;
  const vy = Math.cos(theta * 2) * 3.6 * 2 * omega;
  const horizSpeed = Math.max(0.001, Math.hypot(vx, vz));

  // Analytical horizontal acceleration for realistic centripetal banking into turns
  const ax = -Math.cos(theta) * rx * omega * omega;
  const az = -Math.sin(theta) * rz * omega * omega;
  const signedCurvature = (vx * az - vz * ax) / (horizSpeed * horizSpeed * horizSpeed);

  const yaw = Math.atan2(vx, vz);
  const pitch = -Math.atan2(vy, horizSpeed);
  // Bank smoothly into the inside of the turn (clamped to realistic executive jet bank <= 28 deg)
  const roll = Math.max(-0.48, Math.min(0.48, -signedCurvature * 24.0));

  return {
    x,
    y,
    z,
    yaw,
    pitch,
    roll,
    speed: Math.hypot(horizSpeed, vy),
  };
}

export type SheruGlbClipKey = 'idle' | 'walk' | 'run' | 'wave' | 'jump';

const SHERU_GLB_CLIP_KEYS: readonly SheruGlbClipKey[] = [
  'idle',
  'walk',
  'run',
  'wave',
  'jump',
];

/**
 * Matches embedded GLB animation clip names (Idle, Walk, Run, Wave, Jump)
 * case-insensitively, preferring exact trimmed matches before substring fallbacks.
 */
export function resolveSheruGlbClipIndices(
  clipNames: readonly string[]
): Partial<Record<SheruGlbClipKey, number>> {
  const normalized = clipNames.map((n) => n.trim().toLowerCase());
  const result: Partial<Record<SheruGlbClipKey, number>> = {};

  for (const key of SHERU_GLB_CLIP_KEYS) {
    const exactIdx = normalized.findIndex((n) => n === key);
    if (exactIdx !== -1) {
      result[key] = exactIdx;
      continue;
    }
    const partialIdx = normalized.findIndex((n) => n.includes(key));
    if (partialIdx !== -1) {
      result[key] = partialIdx;
    }
  }

  return result;
}

/**
 * Maps Sheru Bhai's locomotion & action state to the corresponding GLB animation clip:
 * Idle when still, Walk when moving, Run when sprinting/auto-run, Jump on jump, Wave on Cash-Rain/Flex.
 */
export function selectSheruGlbClipKey(
  animState: 'idle' | 'walk' | 'sprint' | 'jump' | 'flex' | 'cashSpray' | 'driving'
): SheruGlbClipKey {
  switch (animState) {
    case 'walk':
      return 'walk';
    case 'sprint':
      return 'run';
    case 'jump':
      return 'jump';
    case 'flex':
    case 'cashSpray':
      return 'wave';
    case 'idle':
    case 'driving':
    default:
      return 'idle';
  }
}



