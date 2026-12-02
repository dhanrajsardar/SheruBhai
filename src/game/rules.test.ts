import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAuraRank,
  formatNetWorth,
  formatCompactWealth,
  evaluateSkyBridge,
  getGroundHeightAt,
  buildWorldColliders,
  resolveCircleAabbCollisions,
  computeVaultDoorTarget,
  computePalaceDoorTarget,
  detectCurrentZone,
  stepVehiclePhysics,
  stepJetPhysics,
  stepFallingTreeBill,
  computeThirdPersonCameraPose,
  evaluateSkyJetOrbit,
  SKY_PLATFORM_CENTER,
  ISLAND_RADIUS,
  RING_HIGHWAY_RADIUS,
  SOUTH_BRIDGE_BOUNDS,
  GRAND_PRIX_STUNT_RAMPS,
  evaluateSouthBridgeY,
  resolveSheruGlbClipIndices,
  selectSheruGlbClipKey,
} from './rules';
import { VEHICLE_SPECS } from './types';
import { isValidGlbBuffer } from './models/sheruGlbStore';

test('calculateAuraRank progresses across all 5 boss tiers', () => {
  assert.equal(calculateAuraRank(0).level, 1);
  assert.equal(calculateAuraRank(0).title, 'Street Lion');
  assert.equal(calculateAuraRank(300).level, 2);
  assert.equal(calculateAuraRank(300).title, 'Crorepati Bhai');
  assert.equal(calculateAuraRank(800).level, 3);
  assert.equal(calculateAuraRank(1600).level, 4);
  const maxRank = calculateAuraRank(4500);
  assert.equal(maxRank.level, 5);
  assert.equal(maxRank.title, 'God of Aura');
  assert.equal(maxRank.progress, 1);
});

test('wealth formatting renders trillion-dollar amounts cleanly', () => {
  assert.equal(formatNetWorth(1_000_000_000_000), '$1,000,000,000,000');
  assert.equal(formatCompactWealth(1_250_000_000_000), '$1.25T');
  assert.equal(formatCompactWealth(50_000_000_000), '$50.0B');
});

test('sky-bridge elevation rises smoothly to floating sky platform', () => {
  const start = evaluateSkyBridge(0);
  const mid = evaluateSkyBridge(0.5);
  const end = evaluateSkyBridge(1);
  assert.equal(start.y, 0);
  assert.ok(mid.y > 10 && mid.y < 30);
  assert.equal(Math.round(end.y), SKY_PLATFORM_CENTER.y);

  const deckHeight = getGroundHeightAt(mid.x, mid.z, mid.y);
  assert.ok(Math.abs(deckHeight - mid.y) < 1.2);
  const platformHeight = getGroundHeightAt(
    SKY_PLATFORM_CENTER.x,
    SKY_PLATFORM_CENTER.z,
    SKY_PLATFORM_CENTER.y
  );
  assert.equal(platformHeight, SKY_PLATFORM_CENTER.y);
});

test('palace doorway and open vault door remain seamlessly walkable', () => {
  const closedColliders = buildWorldColliders(0);
  // Central Palace front entrance x=0, z=-15 should NOT collide
  const palaceDoor = resolveCircleAabbCollisions(0, -15, 1.2, 0.6, closedColliders);
  assert.equal(palaceDoor.hit, false);

  // Closed vault door at z=-56 blocks passage
  const closedVault = resolveCircleAabbCollisions(0, -56, 1.2, 0.6, closedColliders);
  assert.equal(closedVault.hit, true);

  // Open vault door allows seamless walk-in
  const openColliders = buildWorldColliders(1);
  const openVault = resolveCircleAabbCollisions(0, -56, 1.2, 0.6, openColliders);
  assert.equal(openVault.hit, false);
  assert.equal(computeVaultDoorTarget(0, -50), 1);
  assert.equal(computeVaultDoorTarget(0, 10), 0);

  // Grand Palace double doors stay closed at forecourt spawn (0, 18) and swing open on approach/exit
  assert.equal(computePalaceDoorTarget(0, 18), 0);
  assert.equal(computePalaceDoorTarget(0, -6), 1);
  assert.equal(computePalaceDoorTarget(0, -22), 1);
});

test('detectCurrentZone identifies vault and palace accurately', () => {
  assert.equal(detectCurrentZone(0, -80).id, 'vault');
  assert.equal(detectCurrentZone(0, 18).id, 'palace');
  assert.equal(detectCurrentZone(0, 180).id, 'harbor');
});

test('vehicle physics accelerates, drifts, and uses nitro boost', () => {
  let car = {
    x: 0,
    y: 0,
    z: 20,
    yaw: 0,
    speed: 0,
    vx: 0,
    vz: 0,
    steerAngle: 0,
    bodyRoll: 0,
    bodyPitch: 0,
    nitroCharge: 100,
    isDrifting: false,
    nitroActive: false,
  };
  const spec = VEHICLE_SPECS.veneno;
  for (let i = 0; i < 40; i++) {
    car = stepVehiclePhysics(car, { throttle: 1, steer: 0, handbrake: false, nitro: true }, spec, 0.03);
  }
  assert.ok(car.speed > 35, 'Hypercar should accelerate strongly with nitro');
  assert.ok(car.nitroCharge < 100, 'Nitro should consume charge');
  assert.ok(car.z > 30, 'Car should move forward along +Z');

  // Handbrake drift with steering
  car = stepVehiclePhysics(car, { throttle: 1, steer: 1, handbrake: true, nitro: false }, spec, 0.03);
  assert.equal(car.isDrifting, true);
});

test('private jet takes off cleanly and climbs when ascending', () => {
  let jet = {
    x: 168,
    y: 0,
    z: 96,
    yaw: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    nitroCharge: 100,
    airborne: false,
  };
  for (let i = 0; i < 60; i++) {
    jet = stepJetPhysics(
      jet,
      { throttle: 1, steer: 0, ascend: true, descend: false, boost: true },
      0.04
    );
  }
  assert.equal(jet.airborne, true);
  assert.ok(jet.y > 10, 'Jet should climb smoothly');
  assert.ok(jet.speed > 50, 'Jet should achieve flight speed');
});

test('money tree falling dollar bills flutter continuously and respawn cleanly', () => {
  const bill = {
    originX: -26,
    originZ: 26,
    canopyY: 9.2,
    groundY: 0.35,
    radialOffset: 3.1,
    angle: 0.5,
    y: 4.5,
    fallSpeed: 2.2,
    swayAmp: 0.9,
    swayFreq: 2.1,
    phase: 1.2,
    spinSpeed: 1.1,
    billScale: 1.0,
  };

  let elapsed = 0;
  let respawned = false;
  let prevY = bill.y;
  for (let i = 0; i < 180; i++) {
    elapsed += 0.04;
    const tr = stepFallingTreeBill(bill, 0.04, elapsed);
    assert.ok(Number.isFinite(tr.x) && Number.isFinite(tr.y) && Number.isFinite(tr.z));
    assert.ok(tr.y >= bill.groundY && tr.y <= bill.canopyY);
    assert.ok(Math.hypot(tr.x - bill.originX, tr.z - bill.originZ) < 8);
    if (tr.y > prevY + 3) {
      respawned = true;
    }
    prevY = tr.y;
  }
  assert.equal(respawned, true, 'Falling $100 bill should cycle continuously back to canopy');
});

test('colossal Sheru Bhai Reserve floor, zone detection, and outer walls span 116x136m', () => {
  assert.equal(detectCurrentZone(0, -150).id, 'vault');
  assert.equal(detectCurrentZone(-48, -170).id, 'vault');
  assert.equal(detectCurrentZone(48, -170).id, 'vault');
  assert.equal(getGroundHeightAt(0, -150, 1.2), 1.2);
  assert.equal(getGroundHeightAt(-48, -170, 1.2), 1.2);

  const openColliders = buildWorldColliders(1);
  // Wide interior promenade and deep side galleries must remain walkable
  assert.equal(resolveCircleAabbCollisions(0, -150, 1.2, 0.6, openColliders).hit, false);
  assert.equal(resolveCircleAabbCollisions(-45, -130, 1.2, 0.6, openColliders).hit, false);
  // Outer fortress perimeter at x=±58 and z=-192 must contain player cleanly
  assert.equal(resolveCircleAabbCollisions(-58, -130, 1.2, 0.6, openColliders).hit, true);
  assert.equal(resolveCircleAabbCollisions(0, -192, 1.2, 0.6, openColliders).hit, true);
});

test('third-person camera supports looking high upward without clipping floor', () => {
  const level = computeThirdPersonCameraPose({
    focusX: 0,
    focusY: 1.2,
    focusZ: -80,
    totalYaw: Math.PI,
    pitch: 0,
    baseDist: 6.4,
    heightOffset: 2.35,
    lookAtHeight: 1.45,
  });
  const lookUp = computeThirdPersonCameraPose({
    focusX: 0,
    focusY: 1.2,
    focusZ: -80,
    totalYaw: Math.PI,
    pitch: -0.95,
    baseDist: 6.4,
    heightOffset: 2.35,
    lookAtHeight: 1.45,
  });
  const lookDown = computeThirdPersonCameraPose({
    focusX: 0,
    focusY: 1.2,
    focusZ: -80,
    totalYaw: Math.PI,
    pitch: 0.75,
    baseDist: 6.4,
    heightOffset: 2.35,
    lookAtHeight: 1.45,
  });

  // Floor safety when looking upward
  assert.ok(lookUp.camY >= 1.2 + 0.65, 'Upward-looking camera must stay cleanly above floor');
  // Look target rises dramatically above camera eye level so user can gaze up at ceiling & sky
  assert.ok(lookUp.lookY > lookUp.camY + 8, 'Upward look target must tilt steeply skyward');
  // Continuity near horizon
  assert.ok(Math.abs(level.lookY - (1.2 + 1.45)) < 0.01);
  // Looking down raises camera cleanly above player
  assert.ok(lookDown.camY > level.camY + 1.5);
});

test('sky private jet orbit flies smoothly above landmarks with accurate tangent heading', () => {
  const p0 = evaluateSkyJetOrbit(0);
  const p1 = evaluateSkyJetOrbit(0.05);
  assert.ok(p0.y >= 38 && p0.y <= 52, 'Sky jet altitude should stay cleanly above Palace domes');
  assert.ok(p0.speed > 10, 'Sky jet should maintain brisk cruising speed');
  assert.ok(Math.abs(p0.roll) > 0.05 && Math.abs(p0.roll) <= 0.5, 'Sky jet should bank realistically');

  // Verify yaw points along actual motion vector (dx, dz)
  const dx = p1.x - p0.x;
  const dz = p1.z - p0.z;
  const len = Math.hypot(dx, dz);
  const dot = (dx / len) * Math.sin(p0.yaw) + (dz / len) * Math.cos(p0.yaw);
  assert.ok(dot > 0.99, 'Sky jet nose yaw must align precisely with flight velocity tangent');
});

test('expanded 1.4km mega-empire world detects all 6 new outer districts and preserves open expressways', () => {
  assert.ok(ISLAND_RADIUS >= 740, 'Mega-Empire island radius should be at least 740m (~1.5km wide)');
  assert.equal(RING_HIGHWAY_RADIUS, 605);

  // Verify all 6 brand-new outer districts detect accurately
  assert.equal(detectCurrentZone(0, -348).id, 'downtown');
  assert.equal(detectCurrentZone(374, -120).id, 'speedway');
  assert.equal(detectCurrentZone(-380, -115).id, 'goldpyramids');
  assert.equal(detectCurrentZone(-368, 185).id, 'casino');
  assert.equal(detectCurrentZone(335, 278).id, 'marina');
  assert.equal(detectCurrentZone(0, 455).id, 'stadium');

  const colliders = buildWorldColliders(1);
  // Open Downtown Boulevard plaza & Ring Expressway must remain collision-free
  assert.equal(resolveCircleAabbCollisions(0, -348, 0, 1.5, colliders).hit, false);
  assert.equal(resolveCircleAabbCollisions(RING_HIGHWAY_RADIUS, 0, 0, 1.5, colliders).hit, false);
  assert.equal(resolveCircleAabbCollisions(0, 525, 0, 1.5, colliders).hit, false);
  // Burj Sheru structural core and Great Pyramid core block passage cleanly
  assert.equal(resolveCircleAabbCollisions(0, -437, 0, 1.5, colliders).hit, true);
  assert.equal(resolveCircleAabbCollisions(-410, -230, 0, 1.5, colliders).hit, true);
});

test('golden suspension bridge and grand prix stunt ramps compute smooth drivable elevation', () => {
  const startY = evaluateSouthBridgeY(SOUTH_BRIDGE_BOUNDS.startZ);
  const midZ = (SOUTH_BRIDGE_BOUNDS.startZ + SOUTH_BRIDGE_BOUNDS.endZ) * 0.5;
  const peakY = evaluateSouthBridgeY(midZ);
  const endY = evaluateSouthBridgeY(SOUTH_BRIDGE_BOUNDS.endZ);

  assert.ok(Math.abs(startY - 0.6) < 0.05, 'Bridge starts seamlessly at Harbor Pier height');
  assert.ok(peakY > 13.5 && peakY < 15.0, 'Bridge arches cleanly to ~14m midspan');
  assert.ok(Math.abs(endY) < 0.05, 'Bridge lands flush at Colosseum Plaza');
  assert.ok(Math.abs(getGroundHeightAt(0, midZ, peakY) - peakY) < 0.05);

  // Verify Grand Prix stunt ramp smoothly ascends from 0 to maxHeight
  const ramp = GRAND_PRIX_STUNT_RAMPS[0];
  const rampStart = getGroundHeightAt(ramp.x - ramp.dirX * (ramp.length * 0.48), ramp.z, 0);
  const rampMid = getGroundHeightAt(ramp.x, ramp.z, 2);
  const rampTop = getGroundHeightAt(ramp.x + ramp.dirX * (ramp.length * 0.48), ramp.z, 5);
  assert.ok(rampStart < 0.5 && rampMid > 2.4 && rampTop > ramp.maxHeight * 0.9);
});

test('rigged Sheru GLB animation clips match case-insensitively and map all 5 gameplay states', () => {
  const exactMap = resolveSheruGlbClipIndices(['IDLE', 'walk', 'Run', 'WAVE', 'jUmP']);
  assert.deepEqual(exactMap, { idle: 0, walk: 1, run: 2, wave: 3, jump: 4 });

  const prefixedMap = resolveSheruGlbClipIndices([
    'Armature|Sheru_Jump',
    'Armature|Sheru_Wave',
    'Armature|Sheru_Run',
    'Armature|Sheru_Walk',
    'Armature|Sheru_Idle',
  ]);
  assert.deepEqual(prefixedMap, { idle: 4, walk: 3, run: 2, wave: 1, jump: 0 });

  assert.equal(selectSheruGlbClipKey('idle'), 'idle');
  assert.equal(selectSheruGlbClipKey('walk'), 'walk');
  assert.equal(selectSheruGlbClipKey('sprint'), 'run');
  assert.equal(selectSheruGlbClipKey('jump'), 'jump');
  assert.equal(selectSheruGlbClipKey('flex'), 'wave');
  assert.equal(selectSheruGlbClipKey('cashSpray'), 'wave');

  // Verify GLB binary magic header check rejects HTML SPA fallback and accepts real glTF binary
  const glbBytes = new Uint8Array([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0, 12, 0, 0, 0]);
  const htmlBytes = new TextEncoder().encode('<!doctype html><html></html>');
  assert.equal(isValidGlbBuffer(glbBytes.buffer), true);
  assert.equal(isValidGlbBuffer(htmlBytes.buffer), false);
});




