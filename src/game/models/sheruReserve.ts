import * as THREE from 'three';
import { ProceduralTextureSet } from '../textures';
import { FallingTreeBillState, RESERVE_BOUNDS, stepFallingTreeBill } from '../rules';

export interface SheruReserveHandles {
  group: THREE.Group;
  vaultDoorPivot: THREE.Group;
  vaultPedestalRing: THREE.Mesh;
  updateReserve: (dt: number, elapsed: number, vaultDoorOpen: number) => void;
}

const _dummy = new THREE.Object3D();

/**
 * Builds the COLOSSAL "SHERU BHAI TRILLION-DOLLAR RESERVE" Mega-Cathedral Vault:
 * - 116m WIDE x 136m DEEP x 44m SOARING CATHEDRAL CEILING (over 5x larger!)
 * - 8-story steel & 24K gold mega-racks lining all perimeter walls + 4 interior cash-canyon aisles
 * - 1,100+ instanced towering $100 cash pallets & overflowing spillover mounds packed floor-to-ceiling
 * - Gigantic 24m-tall Sovereign Cash Mountain + twin 14m side cash hills + interactive Aura Pedestal
 * - 320 gleaming solid 24K gold bullion bars stacked in stepped pyramids along the Grand Promenade
 * - 4 giant hanging crystal-and-gold chandeliers & glowing cathedral skylight ribs overhead
 * - 240 continuously fluttering $100 bills raining nonstop from the 40m skylight down onto the cash mountains!
 */
export function buildSheruReserve(
  textures: ProceduralTextureSet,
  mats: {
    goldMat: THREE.Material;
    brushedGoldMat: THREE.Material;
    vaultMarbleMat: THREE.Material;
    steelRackMat: THREE.Material;
    dollarStackMat: THREE.Material | THREE.Material[];
    dollarSingleSideMat: THREE.Material;
    dollarBillMat: THREE.Material;
    emissiveWindowsMat: THREE.Material;
  }
): SheruReserveHandles {
  const {
    goldMat,
    brushedGoldMat,
    vaultMarbleMat,
    steelRackMat,
    dollarStackMat,
    dollarSingleSideMat,
    dollarBillMat,
    emissiveWindowsMat,
  } = mats;

  const group = new THREE.Group();
  group.name = 'ColossalSheruBhaiReserve';

  const W = RESERVE_BOUNDS.maxX - RESERVE_BOUNDS.minX; // 116m
  const D = RESERVE_BOUNDS.maxZ - RESERVE_BOUNDS.minZ; // 136m
  const H = RESERVE_BOUNDS.ceilingY; // 44m
  const centerZ = (RESERVE_BOUNDS.minZ + RESERVE_BOUNDS.maxZ) * 0.5; // -124
  const floorY = RESERVE_BOUNDS.floorY; // 1.2

  // -------------------------------------------------------------------------
  // 1. COLOSSAL CATHEDRAL SHELL, FLOOR, PROMENADE & EXTERIOR MONUMENT
  // -------------------------------------------------------------------------
  const vaultFloor = new THREE.Mesh(new THREE.BoxGeometry(W, floorY, D), vaultMarbleMat);
  vaultFloor.position.set(0, floorY * 0.5, centerZ);
  vaultFloor.receiveShadow = true;
  group.add(vaultFloor);

  // Gleaming 24K Gold Grand Promenade Carpet & Side Runway Guide Strips
  const goldStripMat = new THREE.MeshStandardMaterial({
    color: 0xffd54f,
    emissive: 0x7a5108,
    emissiveIntensity: 0.35,
    metalness: 0.85,
    roughness: 0.22,
  });
  [-8.6, 8.6].forEach((gx) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, D - 10), goldStripMat);
    strip.position.set(gx, floorY + 0.03, centerZ);
    group.add(strip);
  });
  const centralCarpet = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.05, 86),
    new THREE.MeshStandardMaterial({
      color: 0x163826,
      roughness: 0.55,
      metalness: 0.15,
    })
  );
  centralCarpet.position.set(0, floorY + 0.025, -99);
  group.add(centralCarpet);

  // Armored Dark-Titanium Perimeter Fortress Walls (44m SOARING HEIGHT!)
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x1e222b,
    roughness: 0.44,
    metalness: 0.62,
  });
  const vLeft = new THREE.Mesh(new THREE.BoxGeometry(2.8, H, D), wallMat);
  vLeft.position.set(RESERVE_BOUNDS.minX, floorY + H * 0.5, centerZ);
  const vRight = vLeft.clone();
  vRight.position.x = RESERVE_BOUNDS.maxX;

  const vBack = new THREE.Mesh(new THREE.BoxGeometry(W + 2.8, H, 2.8), wallMat);
  vBack.position.set(0, floorY + H * 0.5, RESERVE_BOUNDS.minZ);

  // Front Wing Walls extending outward from Palace rear corners (x in [-58, -26] & [26, 58]) + upper front gable above Palace roof!
  const frontWingLeft = new THREE.Mesh(new THREE.BoxGeometry(33, H, 2.8), wallMat);
  frontWingLeft.position.set(-42.5, floorY + H * 0.5, RESERVE_BOUNDS.maxZ);
  const frontWingRight = frontWingLeft.clone();
  frontWingRight.position.x = 42.5;
  const frontUpperWall = new THREE.Mesh(new THREE.BoxGeometry(56, H - 18.2, 2.8), wallMat);
  frontUpperWall.position.set(0, floorY + 18.2 + (H - 18.2) * 0.5, RESERVE_BOUNDS.maxZ);

  const vCeil = new THREE.Mesh(new THREE.BoxGeometry(W + 3.2, 1.8, D + 3.2), wallMat);
  vCeil.position.set(0, floorY + H + 0.5, centerZ);

  group.add(vLeft, vRight, vBack, frontWingLeft, frontWingRight, frontUpperWall, vCeil);

  // Luminous Cathedral Gold Skylight Coffers & Structural Ribs along the 44m Ceiling (stunning when looking UP!)
  const skylightMat = new THREE.MeshBasicMaterial({
    color: 0xfff0be,
  });
  [-32, 0, 32].forEach((sx) => {
    const skylightStrip = new THREE.Mesh(new THREE.PlaneGeometry(11, D - 18), skylightMat);
    skylightStrip.rotation.x = Math.PI / 2;
    skylightStrip.position.set(sx, floorY + H - 0.55, centerZ);
    group.add(skylightStrip);
  });

  // Instanced 24K Gold Cathedral Pilasters & Soaring Roof Ribs
  const ribPositions: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  for (let z = -66; z >= -186; z -= 15) {
    // Wall pilasters
    ribPositions.push({ x: -56.2, y: floorY + H * 0.5, z, sx: 1.4, sy: H, sz: 1.8 });
    ribPositions.push({ x: 56.2, y: floorY + H * 0.5, z, sx: 1.4, sy: H, sz: 1.8 });
    // Overhead spanning golden cathedral ceiling rib beam
    ribPositions.push({ x: 0, y: floorY + H - 1.1, z, sx: W - 2, sy: 1.4, sz: 1.8 });
  }
  // Exterior rooftop crown cornice & twin colossal 24K gold obelisk spires visible across the island!
  ribPositions.push({ x: 0, y: floorY + H + 1.8, z: RESERVE_BOUNDS.maxZ, sx: W + 4, sy: 1.8, sz: 3.4 });
  ribPositions.push({ x: 0, y: floorY + H + 1.8, z: RESERVE_BOUNDS.minZ, sx: W + 4, sy: 1.8, sz: 3.4 });
  ribPositions.push({ x: RESERVE_BOUNDS.minX, y: floorY + H + 1.8, z: centerZ, sx: 3.4, sy: 1.8, sz: D + 4 });
  ribPositions.push({ x: RESERVE_BOUNDS.maxX, y: floorY + H + 1.8, z: centerZ, sx: 3.4, sy: 1.8, sz: D + 4 });

  const ribMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), goldMat, ribPositions.length);
  ribPositions.forEach((r, idx) => {
    _dummy.position.set(r.x, r.y, r.z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(r.sx, r.sy, r.sz);
    _dummy.updateMatrix();
    ribMesh.setMatrixAt(idx, _dummy.matrix);
  });
  ribMesh.instanceMatrix.needsUpdate = true;
  ribMesh.computeBoundingSphere();
  group.add(ribMesh);

  // Twin Colossal Exterior 24K Gold Corner Obelisk Spires soaring 58m into the sky!
  [-56, 56].forEach((ox) => {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(3.6, 15, 4), goldMat);
    spire.position.set(ox, floorY + H + 9.2, RESERVE_BOUNDS.maxZ);
    spire.rotation.y = Math.PI * 0.25;
    group.add(spire);
  });

  // Giant Exterior Rooftop Monument Sign facing South above the Gold Palace!
  const exteriorReserveSign = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 13.5),
    new THREE.MeshBasicMaterial({ map: textures.vaultCounterSign })
  );
  exteriorReserveSign.position.set(0, floorY + 34.5, RESERVE_BOUNDS.maxZ + 1.6);
  group.add(exteriorReserveSign);

  // 4 Giant Hanging Crystal-and-24K-Gold Cathedral Chandeliers suspended along the 44m central nave!
  [-74, -104, -134, -164].forEach((cz) => {
    const chand = new THREE.Group();
    chand.position.set(0, floorY + 34.5, cz);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 9.2, 8), goldMat);
    stem.position.y = 4.6;
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.32, 8, 28), goldMat);
    ring1.rotation.x = Math.PI / 2;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.26, 8, 22), goldMat);
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = -2.4;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(2.4, 1), emissiveWindowsMat);
    core.position.y = -1.3;
    chand.add(stem, ring1, ring2, core);
    group.add(chand);
  });

  // -------------------------------------------------------------------------
  // 2. MASSIVE ANIMATED 24K GOLD CIRCULAR VAULT DOOR (Hinged at z = -56)
  // -------------------------------------------------------------------------
  const vaultDoorFrame = new THREE.Mesh(new THREE.TorusGeometry(5.8, 0.72, 12, 36), brushedGoldMat);
  vaultDoorFrame.position.set(0, 6.0, -56);
  group.add(vaultDoorFrame);

  const vaultDoorPivot = new THREE.Group();
  vaultDoorPivot.position.set(-5.4, 6.0, -56);
  group.add(vaultDoorPivot);

  const doorDisc = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.4, 1.25, 32), goldMat);
  doorDisc.rotation.x = Math.PI / 2;
  doorDisc.position.set(5.4, 0, 0);
  doorDisc.castShadow = true;
  vaultDoorPivot.add(doorDisc);

  const lockHub = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 1.65, 18), brushedGoldMat);
  lockHub.rotation.x = Math.PI / 2;
  lockHub.position.set(5.4, 0, 0.12);
  vaultDoorPivot.add(lockHub);
  for (let i = 0; i < 8; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 6.8, 8), brushedGoldMat);
    spoke.position.set(5.4, 0, 0.72);
    spoke.rotation.z = (i / 8) * Math.PI;
    vaultDoorPivot.add(spoke);
  }

  // Interior Grand Entrance Header Sign above Vault Door
  const interiorArchSign = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 8),
    new THREE.MeshBasicMaterial({ map: textures.vaultCounterSign })
  );
  interiorArchSign.position.set(0, floorY + 25.5, RESERVE_BOUNDS.maxZ - 1.7);
  interiorArchSign.rotation.y = Math.PI;
  group.add(interiorArchSign);

  // Colossal Illuminated "$1,000,000,000,000+" Reserve Mega-Sign on the soaring North Rear Wall!
  const counterSign = new THREE.Mesh(
    new THREE.PlaneGeometry(76, 14.5),
    new THREE.MeshBasicMaterial({ map: textures.vaultCounterSign })
  );
  counterSign.position.set(0, floorY + 35.2, RESERVE_BOUNDS.minZ + 1.9);
  group.add(counterSign);

  // -------------------------------------------------------------------------
  // 3. CENTRAL INTERACTIVE CASH MOUNTAIN SWIM PEDESTAL + GIGANTIC SOVEREIGN CASH MOUNTAIN!
  // -------------------------------------------------------------------------
  const pedestalBase = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.8, 0.95, 28), goldMat);
  pedestalBase.position.set(0, floorY + 0.48, RESERVE_BOUNDS.pedestalZ);
  group.add(pedestalBase);

  const frontCashMound = new THREE.Mesh(new THREE.ConeGeometry(4.8, 3.2, 20), dollarSingleSideMat);
  frontCashMound.position.set(0, floorY + 2.4, RESERVE_BOUNDS.pedestalZ);
  group.add(frontCashMound);

  const vaultPedestalRing = new THREE.Mesh(
    new THREE.TorusGeometry(6.8, 0.22, 10, 40),
    new THREE.MeshBasicMaterial({ color: 0xffd54f })
  );
  vaultPedestalRing.rotation.x = Math.PI / 2;
  vaultPedestalRing.position.set(0, floorY + 1.4, RESERVE_BOUNDS.pedestalZ);
  group.add(vaultPedestalRing);

  // THE GIGANTIC SOVEREIGN CASH MOUNTAIN at (0, floorY, -150) — 42 METERS WIDE, SOARING BELOW THE SIGN!
  const megaGoldRim = new THREE.Mesh(new THREE.TorusGeometry(22.2, 0.65, 10, 48), goldMat);
  megaGoldRim.rotation.x = Math.PI / 2;
  megaGoldRim.position.set(0, floorY + 0.45, RESERVE_BOUNDS.megaMountainZ);
  group.add(megaGoldRim);

  const megaTier1 = new THREE.Mesh(new THREE.CylinderGeometry(17.5, 21.8, 5.2, 24), dollarStackMat);
  megaTier1.position.set(0, floorY + 2.6, RESERVE_BOUNDS.megaMountainZ);
  const megaTier2 = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 16.8, 5.4, 24), dollarStackMat);
  megaTier2.position.set(0, floorY + 7.8, RESERVE_BOUNDS.megaMountainZ);
  const megaPeak = new THREE.Mesh(new THREE.ConeGeometry(12.6, 10.2, 24), dollarSingleSideMat);
  megaPeak.position.set(0, floorY + 15.6, RESERVE_BOUNDS.megaMountainZ);
  group.add(megaTier1, megaTier2, megaPeak);

  // Twin Flanking 15m-Tall Cash Hills in the deep rear galleries
  [-38, 38].forEach((hx) => {
    const sideHillBase = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 11.8, 4.5, 18), dollarStackMat);
    sideHillBase.position.set(hx, floorY + 2.25, -154);
    const sideHillPeak = new THREE.Mesh(new THREE.ConeGeometry(8.8, 10.5, 18), dollarSingleSideMat);
    sideHillPeak.position.set(hx, floorY + 9.6, -154);
    group.add(sideHillBase, sideHillPeak);
  });

  // -------------------------------------------------------------------------
  // 4. 8-STORY TOWERING STEEL MEGA-RACKS & 1,100+ OVERFLOWING $100 CASH PALLETS!
  // -------------------------------------------------------------------------
  const rackPosts: Array<{ x: number; y: number; z: number; h: number }> = [];
  const rackBeams: Array<{ x: number; y: number; z: number; sx: number; sz: number }> = [];
  const cashPallets: Array<{
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    ry: number;
  }> = [];

  const tierStep = 4.65;

  // Helper to populate a multi-story rack bank completely packed with $100 cash pallets
  const addRackBank = (
    xCenter: number,
    zStart: number,
    zEnd: number,
    zStep: number,
    widthX: number,
    stories: number
  ) => {
    const rackHeight = stories * tierStep + 1.2;
    const postOffset = widthX * 0.48;
    for (let z = zStart; z >= zEnd; z -= zStep) {
      // Steel posts on outer & inner face of rack
      rackPosts.push({ x: xCenter - postOffset, y: floorY + rackHeight * 0.5, z, h: rackHeight });
      rackPosts.push({ x: xCenter + postOffset, y: floorY + rackHeight * 0.5, z, h: rackHeight });
      for (let tier = 0; tier < stories; tier++) {
        const shelfY = floorY + (tier + 1) * tierStep;
        rackBeams.push({ x: xCenter, y: shelfY, z: z - zStep * 0.5, sx: widthX, sz: zStep });
      }
      // Double-packed towering $100 pallets per bay on EVERY single story!
      for (let sub = 0; sub < 2; sub++) {
        const pz = z - (sub + 0.5) * (zStep * 0.5);
        if (pz < zEnd - 1) continue;
        for (let tier = 0; tier < stories; tier++) {
          const py = floorY + tier * tierStep + 2.05;
          cashPallets.push({
            x: xCenter,
            y: py,
            z: pz,
            sx: widthX - 0.85,
            sy: 3.75,
            sz: zStep * 0.44,
            ry: ((tier + sub) % 2) * 0.025,
          });
        }
      }
    }
  };

  // Bank A: 8-Story Outer West & East Mega-Wall Racks (x = ±51, soaring 38m high!)
  addRackBank(-51, -62, -182, 10, 8.2, 8);
  addRackBank(51, -62, -182, 10, 8.2, 8);

  // Bank B: 7-Story Grand Interior Cash-Canyon Aisles (x = ±34.5, soaring 33m high!)
  addRackBank(-34.5, -66, -134, 10, 6.8, 7);
  addRackBank(34.5, -66, -134, 10, 6.8, 7);

  // Bank C: 6-Story Royal Promenade Flanking Skyscraper Cash Walls (x = ±19.2, soaring 29m high!)
  addRackBank(-19.2, -66, -124, 10, 6.2, 6);
  addRackBank(19.2, -66, -124, 10, 6.2, 6);

  // Bank D: 5-Story Massive North Rear Mega-Wall Cash Pallets beneath the giant sign (z = -184)
  for (let x = -42; x <= 42; x += 6.0) {
    for (let tier = 0; tier < 5; tier++) {
      cashPallets.push({
        x,
        y: floorY + tier * tierStep + 2.05,
        z: -185.5,
        sx: 5.4,
        sy: 3.9,
        sz: 6.4,
        ry: 0,
      });
    }
  }

  // Bank E: OVERFLOWING FLOOR-LEVEL CASH SEA & STEPPED SPILLOVER STACKS ("paise bhare ho bhar bharke!")
  // Cascading stacks pouring right out of every rack toward the golden promenade & side aisles!
  for (let side of [-1, 1]) {
    // Promenade inner-edge cascading stacks (x = ±13.6, leaving central 18m promenade cleanly open!)
    for (let z = -64; z >= -130; z -= 4.2) {
      const idx = Math.abs(Math.round(z));
      const h = 1.6 + ((idx * 7) % 5) * 0.65;
      cashPallets.push({
        x: side * 13.8,
        y: floorY + h * 0.5,
        z,
        sx: 3.8,
        sy: h,
        sz: 3.3,
        ry: ((idx % 3) - 1) * 0.14,
      });
      // Lower spillover knee-high bundles even closer to the gold guide rail
      if (idx % 2 === 0) {
        const lowH = 0.85 + ((idx * 3) % 3) * 0.35;
        cashPallets.push({
          x: side * 11.2,
          y: floorY + lowH * 0.5,
          z: z - 1.2,
          sx: 2.2,
          sy: lowH,
          sz: 1.9,
          ry: side * 0.25,
        });
      }
    }

    // Mid-canyon spillover cash stacks along x = ±26.8 & x = ±43.2
    for (let z = -66; z >= -176; z -= 5.8) {
      const idx = Math.abs(Math.round(z));
      const h1 = 1.4 + ((idx * 5) % 4) * 0.72;
      cashPallets.push({
        x: side * 26.8,
        y: floorY + h1 * 0.5,
        z,
        sx: 3.6,
        sy: h1,
        sz: 3.4,
        ry: ((idx % 4) - 1.5) * 0.16,
      });
      const h2 = 2.0 + ((idx * 11) % 5) * 0.85;
      cashPallets.push({
        x: side * 43.2,
        y: floorY + h2 * 0.5,
        z: z - 2.1,
        sx: 4.2,
        sy: h2,
        sz: 3.6,
        ry: ((idx % 3) - 1) * 0.12,
      });
    }
  }

  // Dense ring of towering stepped cash dunes encircling the Sovereign Cash Mountain!
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const rad = 21.5 + (i % 3) * 3.4;
    const h = 3.2 + (i % 4) * 1.45;
    const px = Math.cos(a) * rad;
    const pz = RESERVE_BOUNDS.megaMountainZ + Math.sin(a) * rad;
    if (pz > -126 && Math.abs(px) < 10) continue; // Keep front promenade approach clean!
    cashPallets.push({
      x: px,
      y: floorY + h * 0.5,
      z: pz,
      sx: 4.4,
      sy: h,
      sz: 3.6,
      ry: -a + 0.3,
    });
  }

  // Build InstancedMesh for ALL Steel Rack Posts (1 draw call!)
  const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 1, 0.55), steelRackMat, rackPosts.length);
  rackPosts.forEach((p, idx) => {
    _dummy.position.set(p.x, p.y, p.z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, p.h, 1);
    _dummy.updateMatrix();
    postMesh.setMatrixAt(idx, _dummy.matrix);
  });
  postMesh.instanceMatrix.needsUpdate = true;
  postMesh.computeBoundingSphere();

  // Build InstancedMesh for ALL Steel Rack Shelf Beams (1 draw call!)
  const beamMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.38, 1), steelRackMat, rackBeams.length);
  rackBeams.forEach((b, idx) => {
    _dummy.position.set(b.x, b.y, b.z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(b.sx, 1, b.sz);
    _dummy.updateMatrix();
    beamMesh.setMatrixAt(idx, _dummy.matrix);
  });
  beamMesh.instanceMatrix.needsUpdate = true;
  beamMesh.computeBoundingSphere();

  // Build InstancedMesh for ALL 1,100+ Towering Cash Pallets & Spillover Stacks (1 draw call!)
  const palletsMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    dollarStackMat,
    cashPallets.length
  );
  palletsMesh.receiveShadow = true;
  cashPallets.forEach((c, idx) => {
    _dummy.position.set(c.x, c.y, c.z);
    _dummy.rotation.set(0, c.ry, 0);
    _dummy.scale.set(c.sx, c.sy, c.sz);
    _dummy.updateMatrix();
    palletsMesh.setMatrixAt(idx, _dummy.matrix);
  });
  palletsMesh.instanceMatrix.needsUpdate = true;
  palletsMesh.computeBoundingSphere();

  group.add(postMesh, beamMesh, palletsMesh);

  // -------------------------------------------------------------------------
  // 5. GLEAMING 24K SOLID-GOLD BULLION INGOT PYRAMIDS ALONG THE PROMENADE (1 draw call!)
  // -------------------------------------------------------------------------
  const bullionPositions: Array<{ x: number; y: number; z: number; ry: number }> = [];
  const pyramidCenters = [
    { x: -10.8, z: -74 },
    { x: 10.8, z: -74 },
    { x: -10.8, z: -98 },
    { x: 10.8, z: -98 },
    { x: -10.8, z: -120 },
    { x: 10.8, z: -120 },
  ];
  for (const center of pyramidCenters) {
    // 4-tier gleaming solid gold bullion pyramid (4x4 -> 3x3 -> 2x2 -> 1x1 = 30 massive bars per pyramid!)
    for (let layer = 0; layer < 4; layer++) {
      const count = 4 - layer;
      const offset = (count - 1) * 0.5;
      for (let gx = 0; gx < count; gx++) {
        for (let gz = 0; gz < count; gz++) {
          bullionPositions.push({
            x: center.x + (gx - offset) * 0.92,
            y: floorY + 0.24 + layer * 0.44,
            z: center.z + (gz - offset) * 1.48,
            ry: layer % 2 === 0 ? 0 : 0.04,
          });
        }
      }
    }
  }
  const bullionGeo = new THREE.BoxGeometry(0.76, 0.42, 1.34);
  const bullionMesh = new THREE.InstancedMesh(bullionGeo, goldMat, bullionPositions.length);
  bullionPositions.forEach((b, idx) => {
    _dummy.position.set(b.x, b.y, b.z);
    _dummy.rotation.set(0, b.ry, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    bullionMesh.setMatrixAt(idx, _dummy.matrix);
  });
  bullionMesh.instanceMatrix.needsUpdate = true;
  bullionMesh.computeBoundingSphere();
  group.add(bullionMesh);

  // -------------------------------------------------------------------------
  // 6. CONTINUOUS VAULT SKYLIGHT CASH RAIN (240 Fluttering $100 Bills Falling Inside the Reserve!)
  // -------------------------------------------------------------------------
  const vaultRainCount = 240;
  const vaultRainGeo = new THREE.PlaneGeometry(1.18, 0.59);
  const vaultRainMesh = new THREE.InstancedMesh(vaultRainGeo, dollarBillMat, vaultRainCount);
  vaultRainMesh.frustumCulled = false;
  const vaultRainData: FallingTreeBillState[] = [];
  for (let i = 0; i < vaultRainCount; i++) {
    const lane = i % 3;
    const originX = lane === 0 ? 0 : lane === 1 ? -32 : 32;
    const originZ = -72 - ((i * 29) % 104);
    const canopyY = floorY + H - 3.5;
    const groundY = floorY + 1.4;
    const frac = (i * 0.6180339) % 1;
    vaultRainData.push({
      originX,
      originZ,
      canopyY,
      groundY,
      radialOffset: 4.5 + ((i * 17) % 14),
      angle: (i / vaultRainCount) * Math.PI * 2,
      y: groundY + frac * (canopyY - groundY),
      fallSpeed: 2.1 + ((i * 7) % 8) * 0.25,
      swayAmp: 1.4 + ((i * 5) % 6) * 0.24,
      swayFreq: 1.3 + ((i * 3) % 7) * 0.18,
      phase: i * 1.19,
      spinSpeed: 0.75 + ((i * 5) % 5) * 0.25,
      billScale: 0.92 + (i % 4) * 0.14,
    });
  }
  group.add(vaultRainMesh);

  const updateReserve = (dt: number, elapsed: number, vaultDoorOpen: number) => {
    // Smoothly swing massive circular 24K Gold Vault Door inward
    vaultDoorPivot.rotation.y = -vaultDoorOpen * (Math.PI * 0.64);
    // Rotate glowing Aura Recharge ring above front Cash Mountain pedestal
    vaultPedestalRing.rotation.z = elapsed * 1.15;
    vaultPedestalRing.position.y = floorY + 1.45 + Math.sin(elapsed * 2.5) * 0.28;

    // Continuously animate 240 fluttering $100 bills raining down from the 44m skylight!
    for (let i = 0; i < vaultRainData.length; i++) {
      const tr = stepFallingTreeBill(vaultRainData[i], dt, elapsed);
      _dummy.position.set(tr.x, tr.y, tr.z);
      _dummy.rotation.set(tr.rotX, tr.rotY, tr.rotZ);
      _dummy.scale.setScalar(tr.scale);
      _dummy.updateMatrix();
      vaultRainMesh.setMatrixAt(i, _dummy.matrix);
    }
    vaultRainMesh.instanceMatrix.needsUpdate = true;
  };

  // Pose initial frame cleanly
  updateReserve(0, 0, 0);

  return {
    group,
    vaultDoorPivot,
    vaultPedestalRing,
    updateReserve,
  };
}
