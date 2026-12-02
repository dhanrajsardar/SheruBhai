import * as THREE from 'three';
import { ProceduralTextureSet } from '../textures';
import {
  GRAND_PRIX_STUNT_RAMPS,
  ISLAND_RADIUS,
  RING_HIGHWAY_RADIUS,
  SOUTH_BRIDGE_BOUNDS,
  evaluateSouthBridgeY,
} from '../rules';
import { mergeParts } from '../models/carGeometry';

export interface OuterWorldMaterials {
  goldMat: THREE.Material;
  brushedGoldMat: THREE.Material;
  marbleMat: THREE.Material;
  vaultMarbleMat: THREE.Material;
  dollarStackMat: THREE.Material[];
  steelRackMat: THREE.Material;
  emissiveWindowsMat: THREE.MeshStandardMaterial;
}

export interface OuterWorldHandles {
  group: THREE.Group;
  updateOuterWorld: (dt: number, elapsed: number) => void;
}

const _dummy = new THREE.Object3D();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _tmpColor = new THREE.Color();

function createSkyscraperGlassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#0f2744');
  bg.addColorStop(0.5, '#13355c');
  bg.addColorStop(1, '#0b1a30');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 512);

  // Illuminated luxury office/penthouse floor windows with 24K gold mullions
  for (let row = 0; row < 32; row++) {
    const y = row * 16;
    const isGoldSpandrel = row % 8 === 0;
    ctx.fillStyle = isGoldSpandrel ? '#d4a12a' : '#0a1626';
    ctx.fillRect(0, y, 256, 4);
    for (let col = 0; col < 8; col++) {
      const x = col * 32;
      const lit = (row * 17 + col * 31) % 5 !== 0;
      ctx.fillStyle = lit
        ? (row + col) % 3 === 0
          ? '#ffe8a3'
          : '#8cc9f0'
        : '#10243d';
      ctx.fillRect(x + 3, y + 4, 26, 10);
      ctx.fillStyle = '#c99b2e';
      ctx.fillRect(x, y, 2, 16);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createF1TrackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#24272e';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle asphalt aggregate texture
  for (let i = 0; i < 600; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, y, 3, 3);
  }
  // Red-white-gold motorsport apex edge curbs
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#f8fafc';
    ctx.fillRect(0, i * 32, 16, 32);
    ctx.fillRect(240, i * 32, 16, 32);
  }
  // Crisp white track borders & subtle golden racing stripe
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(18, 0, 5, 256);
  ctx.fillRect(233, 0, 5, 256);
  ctx.fillStyle = '#f5c64c';
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(125, i * 32 + 6, 6, 18);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createDesertSandTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e3be6f';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle wind-swept golden Sahara dune ripples
  for (let y = 0; y < 256; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? 'rgba(255,244,200,0.22)' : 'rgba(168,120,38,0.16)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 256; x += 32) {
      ctx.lineTo(x, y + Math.sin((x / 256) * Math.PI * 2 + y * 0.1) * 3.5);
    }
    ctx.lineTo(256, y + 6);
    ctx.lineTo(0, y + 6);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

function buildCableStrutGeo(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number
): THREE.BufferGeometry {
  const dir = b.clone().sub(a);
  const len = Math.max(0.05, dir.length());
  const geo = new THREE.CylinderGeometry(radius, radius, len, 6);
  const quat = new THREE.Quaternion().setFromUnitVectors(_yAxis, dir.normalize());
  geo.applyQuaternion(quat);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  geo.translate(mid.x, mid.y, mid.z);
  return geo;
}

/**
 * Builds the colossal 1,400m × 1,400m Outer Mega-Empire World expansion around
 * the core Palace/Reserve/Money-Tree island:
 * - 3.2km Coastal Ring Expressway + 4 Cardinal Superhighways
 * - District 8: Burj Sheru Downtown Skyline (215m Supertall Spire + 26 Towers + Golden Bull Plaza)
 * - District 9: Sheru Grand Prix F1 Circuit (Drivable Track + FIA Gantry + Grandstands + 3 Stunt Ramps)
 * - District 10: Royal Gold Desert & Great 24K Gold Pyramids + Sphinx Avenue + Oasis Lagoon
 * - District 11: Royale Gold Casino Strip + Animated 74m Sheru Eye Ferris Wheel + Musical Dancing Fountain
 * - District 12: Billionaire Mega-Yacht Riviera (3 Bobbing Superyachts + Palm Beach Club)
 * - District 13: 188m Golden Cable-Stayed Suspension Bridge + Sheru Mega-Colosseum + Rotating Lighthouse
 * - 260 Instanced Tropical Palms, 128 Boulevard Streetlamps & Distant Archipelago Islands
 */
export function buildOuterWorld(
  textures: ProceduralTextureSet,
  mats: OuterWorldMaterials
): OuterWorldHandles {
  const group = new THREE.Group();
  group.name = 'SheruMegaEmpireOuterWorld';

  const { goldMat, brushedGoldMat, marbleMat, vaultMarbleMat, steelRackMat, emissiveWindowsMat } = mats;

  // Shared Outer World Materials
  const glassTex = createSkyscraperGlassTexture();
  const skyscraperMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: glassTex,
    metalness: 0.65,
    roughness: 0.16,
    clearcoat: 0.85,
  });

  const f1Tex = createF1TrackTexture();
  f1Tex.repeat.set(1, 24);
  const f1TrackMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: f1Tex,
    roughness: 0.72,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const desertTex = createDesertSandTexture();
  const desertSandMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: desertTex,
    roughness: 0.88,
    metalness: 0.06,
  });

  const sandstoneGoldMat = new THREE.MeshStandardMaterial({
    color: 0xd9a74a,
    roughness: 0.52,
    metalness: 0.42,
  });

  const turquoiseWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x06b6d4,
    emissive: 0x0e7490,
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.28,
    clearcoat: 1.0,
  });

  const yachtWhiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.16,
    metalness: 0.18,
    clearcoat: 1.0,
  });

  const teakWoodMat = new THREE.MeshStandardMaterial({
    color: 0x9a6534,
    roughness: 0.68,
    metalness: 0.05,
  });

  const tintedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c1b2e,
    emissive: 0x1e3a5f,
    emissiveIntensity: 0.32,
    metalness: 0.9,
    roughness: 0.08,
    clearcoat: 1.0,
  });

  const neonMagentaMat = new THREE.MeshBasicMaterial({ color: 0xf0abfc });
  const neonCyanMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
  const neonGoldMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
  const redAccentMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38, metalness: 0.25 });
  const pitchGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82, metalness: 0.04 });

  // Helper for straight superhighway ribbons
  function addExpressway(x: number, z: number, width: number, length: number, rotY = 0) {
    const tex = textures.dollarRoad.clone();
    tex.needsUpdate = true;
    tex.repeat.set(1, Math.max(1, Math.round(length / 18)));
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, length),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        roughness: 0.62,
        metalness: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = rotY;
    mesh.position.set(x, 0.055, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // =========================================================================
  // 1. GRAND 3.2KM COASTAL RING EXPRESSWAY & CARDINAL SUPERHIGHWAYS
  // =========================================================================
  const ringRoadTex = textures.dollarRoad.clone();
  ringRoadTex.needsUpdate = true;
  ringRoadTex.repeat.set(48, 1);
  const ringRoadMesh = new THREE.Mesh(
    new THREE.RingGeometry(RING_HIGHWAY_RADIUS - 10, RING_HIGHWAY_RADIUS + 10, 96, 1),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ringRoadTex,
      roughness: 0.6,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  ringRoadMesh.rotation.x = -Math.PI / 2;
  ringRoadMesh.position.y = 0.05;
  ringRoadMesh.receiveShadow = true;
  group.add(ringRoadMesh);

  // Gleaming 24K Gold Inner & Outer Ring Expressway Curbs
  [RING_HIGHWAY_RADIUS - 10.6, RING_HIGHWAY_RADIUS + 10.6].forEach((rr) => {
    const curb = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.42, 6, 96), brushedGoldMat);
    curb.rotation.x = Math.PI / 2;
    curb.position.y = 0.25;
    group.add(curb);
  });

  // Cardinal Superhighways linking Inner Core to all 6 Outer Districts & Ring Highway
  // North Express Bypass around Sheru Bhai Reserve (x = ±76) merging into Burj Sheru Boulevard (x = 0)
  addExpressway(-76, -110, 15, 250, 0);
  addExpressway(76, -110, 15, 250, 0);
  addExpressway(0, -232, 16, 168, Math.PI / 2); // North Reserve Cross Connector
  addExpressway(0, -405, 22, 355, 0); // Grand Burj Sheru Central Boulevard!

  // East Superhighway -> Runway -> Ring -> Grand Prix Speedway & Yacht Riviera spurs
  addExpressway(390, 78, 18, 440, Math.PI / 2);
  addExpressway(380, -35, 16, 220, 0); // Northbound spur into Sheru Grand Prix Circuit
  addExpressway(340, 185, 16, 215, 0); // Southbound spur into Mega-Yacht Riviera

  // West Superhighway -> Showroom -> Ring -> Gold Pyramids & Royale Casino Strip spurs
  addExpressway(-360, 78, 18, 490, Math.PI / 2);
  addExpressway(-380, -30, 16, 220, 0); // Northbound spur to Royal Gold Pyramids
  addExpressway(-368, 155, 16, 160, 0); // Southbound spur to Royale Casino Strip

  // South Expressway beyond Suspension Bridge -> Colosseum Entrance (stop cleanly outside emerald pitch!) & Lighthouse spur
  addExpressway(0, 444, 20, 64, 0);
  addExpressway(0, 612, 16, 62, 0);

  // =========================================================================
  // 2. DISTRICT 8: BURJ SHERU DOWNTOWN SKYLINE (215m SUPERTALL + 26 TOWERS)
  // =========================================================================
  const downtownGroup = new THREE.Group();
  group.add(downtownGroup);

  // Monumental Downtown Financial Plaza Marble Disc
  const dtPlaza = new THREE.Mesh(new THREE.CylinderGeometry(86, 88, 0.16, 48), marbleMat);
  dtPlaza.position.set(0, 0.04, -405);
  dtPlaza.receiveShadow = true;
  downtownGroup.add(dtPlaza);

  // Triumphal 24K Gold Downtown Gateway Arch spanning the North Boulevard (z = -310)
  const archLeft = new THREE.Mesh(new THREE.BoxGeometry(5.5, 24, 6), marbleMat);
  archLeft.position.set(-16, 12, -310);
  const archRight = archLeft.clone();
  archRight.position.x = 16;
  const archCrown = new THREE.Mesh(new THREE.BoxGeometry(38, 5.2, 6.8), goldMat);
  archCrown.position.set(0, 25.5, -310);
  const archRing = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.9, 10, 28, Math.PI), goldMat);
  archRing.position.set(0, 11.5, -310);
  downtownGroup.add(archLeft, archRight, archCrown, archRing);

  // Iconic Sculpted Golden Charging Bull Monument grounded firmly on Black-Marble Pedestal at z = -372
  const bullGroup = new THREE.Group();
  bullGroup.position.set(0, 0, -372);
  const bullBase = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.8, 2.2, 20), vaultMarbleMat);
  bullBase.position.y = 1.1;
  const bullTrim = new THREE.Mesh(new THREE.TorusGeometry(6.85, 0.25, 8, 24), goldMat);
  bullTrim.rotation.x = Math.PI / 2;
  bullTrim.position.y = 2.24;
  bullGroup.add(bullBase, bullTrim);

  const bullSculpt = new THREE.Group();
  bullSculpt.position.y = 2.22;
  bullSculpt.rotation.y = 0.62; // Heroic 3/4 charging profile visible from boulevard!
  const bullBody = new THREE.Mesh(new THREE.CapsuleGeometry(1.45, 3.2, 6, 14), goldMat);
  bullBody.rotation.x = Math.PI / 2;
  bullBody.position.set(0, 2.55, -0.2);
  const bullHump = new THREE.Mesh(new THREE.SphereGeometry(1.75, 14, 12), goldMat);
  bullHump.scale.set(1.0, 1.05, 1.15);
  bullHump.position.set(0, 2.85, 1.2);
  const bullNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.45, 1.6, 12), goldMat);
  bullNeck.rotation.x = Math.PI * 0.34;
  bullNeck.position.set(0, 2.45, 2.55);
  const bullSnout = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.9, 10), goldMat);
  bullSnout.rotation.x = Math.PI * 0.62;
  bullSnout.position.set(0, 1.92, 3.45);
  // 4 Muscular Solid-Gold Legs planted cleanly into pedestal top!
  [
    [-0.95, 1.1, 1.55, -0.18],
    [0.95, 1.1, 1.35, 0.22],
    [-0.9, 1.1, -1.65, 0.14],
    [0.9, 1.1, -1.85, -0.16],
  ].forEach(([lx, ly, lz, tilt]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.28, 2.3, 10), goldMat);
    leg.position.set(lx, ly, lz);
    leg.rotation.x = tilt;
    bullSculpt.add(leg);
  });
  [-0.85, 0.85].forEach((hx) => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.22, 2.1, 8), goldMat);
    horn.position.set(hx, 2.85, 3.45);
    horn.rotation.z = hx < 0 ? 0.65 : -0.65;
    horn.rotation.x = 0.55;
    bullSculpt.add(horn);
  });
  const bullTail = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 2.2, 6), goldMat);
  bullTail.position.set(0.35, 2.6, -2.6);
  bullTail.rotation.x = -0.65;
  bullSculpt.add(bullBody, bullHump, bullNeck, bullSnout, bullTail);
  bullGroup.add(bullSculpt);
  downtownGroup.add(bullGroup);

  // BURJ SHERU MEGA-TOWER (215m Tall Stepped Luxury Glass & 24K Gold Supertall!)
  const burjGroup = new THREE.Group();
  burjGroup.position.set(0, 0, -437);
  downtownGroup.add(burjGroup);

  const burjTiers: Array<{ r: number; h: number; y: number; sides: number }> = [
    { r: 24, h: 42, y: 21, sides: 8 },
    { r: 19, h: 46, y: 65, sides: 8 },
    { r: 14.2, h: 44, y: 110, sides: 8 },
    { r: 9.8, h: 38, y: 151, sides: 8 },
    { r: 5.4, h: 24, y: 182, sides: 8 },
  ];
  burjTiers.forEach((tier, i) => {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(tier.r * 0.92, tier.r, tier.h, tier.sides),
      skyscraperMat
    );
    shaft.position.y = tier.y;
    burjGroup.add(shaft);
    // Gleaming 24K Gold Observation Ledge Collar on every setback tier!
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(tier.r * 0.98, tier.r * 1.03, 1.8, tier.sides),
      goldMat
    );
    collar.position.y = tier.y + tier.h * 0.5;
    burjGroup.add(collar);

    // 4 Vertical Golden Structural Fins running up the lower tiers
    if (i < 3) {
      for (let a = 0; a < 4; a++) {
        const ang = (a * Math.PI) / 2 + Math.PI / 4;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(1.4, tier.h, 2.2), goldMat);
        fin.position.set(Math.cos(ang) * tier.r * 0.96, tier.y, Math.sin(ang) * tier.r * 0.96);
        fin.rotation.y = -ang;
        burjGroup.add(fin);
      }
    }
  });
  // Towering 34m Golden Radio Spire reaching 215m!
  const burjSpire = new THREE.Mesh(new THREE.ConeGeometry(2.2, 34, 12), goldMat);
  burjSpire.position.y = 211;
  const burjApexBeacon = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 10), neonGoldMat);
  burjApexBeacon.position.y = 228;
  // Rotating 24K Gold Sovereign Crown Halo circling Burj Sheru at y = 178m!
  const burjCrownHalo = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.85, 10, 36), goldMat);
  burjCrownHalo.rotation.x = Math.PI / 2;
  burjCrownHalo.position.y = 178;
  burjGroup.add(burjSpire, burjApexBeacon, burjCrownHalo);

  // 26 Multi-Tier Billionaire Downtown Skyscrapers arranged cleanly in wide drivable blocks!
  const towerSpecs: Array<[number, number, number, number, number]> = [
    // [x, z, width, depth, height]
    [-58, -320, 24, 24, 96],
    [58, -320, 24, 24, 108],
    [-58, -372, 26, 26, 134],
    [58, -372, 26, 26, 126],
    [-58, -428, 28, 28, 152],
    [58, -428, 28, 28, 146],
    [-58, -482, 24, 24, 112],
    [58, -482, 24, 24, 118],
    [-112, -315, 22, 22, 84],
    [112, -315, 22, 22, 88],
    [-112, -368, 26, 24, 118],
    [112, -368, 26, 24, 122],
    [-112, -425, 28, 26, 138],
    [112, -425, 28, 26, 130],
    [-112, -478, 24, 22, 96],
    [112, -478, 24, 22, 102],
    [-166, -342, 22, 22, 74],
    [166, -342, 22, 22, 78],
    [-166, -398, 24, 24, 98],
    [166, -398, 24, 24, 94],
    [-166, -452, 22, 22, 82],
    [166, -452, 22, 22, 86],
    [-218, -378, 20, 20, 68],
    [218, -378, 20, 20, 72],
    [0, -496, 30, 22, 124],
    [0, -545, 24, 20, 92],
  ];
  const towerShaftGeos: THREE.BufferGeometry[] = [];
  const towerGoldTrimGeos: THREE.BufferGeometry[] = [];
  const towerBeaconGeos: THREE.BufferGeometry[] = [];
  towerSpecs.forEach(([tx, tz, w, d, h], idx) => {
    // Main glass tower shaft
    const shaft = new THREE.BoxGeometry(w, h, d);
    shaft.translate(tx, h * 0.5, tz);
    towerShaftGeos.push(shaft);

    // Upper setback penthouse tier
    const upperH = h * 0.22;
    const upper = new THREE.BoxGeometry(w * 0.68, upperH, d * 0.68);
    upper.translate(tx, h + upperH * 0.5, tz);
    towerShaftGeos.push(upper);

    // 24K Gold Lobby Podium & Crown Cornices + Spire
    const podium = new THREE.BoxGeometry(w + 2.4, 7.5, d + 2.4);
    podium.translate(tx, 3.75, tz);
    towerGoldTrimGeos.push(podium);

    const crown = new THREE.BoxGeometry(w + 1.2, 2.0, d + 1.2);
    crown.translate(tx, h, tz);
    towerGoldTrimGeos.push(crown);

    if (idx % 2 === 0) {
      const spire = new THREE.ConeGeometry(1.6, 18, 6);
      spire.translate(tx, h + upperH + 9, tz);
      towerGoldTrimGeos.push(spire);
    }

    // Illuminated Penthouse Beacon Band
    const glow = new THREE.BoxGeometry(w * 0.72, 2.2, d * 0.72);
    glow.translate(tx, h + upperH * 0.85, tz);
    towerBeaconGeos.push(glow);
  });
  downtownGroup.add(
    new THREE.Mesh(mergeParts(towerShaftGeos), skyscraperMat),
    new THREE.Mesh(mergeParts(towerGoldTrimGeos), brushedGoldMat),
    new THREE.Mesh(mergeParts(towerBeaconGeos), emissiveWindowsMat)
  );

  // =========================================================================
  // 3. DISTRICT 9: SHERU GRAND PRIX F1 CIRCUIT & GOLDEN STUNT ARENA (395, -196)
  // =========================================================================
  const speedwayGroup = new THREE.Group();
  group.add(speedwayGroup);

  const gpCx = 395;
  const gpCz = -196;
  const gpRxOut = 116;
  const gpRzOut = 86;
  const gpRxIn = 96;
  const gpRzIn = 66;

  // Parametric UV-Mapped Grand Prix F1 Asphalt Ribbon (crisp apex curbs & racing line around the entire oval!)
  const trackSegs = 72;
  const tPos: number[] = [];
  const tUv: number[] = [];
  const tIdx: number[] = [];
  for (let i = 0; i <= trackSegs; i++) {
    const frac = i / trackSegs;
    const a = frac * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    tPos.push(gpCx + c * gpRxIn, 0.09, gpCz + s * gpRzIn);
    tUv.push(0, frac * 22);
    tPos.push(gpCx + c * gpRxOut, 0.09, gpCz + s * gpRzOut);
    tUv.push(1, frac * 22);
    if (i < trackSegs) {
      const b = i * 2;
      tIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  const f1OvalGeo = new THREE.BufferGeometry();
  f1OvalGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
  f1OvalGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tUv, 2));
  f1OvalGeo.setIndex(tIdx);
  f1OvalGeo.computeVertexNormals();
  f1Tex.repeat.set(1, 1);
  const trackMesh = new THREE.Mesh(f1OvalGeo, f1TrackMat);
  trackMesh.receiveShadow = true;
  speedwayGroup.add(trackMesh);

  // Crisp Inner & Outer Red-Gold Track Curbs
  const curbOuter = new THREE.Mesh(new THREE.TorusGeometry(gpRxOut + 0.5, 0.52, 6, 72), redAccentMat);
  curbOuter.rotation.x = Math.PI / 2;
  curbOuter.scale.set(1, (gpRzOut + 0.5) / (gpRxOut + 0.5), 1);
  curbOuter.position.set(gpCx, 0.34, gpCz);
  const curbInner = new THREE.Mesh(new THREE.TorusGeometry(gpRxIn - 0.5, 0.52, 6, 72), goldMat);
  curbInner.rotation.x = Math.PI / 2;
  curbInner.scale.set(1, (gpRzIn - 0.5) / (gpRxIn - 0.5), 1);
  curbInner.position.set(gpCx, 0.34, gpCz);
  speedwayGroup.add(curbOuter, curbInner);

  // FIA Start/Finish Gantry Arch spanning the South Straight (395, 0, -120) with posts cleanly OUTSIDE track!
  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(gpCx, 0, gpCz + 76);
  const gPostL = new THREE.Mesh(new THREE.BoxGeometry(1.8, 12.5, 2.2), steelRackMat);
  gPostL.position.set(0, 6.25, -13.2);
  const gPostR = gPostL.clone();
  gPostR.position.z = 13.2;
  const gBeam = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.6, 28.5), vaultMarbleMat);
  gBeam.position.set(0, 12.5, 0);
  const gGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.45, 29), goldMat);
  gGoldTrim.position.set(0, 13.9, 0);
  gantryGroup.add(gPostL, gPostR, gBeam, gGoldTrim);

  // 5 Animated F1 Start Countdown Lights on Gantry (both sides visible!)
  const f1Lights: THREE.MeshBasicMaterial[] = [];
  for (let li = 0; li < 5; li++) {
    const lMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
    f1Lights.push(lMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 8), lMat);
    bulb.position.set(-1.45, 12.4, -6.4 + li * 3.2);
    gantryGroup.add(bulb);
  }
  speedwayGroup.add(gantryGroup);

  // 2 Grand Tiered VIP Grandstands overlooking the F1 Straights
  [
    { x: gpCx, z: gpCz + 104, rotY: 0 },
    { x: gpCx, z: gpCz - 104, rotY: Math.PI },
  ].forEach((gs) => {
    const stand = new THREE.Group();
    stand.position.set(gs.x, 0, gs.z);
    stand.rotation.y = gs.rotY;
    for (let t = 0; t < 4; t++) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(74, 2.0, 3.6), marbleMat);
      tier.position.set(0, 1.0 + t * 2.0, t * 3.2);
      stand.add(tier);
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(76, 0.9, 16), goldMat);
    canopy.position.set(0, 13.8, 5.2);
    canopy.rotation.x = 0.14;
    stand.add(canopy);
    [-34, 0, 34].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 13.5, 8), steelRackMat);
      pillar.position.set(px, 6.75, 11.2);
      stand.add(pillar);
    });
    speedwayGroup.add(stand);
  });

  // 3 Drivable Golden Mega-Stunt Ramps & Spinning Golden Stunt Boost Rings (1:1 with rules.ts!)
  const stuntRings: THREE.Mesh[] = [];
  GRAND_PRIX_STUNT_RAMPS.forEach((ramp) => {
    const rampGroup = new THREE.Group();
    rampGroup.position.set(ramp.x, 0, ramp.z);
    const yaw = Math.atan2(ramp.dirX, ramp.dirZ);
    rampGroup.rotation.y = yaw;

    const rShape = new THREE.Shape();
    rShape.moveTo(-ramp.length * 0.5, 0);
    rShape.lineTo(ramp.length * 0.5, 0);
    rShape.lineTo(ramp.length * 0.5, ramp.maxHeight);
    rShape.closePath();
    const rGeo = new THREE.ExtrudeGeometry(rShape, {
      depth: ramp.halfWidth * 2,
      bevelEnabled: false,
    });
    rGeo.translate(0, 0, -ramp.halfWidth);
    rGeo.rotateY(-Math.PI / 2);
    const rampMesh = new THREE.Mesh(rGeo, vaultMarbleMat);
    rampMesh.receiveShadow = true;
    rampGroup.add(rampMesh);

    [-ramp.halfWidth, ramp.halfWidth].forEach((rx) => {
      const rail = new THREE.Mesh(
        buildCableStrutGeo(
          new THREE.Vector3(rx, 0.35, -ramp.length * 0.5),
          new THREE.Vector3(rx, ramp.maxHeight + 0.55, ramp.length * 0.5),
          0.32
        ),
        goldMat
      );
      rampGroup.add(rail);
    });

    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.42, 10, 28), neonGoldMat);
    ring.position.set(0, ramp.maxHeight + 4.8, ramp.length * 0.5 + 11);
    rampGroup.add(ring);
    stuntRings.push(ring);

    speedwayGroup.add(rampGroup);
  });

  // =========================================================================
  // 4. DISTRICT 10: ROYAL GOLD DESERT & GREAT 24K GOLD PYRAMIDS (-410, -230)
  // =========================================================================
  const desertGroup = new THREE.Group();
  group.add(desertGroup);

  const desertPlateau = new THREE.Mesh(
    new THREE.CylinderGeometry(150, 162, 0.16, 48),
    desertSandMat
  );
  desertPlateau.position.set(-405, 0.03, -210);
  desertPlateau.receiveShadow = true;
  desertGroup.add(desertPlateau);

  function addGoldPyramid(px: number, pz: number, baseHalf: number, height: number, withBeam = false) {
    const pyrGroup = new THREE.Group();
    pyrGroup.position.set(px, 0, pz);
    const pyrBody = new THREE.Mesh(
      new THREE.ConeGeometry(baseHalf * Math.SQRT2, height, 4),
      sandstoneGoldMat
    );
    pyrBody.rotation.y = Math.PI / 4;
    pyrBody.position.y = height * 0.5;
    pyrGroup.add(pyrBody);

    const capH = height * 0.22;
    const capstone = new THREE.Mesh(
      new THREE.ConeGeometry(baseHalf * 0.22 * Math.SQRT2, capH, 4),
      goldMat
    );
    capstone.rotation.y = Math.PI / 4;
    capstone.position.y = height - capH * 0.5 + 0.15;
    pyrGroup.add(capstone);

    const collar = new THREE.Mesh(new THREE.BoxGeometry(baseHalf * 2.08, 2.6, baseHalf * 2.08), brushedGoldMat);
    collar.position.y = 1.3;
    pyrGroup.add(collar);

    if (withBeam) {
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(2.8, 0), neonCyanMat);
      orb.position.y = height + 4.5;
      pyrGroup.add(orb);
    }
    desertGroup.add(pyrGroup);
  }

  // The Great 24K Gold Pyramid of Sheru + 2 Companion Royal Pyramids (all cleanly inside 605m Ring!)
  addGoldPyramid(-410, -230, 40, 64, true);
  addGoldPyramid(-485, -155, 25, 42, false);
  addGoldPyramid(-325, -285, 24, 38, false);

  // Ceremonial Golden Obelisk Avenue flanking x = -396 and x = -364 (center x = -380 wide open!)
  for (let i = 0; i < 3; i++) {
    const oz = -132 - i * 22;
    [-396, -364].forEach((ox) => {
      const obBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.0, 3.2), vaultMarbleMat);
      obBase.position.set(ox, 1.0, oz);
      const obShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.28, 14, 4), goldMat);
      obShaft.rotation.y = Math.PI / 4;
      obShaft.position.set(ox, 9.0, oz);
      const obTip = new THREE.Mesh(new THREE.ConeGeometry(0.82, 2.2, 4), neonGoldMat);
      obTip.rotation.y = Math.PI / 4;
      obTip.position.set(ox, 17.1, oz);
      desertGroup.add(obBase, obShaft, obTip);
    });
  }

  // Shimmering Turquoise Desert Oasis Lagoon
  const oasisPool = new THREE.Mesh(new THREE.CylinderGeometry(26, 28, 0.3, 32), turquoiseWaterMat);
  oasisPool.position.set(-320, 0.14, -165);
  const oasisRim = new THREE.Mesh(new THREE.TorusGeometry(26.5, 0.7, 8, 36), goldMat);
  oasisRim.rotation.x = Math.PI / 2;
  oasisRim.position.set(-320, 0.35, -165);
  desertGroup.add(oasisPool, oasisRim);

  // =========================================================================
  // 5. DISTRICT 11: ROYALE CASINO STRIP + 74M ANIMATED FERRIS WHEEL (-370, 260)
  // =========================================================================
  const casinoGroup = new THREE.Group();
  group.add(casinoGroup);

  const casinoPlaza = new THREE.Mesh(new THREE.CylinderGeometry(112, 118, 0.16, 48), vaultMarbleMat);
  casinoPlaza.position.set(-372, 0.04, 260);
  casinoPlaza.receiveShadow = true;
  casinoGroup.add(casinoPlaza);

  // GRAND ROYALE GOLD CASINO PALACE (-425, 0, 295) — cleanly inside 605m Ring Expressway!
  const casinoBuilding = new THREE.Group();
  casinoBuilding.position.set(-425, 0, 295);
  casinoGroup.add(casinoBuilding);

  const casMain = new THREE.Mesh(new THREE.BoxGeometry(62, 32, 54), marbleMat);
  casMain.position.y = 16;
  const casCrown = new THREE.Mesh(new THREE.BoxGeometry(66, 3.4, 58), goldMat);
  casCrown.position.y = 33;
  const casDome = new THREE.Mesh(
    new THREE.SphereGeometry(18, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
    goldMat
  );
  casDome.position.y = 34.5;
  // Grounded Luxury Porte-Cochere Arrival Canopy attached flush to East (+X) Facade with 4 24K Gold Pillars!
  const casCanopy = new THREE.Mesh(new THREE.BoxGeometry(11, 1.3, 28), goldMat);
  casCanopy.position.set(36, 8.2, 0);
  [-12, -4, 4, 12].forEach((cz) => {
    const cPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 8.2, 10), goldMat);
    cPillar.position.set(40.5, 4.1, cz);
    casinoBuilding.add(cPillar);
  });
  const casNeonSign = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.5, 36), neonMagentaMat);
  casNeonSign.position.set(31.5, 25, 0);
  const casNeonLine = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 48), neonCyanMat);
  casNeonLine.position.set(31.5, 19.5, 0);
  casinoBuilding.add(casMain, casCrown, casDome, casCanopy, casNeonSign, casNeonLine);

  // THE SHERU EYE — Colossal 74m Animated Rotating Golden Ferris Wheel (-318, 0, 282)!
  const ferrisGroup = new THREE.Group();
  ferrisGroup.position.set(-318, 0, 282);
  ferrisGroup.rotation.y = Math.PI * 0.18;
  casinoGroup.add(ferrisGroup);

  const wheelCenterY = 40;
  const wheelRadius = 32;
  [-4.6, 4.6].forEach((fz) => {
    const legA = new THREE.Mesh(
      buildCableStrutGeo(new THREE.Vector3(-18, 0, fz * 1.4), new THREE.Vector3(0, wheelCenterY, fz), 1.15),
      goldMat
    );
    const legB = new THREE.Mesh(
      buildCableStrutGeo(new THREE.Vector3(18, 0, fz * 1.4), new THREE.Vector3(0, wheelCenterY, fz), 1.15),
      goldMat
    );
    ferrisGroup.add(legA, legB);
  });
  const ferrisBasePlat = new THREE.Mesh(new THREE.BoxGeometry(44, 1.6, 18), marbleMat);
  ferrisBasePlat.position.y = 0.8;
  ferrisGroup.add(ferrisBasePlat);

  const ferrisWheelSpinner = new THREE.Group();
  ferrisWheelSpinner.position.set(0, wheelCenterY, 0);
  ferrisGroup.add(ferrisWheelSpinner);

  [-2.2, 2.2].forEach((rz) => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, 0.72, 10, 48), goldMat);
    rim.position.z = rz;
    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius * 0.72, 0.36, 8, 40), neonCyanMat);
    innerRim.position.z = rz;
    ferrisWheelSpinner.add(rim, innerRim);
  });
  const ferrisHub = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 9.8, 18), goldMat);
  ferrisHub.rotation.x = Math.PI / 2;
  ferrisWheelSpinner.add(ferrisHub);

  const gondolaPivots: THREE.Group[] = [];
  const spokeGeos: THREE.BufferGeometry[] = [];
  const gondolaCount = 16;
  const podGeo = new THREE.CapsuleGeometry(1.55, 1.8, 6, 10);
  const podBandGeo = new THREE.TorusGeometry(1.62, 0.16, 6, 14);
  for (let i = 0; i < gondolaCount; i++) {
    const ang = (i / gondolaCount) * Math.PI * 2;
    const gx = Math.cos(ang) * wheelRadius;
    const gy = Math.sin(ang) * wheelRadius;
    [-2.0, 2.0].forEach((sz) => {
      spokeGeos.push(
        buildCableStrutGeo(new THREE.Vector3(0, 0, sz), new THREE.Vector3(gx, gy, sz), 0.22)
      );
    });
    const gPivot = new THREE.Group();
    gPivot.position.set(gx, gy, 0);
    const pod = new THREE.Mesh(podGeo, i % 2 === 0 ? emissiveWindowsMat : neonMagentaMat);
    pod.position.y = -2.2;
    const podRing = new THREE.Mesh(podBandGeo, goldMat);
    podRing.rotation.x = Math.PI / 2;
    podRing.position.y = -2.2;
    gPivot.add(pod, podRing);
    ferrisWheelSpinner.add(gPivot);
    gondolaPivots.push(gPivot);
  }
  ferrisWheelSpinner.add(new THREE.Mesh(mergeParts(spokeGeos), brushedGoldMat));

  // 50m Dancing Musical Gold Water Fountain Lagoon (-368, 0.15, 224)
  const fountainCx = -368;
  const fountainCz = 224;
  const fountainPool = new THREE.Mesh(new THREE.CylinderGeometry(23, 25, 0.35, 36), turquoiseWaterMat);
  fountainPool.position.set(fountainCx, 0.15, fountainCz);
  const fountainRim = new THREE.Mesh(new THREE.TorusGeometry(23.6, 0.72, 10, 40), goldMat);
  fountainRim.rotation.x = Math.PI / 2;
  fountainRim.position.set(fountainCx, 0.45, fountainCz);
  casinoGroup.add(fountainPool, fountainRim);

  const jetCount = 24;
  const fountainJetGeo = new THREE.CylinderGeometry(0.32, 0.68, 1, 8);
  fountainJetGeo.translate(0, 0.5, 0);
  const fountainJetMat = new THREE.MeshBasicMaterial({
    color: 0xbaf4ff,
    transparent: true,
    opacity: 0.82,
  });
  const fountainJetsMesh = new THREE.InstancedMesh(fountainJetGeo, fountainJetMat, jetCount);
  fountainJetsMesh.frustumCulled = false;
  casinoGroup.add(fountainJetsMesh);

  // =========================================================================
  // 6. DISTRICT 12: BILLIONAIRE MEGA-YACHT RIVIERA & BEACH CLUB (365, 295)
  //    Cleanly tucked INSIDE the 605m Coastal Ring Expressway — ZERO road over water!
  // =========================================================================
  const marinaGroup = new THREE.Group();
  group.add(marinaGroup);

  const beachTerrace = new THREE.Mesh(new THREE.CylinderGeometry(122, 130, 0.14, 42), desertSandMat);
  beachTerrace.position.set(365, 0.03, 295);
  beachTerrace.receiveShadow = true;
  marinaGroup.add(beachTerrace);

  const marinaBasin = new THREE.Mesh(new THREE.CylinderGeometry(72, 74, 0.22, 36), turquoiseWaterMat);
  marinaBasin.position.set(402, 0.12, 326);
  marinaGroup.add(marinaBasin);

  // 3 Marble & Gold Marina Piers
  for (let p = 0; p < 3; p++) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.9, 52), marbleMat);
    pier.position.set(368 + p * 32, 0.48, 316);
    const pierTrim = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.25, 52.4), goldMat);
    pierTrim.position.set(368 + p * 32, 0.96, 316);
    marinaGroup.add(pier, pierTrim);
  }

  // 3 Sculpted Multi-Deck Luxury Superyachts (Pearl-White, Teak & 24K Gold!)
  const superyachts: THREE.Group[] = [];
  [
    { x: 384, z: 326, len: 54, rotY: 0.12 },
    { x: 416, z: 338, len: 60, rotY: -0.08 },
    { x: 446, z: 314, len: 46, rotY: -0.22 },
  ].forEach((ys) => {
    const yg = new THREE.Group();
    yg.position.set(ys.x, 0.5, ys.z);
    yg.rotation.y = ys.rotY;
    const s = ys.len / 56;

    const hull = new THREE.Mesh(new THREE.BoxGeometry(10.5 * s, 4.4 * s, 38 * s), yachtWhiteMat);
    hull.position.y = 2.0 * s;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(7.4 * s, 16 * s, 4), yachtWhiteMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1, 0.45, 1);
    bow.position.set(0, 2.3 * s, 25 * s);
    const goldHullStripe = new THREE.Mesh(new THREE.BoxGeometry(10.8 * s, 0.55 * s, 38.4 * s), goldMat);
    goldHullStripe.position.y = 3.6 * s;
    const teakDeck = new THREE.Mesh(new THREE.BoxGeometry(9.8 * s, 0.22 * s, 36 * s), teakWoodMat);
    teakDeck.position.y = 4.3 * s;

    const deck1 = new THREE.Mesh(new THREE.BoxGeometry(8.6 * s, 3.2 * s, 24 * s), yachtWhiteMat);
    deck1.position.set(0, 5.9 * s, -2 * s);
    const win1 = new THREE.Mesh(new THREE.BoxGeometry(8.9 * s, 1.4 * s, 20 * s), tintedGlassMat);
    win1.position.set(0, 6.0 * s, -1.5 * s);
    const deck2 = new THREE.Mesh(new THREE.BoxGeometry(6.8 * s, 2.8 * s, 15 * s), yachtWhiteMat);
    deck2.position.set(0, 8.8 * s, -3 * s);
    const win2 = new THREE.Mesh(new THREE.BoxGeometry(7.1 * s, 1.2 * s, 11 * s), tintedGlassMat);
    win2.position.set(0, 9.0 * s, -2 * s);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.42 * s, 7.5 * s, 8), goldMat);
    mast.position.set(0, 13.5 * s, -3.5 * s);

    const heliPad = new THREE.Mesh(new THREE.CylinderGeometry(3.2 * s, 3.2 * s, 0.16 * s, 16), vaultMarbleMat);
    heliPad.position.set(0, 4.48 * s, -14.5 * s);
    const heliRing = new THREE.Mesh(new THREE.TorusGeometry(2.7 * s, 0.16 * s, 6, 20), goldMat);
    heliRing.rotation.x = Math.PI / 2;
    heliRing.position.set(0, 4.58 * s, -14.5 * s);

    yg.add(hull, bow, goldHullStripe, teakDeck, deck1, win1, deck2, win2, mast, heliPad, heliRing);
    marinaGroup.add(yg);
    superyachts.push(yg);
  });

  // Infinity Palm Beach Club Pavilion (305, 0, 260)
  const clubFloor = new THREE.Mesh(new THREE.BoxGeometry(44, 0.5, 32), marbleMat);
  clubFloor.position.set(305, 0.25, 255);
  const clubPool = new THREE.Mesh(new THREE.BoxGeometry(26, 0.25, 15), turquoiseWaterMat);
  clubPool.position.set(305, 0.52, 255);
  const clubCanopy = new THREE.Mesh(new THREE.BoxGeometry(40, 0.8, 12), yachtWhiteMat);
  clubCanopy.position.set(305, 6.2, 242);
  const clubTrim = new THREE.Mesh(new THREE.BoxGeometry(41, 0.35, 12.6), goldMat);
  clubTrim.position.set(305, 6.7, 242);
  marinaGroup.add(clubFloor, clubPool, clubCanopy, clubTrim);

  // =========================================================================
  // 7. DISTRICT 13: 188M GOLDEN SUSPENSION BRIDGE, MEGA-COLOSSEUM & LIGHTHOUSE
  // =========================================================================
  const southGroup = new THREE.Group();
  group.add(southGroup);

  // A. 188m Golden Cable-Stayed Suspension Bridge (z = 224 .. 412, matching evaluateSouthBridgeY 1:1!)
  const bridgeSegs = 32;
  const spanLen = SOUTH_BRIDGE_BOUNDS.endZ - SOUTH_BRIDGE_BOUNDS.startZ;
  const segLen = spanLen / bridgeSegs;
  const deckGeo = new THREE.BoxGeometry(SOUTH_BRIDGE_BOUNDS.halfWidth * 2, 1.4, segLen + 0.5);
  const railSideGeo = new THREE.BoxGeometry(0.45, 1.25, segLen + 0.5);

  for (let i = 0; i < bridgeSegs; i++) {
    const z0 = SOUTH_BRIDGE_BOUNDS.startZ + i * segLen;
    const z1 = z0 + segLen;
    const zMid = (z0 + z1) * 0.5;
    const y0 = evaluateSouthBridgeY(z0);
    const y1 = evaluateSouthBridgeY(z1);
    const yMid = (y0 + y1) * 0.5;
    const pitch = -Math.atan2(y1 - y0, segLen);

    const segGroup = new THREE.Group();
    segGroup.position.set(0, yMid - 0.7, zMid);
    segGroup.rotation.x = pitch;

    const deck = new THREE.Mesh(deckGeo, vaultMarbleMat);
    deck.receiveShadow = true;
    segGroup.add(deck);

    [-SOUTH_BRIDGE_BOUNDS.halfWidth + 0.35, SOUTH_BRIDGE_BOUNDS.halfWidth - 0.35].forEach((rx) => {
      const rail = new THREE.Mesh(railSideGeo, goldMat);
      rail.position.set(rx, 1.28, 0);
      segGroup.add(rail);
    });
    southGroup.add(segGroup);
  }

  // Twin Monumental 62m 24K Gold H-Frame Suspension Towers + Fan-Array Tension Cables!
  const cableGeos: THREE.BufferGeometry[] = [];
  [276, 360].forEach((tz) => {
    const deckY = evaluateSouthBridgeY(tz);
    [-12.6, 12.6].forEach((tx) => {
      const towerLeg = new THREE.Mesh(new THREE.BoxGeometry(3.2, 62, 3.8), goldMat);
      towerLeg.position.set(tx, 31, tz);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.8, 7.5, 4), neonGoldMat);
      spire.rotation.y = Math.PI / 4;
      spire.position.set(tx, 65.5, tz);
      southGroup.add(towerLeg, spire);

      // Fan-array of 8 golden suspension cables on both sides of each tower!
      for (let c = 1; c <= 4; c++) {
        const anchorTop = new THREE.Vector3(tx, 58 - c * 4.5, tz);
        [-1, 1].forEach((dir) => {
          const anchorZ = Math.max(
            SOUTH_BRIDGE_BOUNDS.startZ + 6,
            Math.min(SOUTH_BRIDGE_BOUNDS.endZ - 6, tz + dir * c * 11)
          );
          const anchorBot = new THREE.Vector3(tx * 0.9, evaluateSouthBridgeY(anchorZ) + 0.5, anchorZ);
          cableGeos.push(buildCableStrutGeo(anchorTop, anchorBot, 0.16));
        });
      }
    });
    // Cross-beams tying H-frame tower above road clearance
    [deckY + 14, 48, 59].forEach((by) => {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(27.5, 2.4, 2.8), brushedGoldMat);
      cross.position.set(0, by, tz);
      southGroup.add(cross);
    });
  });
  southGroup.add(new THREE.Mesh(mergeParts(cableGeos), brushedGoldMat));

  // B. SHERU MEGA-COLOSSEUM ARENA (0, 0, 525) — Classical-Billionaire Stadium!
  const coloGroup = new THREE.Group();
  coloGroup.position.set(0, 0, 525);
  southGroup.add(coloGroup);

  // Illuminated Emerald Championship Pitch & Gold Center Seal
  const pitch = new THREE.Mesh(new THREE.CylinderGeometry(42, 42, 0.18, 40), pitchGreenMat);
  pitch.position.y = 0.08;
  pitch.receiveShadow = true;
  const centerCircle = new THREE.Mesh(new THREE.RingGeometry(8.5, 9.6, 32), goldMat);
  centerCircle.rotation.x = -Math.PI / 2;
  centerCircle.position.y = 0.2;
  coloGroup.add(pitch, centerCircle);

  // 3-Tier Open-Air Marble & Gold Colosseum Wall Arcs (leaving wide 22m open North Entrance at z = -54!)
  const coloWallGeos: THREE.BufferGeometry[] = [];
  const coloGoldGeos: THREE.BufferGeometry[] = [];
  const coloCols = 32;
  const coloRadius = 54;
  for (let i = 0; i < coloCols; i++) {
    const ang = (i / coloCols) * Math.PI * 2;
    const cx = Math.sin(ang) * coloRadius;
    const cz = Math.cos(ang) * coloRadius;
    // Leave wide open ceremonial entrance facing North (-Z, ang near Math.PI)
    if (cz < -46 && Math.abs(cx) < 16) continue;

    const pillar = new THREE.BoxGeometry(3.8, 28, 7.5);
    pillar.rotateY(ang);
    pillar.translate(cx, 14, cz);
    coloWallGeos.push(pillar);

    const tierRing = new THREE.BoxGeometry(10.8, 2.2, 8.2);
    tierRing.rotateY(ang);
    tierRing.translate(cx, 28.5, cz);
    coloGoldGeos.push(tierRing);
  }
  coloGroup.add(
    new THREE.Mesh(mergeParts(coloWallGeos), marbleMat),
    new THREE.Mesh(mergeParts(coloGoldGeos), goldMat)
  );

  // 4 Towering Stadium Floodlight Pylons
  [
    [-42, -42],
    [42, -42],
    [-42, 42],
    [42, 42],
  ].forEach(([lx, lz]) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, 46, 8), steelRackMat);
    mast.position.set(lx, 23, lz);
    const bank = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.2, 1.8), emissiveWindowsMat);
    bank.position.set(lx, 46, lz);
    bank.lookAt(0, 12, 525);
    coloGroup.add(mast, bank);
  });

  // C. SOVEREIGN GOLDEN LIGHTHOUSE AT FAR SOUTH TIP (0, 0, 645) WITH ROTATING LIGHT BEAM!
  const lhGroup = new THREE.Group();
  lhGroup.position.set(0, 0, 645);
  southGroup.add(lhGroup);

  const lhTower = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 7.6, 44, 16), marbleMat);
  lhTower.position.y = 22;
  const lhBand1 = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.2, 5.5, 16), goldMat);
  lhBand1.position.y = 20;
  const lhBand2 = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 5.0, 5.5, 16), goldMat);
  lhBand2.position.y = 35;
  const lhLantern = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 5.2, 14), neonGoldMat);
  lhLantern.position.y = 46.5;
  const lhCap = new THREE.Mesh(new THREE.ConeGeometry(4.6, 5.5, 14), goldMat);
  lhCap.position.y = 51.8;
  lhGroup.add(lhTower, lhBand1, lhBand2, lhLantern, lhCap);

  const lighthouseBeamPivot = new THREE.Group();
  lighthouseBeamPivot.position.set(0, 46.5, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe484,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  [-1, 1].forEach((dir) => {
    const beamCone = new THREE.Mesh(new THREE.ConeGeometry(16, 120, 14, 1, true), beamMat);
    beamCone.rotation.x = dir * (Math.PI / 2);
    beamCone.position.z = dir * 60;
    lighthouseBeamPivot.add(beamCone);
  });
  lhGroup.add(lighthouseBeamPivot);

  // =========================================================================
  // 8. 260 INSTANCED TROPICAL PALM TREES & 128 BOULEVARD STREETLAMPS (2 DRAW CALLS EACH!)
  // =========================================================================
  const palmPositions: Array<{ x: number; z: number; scale: number; rotY: number; tint: number }> = [];

  // Ring Expressway Scenic Palm Lining (outer & inner rim)
  for (let i = 0; i < 96; i++) {
    const ang = (i / 96) * Math.PI * 2;
    const r = i % 2 === 0 ? RING_HIGHWAY_RADIUS + 20 : RING_HIGHWAY_RADIUS - 20;
    const px = Math.cos(ang) * r;
    const pz = Math.sin(ang) * r;
    // Keep clear of cardinal road intersections
    if (Math.abs(px) < 26 || Math.abs(pz - 78) < 22) continue;
    palmPositions.push({ x: px, z: pz, scale: 0.88 + (i % 5) * 0.09, rotY: i * 1.1, tint: i % 3 });
  }
  // Riviera Palm Beach Grove (cleanly clear of marina water & expressways!)
  for (let i = 0; i < 56; i++) {
    const ang = (i / 56) * Math.PI * 2;
    const r = 78 + (i % 4) * 12;
    const px = 365 + Math.cos(ang) * r;
    const pz = 295 + Math.sin(ang) * r;
    if (Math.hypot(px - 402, pz - 326) < 78) continue;
    if (Math.abs(px - 340) < 16) continue;
    palmPositions.push({ x: px, z: pz, scale: 0.92 + (i % 4) * 0.11, rotY: i * 0.85, tint: i % 3 });
  }
  // Desert Oasis Palms
  for (let i = 0; i < 32; i++) {
    const ang = (i / 32) * Math.PI * 2;
    const r = 31 + (i % 3) * 7;
    palmPositions.push({
      x: -320 + Math.cos(ang) * r,
      z: -165 + Math.sin(ang) * r,
      scale: 0.85 + (i % 4) * 0.1,
      rotY: i * 1.3,
      tint: i % 3,
    });
  }
  // Outer Scenic Parkland Palms between Core & Outer Districts
  for (let i = 0; i < 84; i++) {
    const ang = (i / 84) * Math.PI * 2 + 0.18;
    const r = 275 + ((i * 53) % 210);
    const px = Math.cos(ang) * r;
    const pz = Math.sin(ang) * r;
    if (Math.abs(px) < 34 || Math.abs(pz - 78) < 26) continue;
    if (Math.hypot(px - 395, pz + 196) < 130) continue;
    if (Math.hypot(px + 405, pz + 210) < 155) continue;
    if (Math.hypot(px + 372, pz - 260) < 126) continue;
    if (Math.hypot(px - 365, pz - 295) < 130) continue;
    palmPositions.push({ x: px, z: pz, scale: 0.9 + (i % 5) * 0.1, rotY: i * 0.77, tint: i % 3 });
  }

  // Sculpted Palm Trunk + Lush 8-Frond Arching Canopy InstancedMeshes
  const palmTrunkGeo = new THREE.CylinderGeometry(0.28, 0.58, 11.5, 7);
  palmTrunkGeo.translate(0, 5.75, 0);
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5530, roughness: 0.86, metalness: 0.04 });

  const frondParts: THREE.BufferGeometry[] = [];
  for (let f = 0; f < 8; f++) {
    const a = (f / 8) * Math.PI * 2;
    // Inner arching leaf segment + outer drooping frond tip for organic palm silhouette!
    const inner = new THREE.BoxGeometry(3.2, 0.16, 1.15);
    inner.rotateZ(0.24);
    inner.translate(1.5, 11.6, 0);
    inner.rotateY(a);
    frondParts.push(inner);

    const outer = new THREE.ConeGeometry(0.72, 3.4, 4);
    outer.scale(1.0, 1.0, 0.28);
    outer.rotateZ(-Math.PI * 0.64);
    outer.translate(4.1, 10.9, 0);
    outer.rotateY(a);
    frondParts.push(outer);
  }
  const palmCrownGeo = mergeParts(frondParts);
  const palmCrownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.05 });

  const palmTrunksInst = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmPositions.length);
  const palmCrownsInst = new THREE.InstancedMesh(palmCrownGeo, palmCrownMat, palmPositions.length);
  const palmTints = [0x228b3b, 0x2ea043, 0x4ca832];

  palmPositions.forEach((p, idx) => {
    _dummy.position.set(p.x, 0, p.z);
    _dummy.rotation.set(0.04, p.rotY, 0.05);
    _dummy.scale.setScalar(p.scale);
    _dummy.updateMatrix();
    palmTrunksInst.setMatrixAt(idx, _dummy.matrix);
    palmCrownsInst.setMatrixAt(idx, _dummy.matrix);
    _tmpColor.setHex(palmTints[p.tint]);
    palmCrownsInst.setColorAt(idx, _tmpColor);
  });
  palmTrunksInst.instanceMatrix.needsUpdate = true;
  palmCrownsInst.instanceMatrix.needsUpdate = true;
  if (palmCrownsInst.instanceColor) palmCrownsInst.instanceColor.needsUpdate = true;
  palmTrunksInst.computeBoundingSphere();
  palmCrownsInst.computeBoundingSphere();
  group.add(palmTrunksInst, palmCrownsInst);

  // 128 Instanced 24K Gold Boulevard Streetlamps along Ring Expressway & Downtown
  const lampCoords: Array<[number, number]> = [];
  for (let i = 0; i < 64; i++) {
    const ang = (i / 64) * Math.PI * 2;
    lampCoords.push([
      Math.cos(ang) * (RING_HIGHWAY_RADIUS + 12.2),
      Math.sin(ang) * (RING_HIGHWAY_RADIUS + 12.2),
    ]);
  }
  for (let z = -250; z >= -510; z -= 24) {
    lampCoords.push([-13.5, z], [13.5, z]);
  }
  for (let x = -480; x <= 480; x += 48) {
    if (Math.abs(x) < 180) continue;
    lampCoords.push([x, 66], [x, 90]);
  }

  const lampPoleGeo = new THREE.CylinderGeometry(0.14, 0.24, 8.8, 6);
  lampPoleGeo.translate(0, 4.4, 0);
  const lampBulbGeo = new THREE.SphereGeometry(0.58, 8, 8);
  lampBulbGeo.translate(0, 9.1, 0);
  const lampPolesInst = new THREE.InstancedMesh(lampPoleGeo, brushedGoldMat, lampCoords.length);
  const lampBulbsInst = new THREE.InstancedMesh(lampBulbGeo, neonGoldMat, lampCoords.length);
  lampCoords.forEach(([lx, lz], idx) => {
    _dummy.position.set(lx, 0, lz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    lampPolesInst.setMatrixAt(idx, _dummy.matrix);
    lampBulbsInst.setMatrixAt(idx, _dummy.matrix);
  });
  lampPolesInst.instanceMatrix.needsUpdate = true;
  lampBulbsInst.instanceMatrix.needsUpdate = true;
  lampPolesInst.computeBoundingSphere();
  lampBulbsInst.computeBoundingSphere();
  group.add(lampPolesInst, lampBulbsInst);

  // =========================================================================
  // 9. DISTANT HORIZON ARCHIPELAGO ISLANDS (Rich Panoramic Jet Flying Skyline!)
  // =========================================================================
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c5346, roughness: 0.9, metalness: 0.05 });
  const archipelago: Array<[number, number, number, number]> = [
    [980, -520, 120, 74],
    [-1020, -480, 135, 86],
    [960, 680, 115, 62],
    [-980, 660, 128, 70],
  ];
  archipelago.forEach(([ix, iz, rad, peakH]) => {
    const islandMesh = new THREE.Mesh(new THREE.ConeGeometry(rad, peakH, 9), rockMat);
    islandMesh.position.set(ix, peakH * 0.4 - 2, iz);
    const goldMon = new THREE.Mesh(new THREE.ConeGeometry(12, 34, 4), goldMat);
    goldMon.position.set(ix, peakH * 0.8 + 12, iz);
    group.add(islandMesh, goldMon);
  });

  // Outer Scenic Golden Seawall Beacon Towers at the 8 Compass Points of ISLAND_RADIUS
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const bx = Math.cos(a) * (ISLAND_RADIUS - 8);
    const bz = Math.sin(a) * (ISLAND_RADIUS - 8);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.8, 16, 8), goldMat);
    pillar.position.set(bx, 8, bz);
    const crown = new THREE.Mesh(new THREE.OctahedronGeometry(2.4, 0), neonGoldMat);
    crown.position.set(bx, 18, bz);
    group.add(pillar, crown);
  }

  return {
    group,
    updateOuterWorld(_dt: number, elapsed: number) {
      // 1. Rotate Burj Sheru 24K Gold Crown Halo
      burjCrownHalo.rotation.z = elapsed * 0.35;

      // 2. Rotate 74m Sheru Eye Giant Ferris Wheel while keeping all 16 VIP gondolas level!
      const wheelAngle = elapsed * 0.16;
      ferrisWheelSpinner.rotation.z = wheelAngle;
      for (let i = 0; i < gondolaPivots.length; i++) {
        gondolaPivots[i].rotation.z = -wheelAngle;
      }

      // 3. Choreographed Musical Dancing Fountain Jets at Royale Casino Strip
      for (let i = 0; i < jetCount; i++) {
        const ang = (i / jetCount) * Math.PI * 2;
        const ringR = i % 2 === 0 ? 15.0 : 8.2;
        const jx = fountainCx + Math.cos(ang) * ringR;
        const jz = fountainCz + Math.sin(ang) * ringR;
        const wave = 0.5 + 0.5 * Math.sin(elapsed * 2.8 + i * 0.55);
        const jetH = 2.8 + wave * (i % 2 === 0 ? 11.5 : 15.5);
        _dummy.position.set(jx, 0.35, jz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, jetH, 1);
        _dummy.updateMatrix();
        fountainJetsMesh.setMatrixAt(i, _dummy.matrix);
      }
      fountainJetsMesh.instanceMatrix.needsUpdate = true;

      // 4. Gently Bob Luxury Superyachts on Riviera Marina Basin
      for (let i = 0; i < superyachts.length; i++) {
        const y = superyachts[i];
        y.position.y = 0.5 + Math.sin(elapsed * 1.1 + i * 2.1) * 0.22;
        y.rotation.z = Math.sin(elapsed * 0.8 + i) * 0.018;
      }

      // 5. Animate F1 Start/Finish Gantry Lights (Red countdown -> Green GO!)
      const cycle = elapsed % 6.0;
      const isGreen = cycle > 4.2;
      for (let i = 0; i < f1Lights.length; i++) {
        if (isGreen) {
          f1Lights[i].color.setHex(0x22ff66);
        } else {
          const lit = cycle > i * 0.72 + 0.3;
          f1Lights[i].color.setHex(lit ? 0xff2222 : 0x331111);
        }
      }

      // 6. Spin Grand Prix Golden Stunt Boost Rings
      for (let i = 0; i < stuntRings.length; i++) {
        stuntRings[i].rotation.z = elapsed * 1.6 + i;
      }

      // 7. Sweep Sovereign Golden Lighthouse Beam across the Golden Coin Sea
      lighthouseBeamPivot.rotation.y = elapsed * 0.65;
    },
  };
}
