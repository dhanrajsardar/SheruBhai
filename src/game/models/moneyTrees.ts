import * as THREE from 'three';
import { ProceduralTextureSet } from '../textures';
import {
  FallingTreeBillState,
  ISLAND_RADIUS,
  stepFallingTreeBill,
} from '../rules';
import { createStrutBetween, mergeParts } from './carGeometry';

export interface MoneyTreePlacement {
  x: number;
  z: number;
  scale: number;
  isHero: boolean;
}

export interface MoneyTreeForestHandles {
  group: THREE.Group;
  trees: MoneyTreePlacement[];
  fallingBillsMesh: THREE.InstancedMesh;
  updateFallingBills: (dt: number, elapsed: number) => void;
}

const _dummy = new THREE.Object3D();

/**
 * Creates a gently arched 2:1 banknote geometry so hanging & falling $100 bills
 * curve naturally and catch directional sunlight like crisp paper currency.
 */
function createCurvedBillGeometry(width: number, height: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 4, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (width * 0.5); // -1..1
    const ny = y / (height * 0.5); // -1..1
    // Gentle organic S-ripple along bill length & soft curl on edges
    const z = Math.sin(nx * Math.PI * 0.9) * 0.065 + (1 - ny * ny) * 0.025;
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the iconic Tree of Money sweeping concave root-hill + fluted trunk +
 * 6 primary & secondary upward-reaching branches (exact Board 2 Dollar Tree silhouette!).
 */
function buildSculptedMoneyTrunkGeometry(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // 1. Hyperbolic concave flared cash hill smoothly rising into fluted trunk & crown fork
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(3.65, 0.0),
    new THREE.Vector2(3.15, 0.38),
    new THREE.Vector2(2.35, 0.88),
    new THREE.Vector2(1.58, 1.48),
    new THREE.Vector2(1.06, 2.25),
    new THREE.Vector2(0.76, 3.15),
    new THREE.Vector2(0.62, 4.15),
    new THREE.Vector2(0.66, 5.15),
    new THREE.Vector2(0.95, 6.05),
    new THREE.Vector2(1.42, 6.85),
    new THREE.Vector2(0.55, 7.25),
  ];
  const trunkLathe = new THREE.LatheGeometry(profile, 14);
  geos.push(trunkLathe);

  // 2. Six sturdy bifurcating cash-wrapped main branches + secondary crown twigs
  const branchCount = 6;
  for (let i = 0; i < branchCount; i++) {
    const angle = (i / branchCount) * Math.PI * 2 + 0.22;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    // Primary limb sweeping outward & upward into the wide canopy dome
    const pStart = new THREE.Vector3(cos * 0.45, 5.45, sin * 0.45);
    const pMid = new THREE.Vector3(cos * 2.15, 7.25 + (i % 2) * 0.25, sin * 2.15);
    const pEnd = new THREE.Vector3(cos * 3.55, 8.25 + (i % 3) * 0.2, sin * 3.55);

    geos.push(createStrutBetween(pStart, pMid, 0.24, 0.36));
    geos.push(createStrutBetween(pMid, pEnd, 0.13, 0.23));

    // Secondary forked offshoot limb reaching sideways into the outer eaves
    const forkAngle = angle + 0.42;
    const pFork = new THREE.Vector3(
      Math.cos(forkAngle) * 3.25,
      7.95 + ((i + 1) % 2) * 0.3,
      Math.sin(forkAngle) * 3.25
    );
    geos.push(createStrutBetween(pMid, pFork, 0.11, 0.19));
  }

  // 3. Sculpted stacked cash-pile root buttresses nestled cleanly around the sweeping base mound
  for (let b = 0; b < 5; b++) {
    const ba = (b / 5) * Math.PI * 2 + 0.4;
    const stack = new THREE.BoxGeometry(1.35, 0.58 + (b % 2) * 0.24, 0.88);
    stack.rotateY(ba + 0.3);
    stack.translate(Math.cos(ba) * 2.55, 0.28 + (b % 2) * 0.1, Math.sin(ba) * 2.55);
    geos.push(stack);
  }

  return mergeParts(geos);
}

/**
 * Builds subtle gleaming 24K gold luxury currency collar bands & root ring accents.
 */
function buildGoldAccentGeometry(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // Wide luxury gold trim ring framing the base of the sweeping cash root hill
  const baseRing = new THREE.TorusGeometry(3.62, 0.085, 8, 24);
  baseRing.rotateX(Math.PI / 2);
  baseRing.translate(0, 0.12, 0);
  geos.push(baseRing);

  // Gleaming 24K gold currency strap band hugging the mid-trunk waist
  const waistCollar = new THREE.TorusGeometry(0.68, 0.065, 8, 18);
  waistCollar.rotateX(Math.PI / 2);
  waistCollar.translate(0, 3.85, 0);
  geos.push(waistCollar);

  // Upper gold crown-fork collar right where the branches fan out
  const forkCollar = new THREE.TorusGeometry(0.84, 0.055, 8, 18);
  forkCollar.rotateX(Math.PI / 2);
  forkCollar.translate(0, 5.65, 0);
  geos.push(forkCollar);

  return mergeParts(geos);
}

/**
 * Builds the broad, lush hemispherical umbrella Tree of Money canopy dome
 * merged with 6 organic overlapping outer cash boughs + crown crownlet
 * so the silhouette looks extraordinarily rich, full, and organic from every angle!
 */
function buildSculptedCanopyDomeGeometry(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 7.65), // Vaulted sunlit underside center
    new THREE.Vector2(2.15, 7.25), // Vaulted inner arch
    new THREE.Vector2(3.65, 6.85), // Deep overhanging underside rim
    new THREE.Vector2(4.48, 7.28), // Broad lush outer skirt eaves
    new THREE.Vector2(4.65, 8.15), // Full outer equator
    new THREE.Vector2(4.25, 9.28), // Sweeping upper shoulder
    new THREE.Vector2(3.32, 10.35), // Rounded upper dome
    new THREE.Vector2(1.98, 11.12), // Crown curve
    new THREE.Vector2(0.01, 11.42), // Soft dome apex
  ];
  const dome = new THREE.LatheGeometry(profile, 20);
  geos.push(dome);

  // 6 sculpted overhanging bough clusters ringing the umbrella eaves for rich organic foliage silhouette
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    const lobe = new THREE.SphereGeometry(1.95 + (i % 2) * 0.22, 12, 9);
    lobe.scale(1.16, 0.78, 1.12);
    lobe.translate(Math.cos(a) * 3.15, 7.85 + (i % 3) * 0.28, Math.sin(a) * 3.15);
    geos.push(lobe);
  }

  // 3 sculpted upper crown billowing foliage clusters breaking the top silhouette
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.8;
    const crownLobe = new THREE.SphereGeometry(2.05, 12, 9);
    crownLobe.scale(1.18, 0.72, 1.18);
    crownLobe.translate(Math.cos(a) * 1.55, 10.35 + (i % 2) * 0.22, Math.sin(a) * 1.55);
    geos.push(crownLobe);
  }

  return mergeParts(geos);
}

/**
 * Generates a warm golden sunlight radial glow CanvasTexture to illuminate
 * the branch fork beneath every Tree of Money canopy (matching Board 2's golden sunrise!).
 */
function createSunlitGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 232, 138, 0.90)');
  grad.addColorStop(0.35, 'rgba(255, 198, 72, 0.48)');
  grad.addColorStop(0.7, 'rgba(245, 170, 38, 0.14)');
  grad.addColorStop(1, 'rgba(245, 170, 38, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the upgraded Tree of Money forest across Sheru Bhai's island:
 * - 10 Monumental Grand Hero Money Trees framing the Palace Courtyard, Grand Boulevard & Money Waterfall
 * - ~64 Lush Dollar Forest & Island Boulevard Money Trees
 * - Sculpted concave cash root mounds + branching limbs + organic multi-lobed umbrella cash domes
 * - Over 2,100 individual curved hanging, shingled & fallen-carpet $100 bill fronds
 * - ~1,000+ continuously falling, fluttering, spiraling $100 banknotes raining nonstop from every tree!
 */
export function buildMoneyTreeForest(
  textures: ProceduralTextureSet,
  goldMat: THREE.Material
): MoneyTreeForestHandles {
  const group = new THREE.Group();
  group.name = 'UpgradedMoneyTreeForest';

  // 1. Curated Hero Tree of Money landmarks (guaranteed 100% clear of roads, Palace, cars & spawn!)
  const trees: MoneyTreePlacement[] = [
    // Showcase Royal Courtyard Hero Trees immediately framing left & right of Sheru Bhai's Palace Courtyard!
    { x: -24.5, z: 15.5, scale: 1.24, isHero: true },
    { x: 24.5, z: 15.5, scale: 1.24, isHero: true },
    // Monumental Palace Flanking Corner Hero Trees
    { x: -32, z: -1, scale: 1.44, isHero: true },
    { x: 32, z: -1, scale: 1.44, isHero: true },
    // Flanking Palace Grand Forecourt Cobblestone Plaza rim
    { x: -25.5, z: 31, scale: 1.26, isHero: true },
    { x: 25.5, z: 31, scale: 1.26, isHero: true },
    // Grand Boulevard Royal Money Tree Gateway
    { x: -19, z: 46, scale: 1.20, isHero: true },
    { x: 19, z: 46, scale: 1.20, isHero: true },
    // Colossal Ancient Trees of Money anchoring the Money Waterfall Grove
    { x: -72, z: -18, scale: 1.54, isHero: true },
    { x: -92, z: 6, scale: 1.42, isHero: true },
  ];

  // 2. Dense Dollar Forest (around Money Waterfall) + Scenic Island Ring Money Trees
  for (let i = 0; i < 88; i++) {
    const angle = (i / 88) * Math.PI * 2 * 3.7;
    const isForestZone = i < 64;
    let tx: number;
    let tz: number;
    if (isForestZone) {
      const rad = 28 + ((i * 23) % 74);
      tx = -108 + Math.cos(angle) * rad * 0.85;
      tz = -28 + Math.sin(angle) * rad * 1.1;
    } else {
      const ringR = 135 + ((i * 17) % 70);
      tx = Math.cos(angle) * ringR;
      tz = Math.sin(angle) * ringR;
    }
    // Keep strictly clear of Palace, Colossal Sheru Bhai Reserve (x in [-64, 64], z in [-200, -54]), roads, Showroom, Runway & Splash Pool
    if (Math.abs(tx) < 65 && tz < 38 && tz > -202) continue;
    if (Math.abs(tx) < 17 && tz > 15) continue;
    if (Math.hypot(tx + 112, tz + 36) < 26) continue;
    if (tx > 55 && tz > 40 && tz < 155) continue;
    if (tx < -55 && tz > 48 && tz < 148) continue;
    if (Math.hypot(tx, tz) > ISLAND_RADIUS - 14) continue;
    if (trees.some((existing) => Math.hypot(existing.x - tx, existing.z - tz) < 11.5)) continue;

    trees.push({
      x: tx,
      z: tz,
      scale: 0.88 + ((i * 13) % 10) * 0.045,
      isHero: false,
    });
  }

  // Materials
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xf4f9ef,
    map: textures.dollarStackSide,
    bumpMap: textures.dollarBump,
    bumpScale: 0.06,
    roughness: 0.68,
    metalness: 0.05,
  });
  const canopyDomeMat = new THREE.MeshStandardMaterial({
    color: 0xddf5df,
    map: textures.dollarCanopy,
    bumpMap: textures.dollarBump,
    bumpScale: 0.07,
    roughness: 0.66,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const dollarLeafMat = new THREE.MeshStandardMaterial({
    color: 0xeafce9,
    map: textures.dollarBill,
    side: THREE.DoubleSide,
    roughness: 0.52,
    metalness: 0.07,
  });
  const fallingBillMat = new THREE.MeshStandardMaterial({
    color: 0xeaffea,
    map: textures.dollarBill,
    emissive: 0x266335,
    emissiveIntensity: 0.24,
    side: THREE.DoubleSide,
    roughness: 0.44,
    metalness: 0.08,
  });
  const glowTex = createSunlitGlowTexture();
  const sunlitGlowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Geometries
  const trunkGeo = buildSculptedMoneyTrunkGeometry();
  const goldAccentGeo = buildGoldAccentGeometry();
  const canopyDomeGeo = buildSculptedCanopyDomeGeometry();
  const hangingLeafGeo = createCurvedBillGeometry(0.68, 1.34); // Rich weeping $100 bill frond!
  const fallingBillGeo = createCurvedBillGeometry(1.06, 0.53); // Crisp, unmistakable fluttering $100 banknote!
  const glowDiscGeo = new THREE.PlaneGeometry(6.2, 6.2);

  // Count total static hanging/shingled/carpet bill leaves & total continuously falling bills
  let totalLeafInstances = 0;
  let totalFallingInstances = 0;
  let heroCount = 0;
  trees.forEach((tc) => {
    totalLeafInstances += tc.isHero ? 78 : 26;
    totalFallingInstances += tc.isHero ? 52 : 10;
    if (tc.isHero) heroCount++;
  });

  const treeTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);
  const treeGoldAccents = new THREE.InstancedMesh(goldAccentGeo, goldMat, trees.length);
  const treeCanopies = new THREE.InstancedMesh(canopyDomeGeo, canopyDomeMat, trees.length);
  const treeLeaves = new THREE.InstancedMesh(hangingLeafGeo, dollarLeafMat, totalLeafInstances);
  const heroGlows = new THREE.InstancedMesh(glowDiscGeo, sunlitGlowMat, Math.max(1, heroCount * 2));
  const fallingBillsMesh = new THREE.InstancedMesh(
    fallingBillGeo,
    fallingBillMat,
    totalFallingInstances
  );
  fallingBillsMesh.frustumCulled = false;

  const tintColor = new THREE.Color();
  const fallingBillsData: FallingTreeBillState[] = [];
  let leafIdx = 0;
  let glowIdx = 0;

  trees.forEach((tc, i) => {
    const s = tc.scale;
    const baseYaw = i * 1.13;

    // 1. Sculpted concave root hill + fluted trunk + 6 branching limbs
    _dummy.position.set(tc.x, 0, tc.z);
    _dummy.rotation.set(0, baseYaw, 0);
    _dummy.scale.setScalar(s);
    _dummy.updateMatrix();
    treeTrunks.setMatrixAt(i, _dummy.matrix);
    treeGoldAccents.setMatrixAt(i, _dummy.matrix);

    // 2. Sculpted broad organic multi-lobed umbrella canopy dome
    _dummy.position.set(tc.x, 0, tc.z);
    _dummy.rotation.set(0, baseYaw * 0.7, 0);
    _dummy.scale.set(
      s * (0.98 + (i % 3) * 0.04),
      s * (0.96 + ((i + 1) % 3) * 0.04),
      s * (0.98 + (i % 3) * 0.04)
    );
    _dummy.updateMatrix();
    treeCanopies.setMatrixAt(i, _dummy.matrix);
    tintColor.setHSL(0.35 + ((i % 5) - 2) * 0.012, 0.34, 0.84 + ((i % 3) - 1) * 0.04);
    treeCanopies.setColorAt(i, tintColor);

    // 3. Individual curved hanging $100 bill curtains, shingled dome fronds & fallen ground cash carpet!
    const hangingOuterCount = tc.isHero ? 32 : 14;
    const hangingInnerCount = tc.isHero ? 16 : 6;
    const domeShingleCount = tc.isHero ? 16 : 6;
    const groundCarpetCount = tc.isHero ? 14 : 0;

    // 3a. Outer weeping curtain of vertically-hanging $100 bills draping down around canopy eaves!
    for (let h = 0; h < hangingOuterCount; h++) {
      const a = (h / hangingOuterCount) * Math.PI * 2 + baseYaw;
      const rad = (4.32 + ((h * 7) % 5) * 0.14) * s;
      const dropY = (6.58 - ((h * 11) % 5) * 0.28) * s;
      _dummy.position.set(tc.x + Math.cos(a) * rad, dropY, tc.z + Math.sin(a) * rad);
      _dummy.rotation.set(0.14 + (h % 3) * 0.07, -a + Math.PI * 0.5, ((h % 5) - 2) * 0.08);
      _dummy.scale.set(s * (0.98 + (h % 3) * 0.15), s * (0.96 + (h % 4) * 0.20), s);
      _dummy.updateMatrix();
      treeLeaves.setMatrixAt(leafIdx, _dummy.matrix);
      tintColor.setHSL(0.34 + ((h % 4) - 1) * 0.015, 0.28, 0.90 + ((h % 3) - 1) * 0.04);
      treeLeaves.setColorAt(leafIdx, tintColor);
      leafIdx++;
    }

    // 3b. Inner vaulted under-canopy hanging bill drapes catching warm golden sunlight!
    for (let h = 0; h < hangingInnerCount; h++) {
      const a = (h / hangingInnerCount) * Math.PI * 2 + baseYaw * 1.4;
      const rad = (2.15 + ((h * 5) % 4) * 0.36) * s;
      const dropY = (6.72 - ((h * 3) % 3) * 0.34) * s;
      _dummy.position.set(tc.x + Math.cos(a) * rad, dropY, tc.z + Math.sin(a) * rad);
      _dummy.rotation.set(0.08, -a, ((h % 3) - 1) * 0.12);
      _dummy.scale.set(s * 0.92, s * (0.98 + (h % 3) * 0.24), s);
      _dummy.updateMatrix();
      treeLeaves.setMatrixAt(leafIdx, _dummy.matrix);
      // Warm sunlit golden tint for inner backlit hanging bills (Board 2 glow!)
      tintColor.setHSL(0.16 + (h % 2) * 0.06, 0.48, 0.95);
      treeLeaves.setColorAt(leafIdx, tintColor);
      leafIdx++;
    }

    // 3c. Shingled outer crown $100 bill fronds fanning around the upper dome!
    for (let d = 0; d < domeShingleCount; d++) {
      const goldenA = d * 2.39996 + baseYaw;
      const elev = 0.24 + (d / domeShingleCount) * 0.92;
      const domeR = 4.72 * Math.cos(elev * 0.80) * s;
      const domeY = (7.92 + Math.sin(elev) * 3.55) * s;
      _dummy.position.set(tc.x + Math.cos(goldenA) * domeR, domeY, tc.z + Math.sin(goldenA) * domeR);
      _dummy.rotation.set(0.55 - elev * 0.45, -goldenA + Math.PI * 0.5, ((d % 3) - 1) * 0.18);
      _dummy.scale.set(s * 1.2, s * 0.98, s);
      _dummy.updateMatrix();
      treeLeaves.setMatrixAt(leafIdx, _dummy.matrix);
      tintColor.setHSL(0.35, 0.28, 0.88 + ((d % 3) - 1) * 0.05);
      treeLeaves.setColorAt(leafIdx, tintColor);
      leafIdx++;
    }

    // 3d. Freshly fallen $100 bills carpeted around the base of every Hero Tree of Money!
    for (let g = 0; g < groundCarpetCount; g++) {
      const ga = (g / groundCarpetCount) * Math.PI * 2 + baseYaw * 1.7 + (g % 3) * 0.19;
      const gr = (3.75 + ((g * 7) % 6) * 0.48) * s;
      _dummy.position.set(tc.x + Math.cos(ga) * gr, 0.09, tc.z + Math.sin(ga) * gr);
      _dummy.rotation.set(-Math.PI * 0.5 + ((g % 3) - 1) * 0.06, ga * 1.6, 0);
      _dummy.scale.set(s * 0.85, s * 0.72, s);
      _dummy.updateMatrix();
      treeLeaves.setMatrixAt(leafIdx, _dummy.matrix);
      tintColor.setHSL(0.34, 0.26, 0.93);
      treeLeaves.setColorAt(leafIdx, tintColor);
      leafIdx++;
    }

    // 4. Warm golden sunrise under-canopy glow cross-planes on Hero Money Trees (Board 2!)
    if (tc.isHero) {
      for (let g = 0; g < 2; g++) {
        _dummy.position.set(tc.x, 6.45 * s, tc.z);
        _dummy.rotation.set(0, baseYaw + g * (Math.PI * 0.5), 0);
        _dummy.scale.set(s * 1.18, s * 0.94, s);
        _dummy.updateMatrix();
        heroGlows.setMatrixAt(glowIdx++, _dummy.matrix);
      }
    }

    // 5. Register continuously falling, fluttering $100 bills shedding nonstop from this tree!
    const fallCount = tc.isHero ? 52 : 10;
    const canopyDropY = 7.15 * s;
    const groundLandY = 0.28 * s;
    for (let f = 0; f < fallCount; f++) {
      const frac = (f + ((i * 7) % 10) * 0.07) / fallCount;
      const startY = groundLandY + (frac % 1) * (canopyDropY - groundLandY);
      fallingBillsData.push({
        originX: tc.x,
        originZ: tc.z,
        canopyY: canopyDropY,
        groundY: groundLandY,
        radialOffset: (1.25 + ((f * 13 + i * 5) % 32) * 0.12) * s,
        angle: (f / fallCount) * Math.PI * 2 + i * 0.77,
        y: startY,
        fallSpeed: (1.45 + ((f * 11 + i * 3) % 10) * 0.18) * (0.92 + s * 0.14),
        swayAmp: (0.72 + ((f * 7) % 6) * 0.16) * s,
        swayFreq: 1.65 + ((f * 5) % 7) * 0.24,
        phase: f * 1.37 + i * 0.91,
        spinSpeed: 0.85 + ((f * 3) % 5) * 0.30,
        billScale: (0.92 + ((f * 5) % 4) * 0.12) * Math.min(1.24, s),
      });
    }
  });

  treeTrunks.instanceMatrix.needsUpdate = true;
  treeGoldAccents.instanceMatrix.needsUpdate = true;
  treeCanopies.instanceMatrix.needsUpdate = true;
  if (treeCanopies.instanceColor) treeCanopies.instanceColor.needsUpdate = true;
  treeLeaves.instanceMatrix.needsUpdate = true;
  if (treeLeaves.instanceColor) treeLeaves.instanceColor.needsUpdate = true;
  heroGlows.instanceMatrix.needsUpdate = true;

  treeTrunks.computeBoundingSphere();
  treeGoldAccents.computeBoundingSphere();
  treeCanopies.computeBoundingSphere();
  treeLeaves.computeBoundingSphere();
  heroGlows.computeBoundingSphere();

  group.add(treeTrunks, treeGoldAccents, treeCanopies, treeLeaves, heroGlows, fallingBillsMesh);

  // Initial pose so falling $100 bills are immediately visible even on Frame 1 / Title Screen!
  const updateFallingBills = (dt: number, elapsed: number) => {
    for (let i = 0; i < fallingBillsData.length; i++) {
      const tr = stepFallingTreeBill(fallingBillsData[i], dt, elapsed);
      _dummy.position.set(tr.x, tr.y, tr.z);
      _dummy.rotation.set(tr.rotX, tr.rotY, tr.rotZ);
      _dummy.scale.setScalar(tr.scale);
      _dummy.updateMatrix();
      fallingBillsMesh.setMatrixAt(i, _dummy.matrix);
    }
    fallingBillsMesh.instanceMatrix.needsUpdate = true;
  };
  updateFallingBills(0, 0);

  return {
    group,
    trees,
    fallingBillsMesh,
    updateFallingBills,
  };
}
