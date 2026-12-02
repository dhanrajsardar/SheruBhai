import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createVehicleRig, VehicleRig } from './vehicles';
import { getGroundHeightAt } from '../rules';

export interface BodyguardActor {
  root: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  x: number;
  z: number;
  yaw: number;
  walkPhase: number;
  slotOffset: THREE.Vector2;
  guardStyle: number;
  stationary?: boolean;
  baseY?: number;
}

export interface CrowdNpcActor {
  root: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  phoneGlow: THREE.Mesh;
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  yaw: number;
  cheerTimer: number;
  wanderPhase: number;
}

export interface RivalNpcActor {
  name: string;
  title: string;
  root: THREE.Group;
  ringMesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  defeatedCooldown: number;
}

export interface NpcWorldSystem {
  group: THREE.Group;
  bodyguards: BodyguardActor[];
  convoySedans: Array<{ rig: VehicleRig; x: number; y: number; z: number; yaw: number }>;
  crowd: CrowdNpcActor[];
  rivals: RivalNpcActor[];
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    playerYaw: number,
    inVehicle: boolean,
    inJet: boolean,
    bodyguardsEnabled: boolean,
    cashRainActive: boolean,
    onCrowdCheer: (count: number) => void
  ) => { nearRival: RivalNpcActor | null };
}

interface LoftSection {
  y: number;
  rx: number;
  rz: number;
  cx?: number;
  cz?: number;
  squareness?: number;
  crease?: number;
}

function prepGeo(geo: THREE.BufferGeometry, matrix?: THREE.Matrix4): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (matrix) g.applyMatrix4(matrix);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return g;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged ?? new THREE.BoxGeometry(0.01, 0.01, 0.01);
}

function createLoftedTube(sections: LoftSection[], radialSegs = 14): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const cols = radialSegs + 1;

  for (let r = 0; r < sections.length; r++) {
    const s = sections[r];
    const cx = s.cx ?? 0;
    const cz = s.cz ?? 0;
    const sq = s.squareness ?? 0;
    const crease = s.crease ?? 0;
    const v = r / Math.max(1, sections.length - 1);

    for (let c = 0; c <= radialSegs; c++) {
      const u = c / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      let px = cosT * s.rx;
      let pz = sinT * s.rz;

      if (sq > 0) {
        const exp = 1 - sq * 0.42;
        px = Math.sign(cosT) * Math.pow(Math.abs(cosT), exp) * s.rx;
        pz = Math.sign(sinT) * Math.pow(Math.abs(sinT), exp) * s.rz;
      }

      if (crease > 0 && Math.abs(cosT) < 0.25) {
        const factor = 1 - Math.abs(cosT) / 0.25;
        pz += Math.sign(sinT) * crease * factor;
      }

      positions.push(cx + px, s.y, cz + pz);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < sections.length - 1; r++) {
    for (let c = 0; c < radialSegs; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface HumanBuildOptions {
  suitColor: number;
  lapelColor?: number;
  shirtColor: number;
  tieColor: number;
  skinColor: number;
  hairColor: number;
  scale?: number;
  isEliteBodyguard?: boolean;
  hairStyle?: 0 | 1 | 2 | 3;
  hasBeard?: boolean;
  hasSunglasses?: boolean;
  hasEarpiece?: boolean;
  hasPhone?: boolean;
  hasGoldCrown?: boolean;
  contactShadowTexture?: THREE.Texture;
}

/**
 * Builds a high-craft articulated sculpted human character.
 * When `isEliteBodyguard` is true, crafts a broad-shouldered Secret-Service luxury VIP agent
 * with tailored V-taper black Italian suit, beveled lapels, crisp dress shirt & knotted silk tie
 * with 24K gold tie bar & Sheru-VIP lapel pin, folded white pocket square, wristwatch, 5-fingered hands,
 * sculpted jawline/ears/hair, curved mirror-black aviator sunglasses, coiled acoustic earpiece,
 * and gleaming black cap-toe Oxford dress shoes!
 */
function buildSculptedHuman(opts: HumanBuildOptions): {
  root: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  phoneGlow: THREE.Mesh;
} {
  const root = new THREE.Group();
  const s = opts.scale ?? 1;
  root.scale.setScalar(s);

  const elite = Boolean(opts.isEliteBodyguard);

  const suitMat = new THREE.MeshStandardMaterial({
    color: opts.suitColor,
    roughness: elite ? 0.56 : 0.65,
    metalness: elite ? 0.1 : 0.06,
  });
  const lapelMat = new THREE.MeshStandardMaterial({
    color: opts.lapelColor ?? (elite ? 0x0b0c10 : opts.suitColor),
    roughness: 0.34,
    metalness: 0.18,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: opts.shirtColor,
    roughness: 0.48,
  });
  const tieMat = new THREE.MeshStandardMaterial({
    color: opts.tieColor,
    roughness: 0.32,
    metalness: 0.14,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: opts.skinColor,
    roughness: 0.62,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: opts.hairColor,
    roughness: 0.78,
  });
  const shoeMat = new THREE.MeshPhysicalMaterial({
    color: 0x101012,
    roughness: 0.18,
    metalness: 0.16,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const goldAccentMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4c430,
    metalness: 0.95,
    roughness: 0.18,
    clearcoat: 0.75,
  });
  const silverAccentMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4ee,
    metalness: 0.92,
    roughness: 0.2,
  });
  const shadesLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x07090d,
    roughness: 0.06,
    metalness: 0.68,
    clearcoat: 1.0,
  });

  // Grounded soft contact shadow under shoes
  if (opts.contactShadowTexture) {
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 18),
      new THREE.MeshBasicMaterial({
        map: opts.contactShadowTexture,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.022;
    root.add(shadow);
  }

  const m = new THREE.Matrix4();

  // =========================================================================
  // 1. SCULPTED LEGS: PRESSED-CREASE TAILORED TROUSERS & GLOSSY OXFORD SHOES
  // =========================================================================
  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * (elite ? 0.132 : 0.122), 0.93, 0);

    const trouserGeo = createLoftedTube(
      [
        { y: -0.785, rx: 0.064, rz: 0.072, cx: side * 0.01, cz: 0.004, crease: 0.012 },
        { y: -0.62, rx: 0.074, rz: 0.082, cx: side * 0.008, cz: 0.0, crease: 0.012 },
        { y: -0.43, rx: 0.084, rz: 0.092, cx: side * 0.005, cz: 0.005, crease: 0.01 },
        { y: -0.2, rx: 0.098, rz: 0.106, cx: side * 0.002, cz: 0.004, crease: 0.008 },
        { y: 0.02, rx: 0.108, rz: 0.114, cx: 0, cz: 0, crease: 0.004 },
      ],
      14
    );
    const pantMesh = new THREE.Mesh(trouserGeo, suitMat);
    pantMesh.castShadow = true;
    leg.add(pantMesh);

    // Sculpted glossy Oxford dress shoe (ankle quarter + vamp + sleek almond toe + heel)
    const shoeParts: THREE.BufferGeometry[] = [];
    const ankle = new THREE.CylinderGeometry(0.052, 0.058, 0.14, 12);
    m.makeTranslation(side * 0.01, -0.85, -0.022);
    shoeParts.push(prepGeo(ankle, m));
    ankle.dispose();

    const vamp = new THREE.SphereGeometry(0.064, 12, 10);
    m.compose(
      new THREE.Vector3(side * 0.012, -0.878, 0.052),
      new THREE.Quaternion(),
      new THREE.Vector3(0.92, 0.72, 1.95)
    );
    shoeParts.push(prepGeo(vamp, m));
    vamp.dispose();

    const sole = new THREE.BoxGeometry(0.112, 0.024, 0.285);
    m.makeTranslation(side * 0.012, -0.916, 0.048);
    shoeParts.push(prepGeo(sole, m));
    sole.dispose();

    const shoeMesh = new THREE.Mesh(mergeParts(shoeParts), shoeMat);
    shoeMesh.castShadow = true;
    leg.add(shoeMesh);
    return leg;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  root.add(leftLeg, rightLeg);

  // =========================================================================
  // 2. ATHLETIC V-TAPER BESPOKE SUIT JACKET, LAPELS, SHIRT, TIE & ACCESSORIES
  // =========================================================================
  const pelvisGeo = createLoftedTube(
    [
      { y: 0.85, rx: 0.184, rz: 0.114, squareness: 0.18 },
      { y: 0.96, rx: 0.194, rz: 0.12, squareness: 0.22 },
      { y: 1.04, rx: 0.184, rz: 0.116, squareness: 0.2 },
    ],
    14
  );
  root.add(new THREE.Mesh(pelvisGeo, suitMat));

  // Tailored athletic V-taper suit blazer
  const shoulderW = elite ? 0.292 : 0.252;
  const chestW = elite ? 0.268 : 0.232;
  const waistW = elite ? 0.205 : 0.19;
  const hemW = elite ? 0.232 : 0.214;

  const jacketGeo = createLoftedTube(
    [
      { y: 0.895, rx: hemW, rz: 0.148, squareness: 0.42 },
      { y: 1.02, rx: waistW + 0.014, rz: 0.14, squareness: 0.36 },
      { y: 1.15, rx: waistW, rz: 0.136, squareness: 0.34 },
      { y: 1.32, rx: chestW, rz: 0.156, squareness: 0.44 },
      { y: 1.49, rx: shoulderW, rz: 0.148, squareness: 0.54 },
      { y: 1.565, rx: shoulderW * 0.84, rz: 0.126, squareness: 0.44 },
    ],
    18
  );
  const jacketMesh = new THREE.Mesh(jacketGeo, suitMat);
  jacketMesh.castShadow = true;
  root.add(jacketMesh);

  // Crisp White Dress Shirt V-Front & Structured Dress Shirt Collar
  const shirtParts: THREE.BufferGeometry[] = [];
  const shirtShape = new THREE.Shape();
  shirtShape.moveTo(0, 0);
  shirtShape.lineTo(0.082, 0.29);
  shirtShape.lineTo(-0.082, 0.29);
  shirtShape.closePath();
  const shirtFront = new THREE.ExtrudeGeometry(shirtShape, { depth: 0.025, bevelEnabled: false });
  m.makeTranslation(0, 1.255, 0.138);
  shirtParts.push(prepGeo(shirtFront, m));
  shirtFront.dispose();

  const shirtCollar = new THREE.CylinderGeometry(0.088, 0.098, 0.068, 14);
  m.makeTranslation(0, 1.565, 0.012);
  shirtParts.push(prepGeo(shirtCollar, m));
  shirtCollar.dispose();

  // Folded crisp white linen pocket square on left chest (+X)
  if (elite) {
    const pocketSq = new THREE.BoxGeometry(0.068, 0.024, 0.014);
    m.compose(
      new THREE.Vector3(0.142, 1.402, 0.158),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.26, 0.05)),
      new THREE.Vector3(1, 1, 1)
    );
    shirtParts.push(prepGeo(pocketSq, m));
    pocketSq.dispose();
  }
  root.add(new THREE.Mesh(mergeParts(shirtParts), shirtMat));

  // Sculpted Beveled Notched Lapels + Suit Collar Wrap + Hip Pocket Flaps
  const lapelParts: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    const ls = new THREE.Shape();
    ls.moveTo(0, 0);
    ls.lineTo(side * 0.016, 0.01);
    ls.lineTo(side * 0.105, 0.305);
    ls.lineTo(side * 0.142, 0.33);
    ls.lineTo(side * 0.165, 0.3);
    ls.lineTo(side * 0.135, 0.27);
    ls.lineTo(side * 0.16, 0.248);
    ls.lineTo(side * 0.055, 0.025);
    ls.closePath();

    const lGeo = new THREE.ExtrudeGeometry(ls, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 1,
    });
    m.compose(
      new THREE.Vector3(0, 1.24, 0.148),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.04, side * -0.14, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    lapelParts.push(prepGeo(lGeo, m));
    lGeo.dispose();

    // Hip pocket flaps
    const flap = new THREE.BoxGeometry(0.105, 0.024, 0.014);
    m.compose(
      new THREE.Vector3(side * 0.125, 1.075, 0.142),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, side * 0.24, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    lapelParts.push(prepGeo(flap, m));
    flap.dispose();
  });

  const jacketCollar = new THREE.TorusGeometry(0.116, 0.022, 8, 16, Math.PI * 1.25);
  m.compose(
    new THREE.Vector3(0, 1.56, -0.006),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI * 0.5, 0, Math.PI * 0.87)),
    new THREE.Vector3(1, 1, 1)
  );
  lapelParts.push(prepGeo(jacketCollar, m));
  jacketCollar.dispose();

  root.add(new THREE.Mesh(mergeParts(lapelParts), lapelMat));

  // Sculpted 3D Knotted Silk Necktie (knot + tapered blade)
  const tieParts: THREE.BufferGeometry[] = [];
  const knot = new THREE.CylinderGeometry(0.022, 0.016, 0.036, 6);
  m.makeTranslation(0, 1.535, 0.158);
  tieParts.push(prepGeo(knot, m));
  knot.dispose();

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.013, 0.27);
  bladeShape.lineTo(0.013, 0.27);
  bladeShape.lineTo(0.028, 0.032);
  bladeShape.lineTo(0, 0);
  bladeShape.lineTo(-0.028, 0.032);
  bladeShape.closePath();
  const blade = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.012, bevelEnabled: false });
  m.makeTranslation(0, 1.255, 0.158);
  tieParts.push(prepGeo(blade, m));
  blade.dispose();
  root.add(new THREE.Mesh(mergeParts(tieParts), tieMat));

  // Gold Accents: Tie Clip Bar, VIP Sheru Lapel Pin, 2 Blazer Buttons & Belt Buckle!
  const metalParts: THREE.BufferGeometry[] = [];
  const tieClip = new THREE.BoxGeometry(0.044, 0.008, 0.016);
  m.makeTranslation(0, 1.388, 0.168);
  metalParts.push(prepGeo(tieClip, m));
  tieClip.dispose();

  const btn = new THREE.CylinderGeometry(0.013, 0.013, 0.012, 10);
  [1.235, 1.135].forEach((by) => {
    m.compose(
      new THREE.Vector3(0.003, by, 0.152),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    metalParts.push(prepGeo(btn, m));
  });
  btn.dispose();

  if (elite) {
    // 24K Gold Sheru-VIP Lion Crest Lapel Pin on left lapel (+X)
    const pin = new THREE.CylinderGeometry(0.014, 0.014, 0.012, 10);
    m.compose(
      new THREE.Vector3(0.115, 1.468, 0.168),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0.2, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    metalParts.push(prepGeo(pin, m));
    pin.dispose();
  }
  root.add(new THREE.Mesh(mergeParts(metalParts), goldAccentMat));

  // =========================================================================
  // 3. SCULPTED ARMS, CRISP SHIRT CUFFS, WRISTWATCH & 5-FINGERED HANDS
  // =========================================================================
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * (elite ? 0.275 : 0.245), 1.495, -0.004);

    const sleeveParts: THREE.BufferGeometry[] = [];
    const cap = new THREE.SphereGeometry(0.08, 12, 10);
    m.compose(
      new THREE.Vector3(side * 0.006, -0.012, 0),
      new THREE.Quaternion(),
      new THREE.Vector3(0.95, 0.94, 0.96)
    );
    sleeveParts.push(prepGeo(cap, m));
    cap.dispose();

    const sleeveGeo = createLoftedTube(
      [
        { y: -0.535, rx: 0.048, rz: 0.052, cx: side * 0.025, cz: 0.036 },
        { y: -0.4, rx: 0.058, rz: 0.064, cx: side * 0.03, cz: 0.016 },
        { y: -0.26, rx: 0.068, rz: 0.074, cx: side * 0.032, cz: -0.006 },
        { y: -0.12, rx: 0.078, rz: 0.082, cx: side * 0.02, cz: 0.0 },
        { y: -0.01, rx: 0.076, rz: 0.08, cx: side * 0.006, cz: 0.0 },
      ],
      12
    );
    sleeveParts.push(prepGeo(sleeveGeo));
    sleeveGeo.dispose();

    const sleeveMesh = new THREE.Mesh(mergeParts(sleeveParts), suitMat);
    sleeveMesh.castShadow = true;
    arm.add(sleeveMesh);

    // Crisp white dress shirt cuff peeking cleanly below suit sleeve
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.044, 0.026, 12), shirtMat);
    cuff.position.set(side * 0.025, -0.546, 0.038);
    arm.add(cuff);

    // Sleek executive wristwatch on left wrist (-1)
    if (elite && side === -1) {
      const watchBand = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.008, 6, 14), silverAccentMat);
      watchBand.rotation.x = Math.PI / 2;
      watchBand.position.set(side * 0.025, -0.558, 0.04);
      const watchFace = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 10), goldAccentMat);
      watchFace.rotation.z = Math.PI / 2;
      watchFace.position.set(side * 0.072, -0.558, 0.044);
      arm.add(watchBand, watchFace);
    }

    // Sculpted anatomical human hand (palm + thumb + curled fingers — zero spheres!)
    const handParts: THREE.BufferGeometry[] = [];
    const palm = new THREE.BoxGeometry(0.042, 0.082, 0.074);
    m.makeTranslation(side * 0.025, -0.598, 0.044);
    handParts.push(prepGeo(palm, m));
    palm.dispose();

    const fingerGeo = new THREE.CapsuleGeometry(0.009, 0.038, 3, 6);
    for (let fi = 0; fi < 4; fi++) {
      m.compose(
        new THREE.Vector3(side * 0.02, -0.654, 0.072 - fi * 0.018),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, side * 0.24)),
        new THREE.Vector3(1, 1, 1)
      );
      handParts.push(prepGeo(fingerGeo, m));
    }
    // Thumb
    m.compose(
      new THREE.Vector3(side * 0.012, -0.614, 0.088),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.45, 0, side * 0.25)),
      new THREE.Vector3(1.1, 0.85, 1.1)
    );
    handParts.push(prepGeo(fingerGeo, m));
    fingerGeo.dispose();

    const handMesh = new THREE.Mesh(mergeParts(handParts), skinMat);
    arm.add(handMesh);
    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  root.add(leftArm, rightArm);

  // Glowing smartphone camera held by paparazzi/crowd when cheering
  const phoneGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.135, 0.018),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
  );
  phoneGlow.position.set(0.025, -0.64, 0.095);
  phoneGlow.visible = Boolean(opts.hasPhone);
  rightArm.add(phoneGlow);

  // =========================================================================
  // 4. ANATOMICAL HEAD, HAIR, BEARD, MIRROR AVIATORS & COILED SECRET-SERVICE EARPIECE
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.585, 0.006);
  root.add(headGroup);

  const skinHeadParts: THREE.BufferGeometry[] = [];
  // Muscular neck
  const neck = new THREE.CylinderGeometry(0.064, 0.076, 0.125, 12);
  m.makeTranslation(0, 0.032, 0.0);
  skinHeadParts.push(prepGeo(neck, m));
  neck.dispose();

  // Contoured cranium
  const cranium = new THREE.SphereGeometry(0.126, 16, 14);
  m.compose(
    new THREE.Vector3(0, 0.182, -0.004),
    new THREE.Quaternion(),
    new THREE.Vector3(0.95, 1.08, 1.02)
  );
  skinHeadParts.push(prepGeo(cranium, m));
  cranium.dispose();

  // Chiseled masculine jawline & chin
  const jaw = new THREE.BoxGeometry(0.155, 0.115, 0.145);
  m.compose(
    new THREE.Vector3(0, 0.118, 0.032),
    new THREE.Quaternion(),
    new THREE.Vector3(1, 1, 1)
  );
  skinHeadParts.push(prepGeo(jaw, m));
  jaw.dispose();

  const chin = new THREE.SphereGeometry(0.058, 10, 8);
  m.compose(
    new THREE.Vector3(0, 0.078, 0.078),
    new THREE.Quaternion(),
    new THREE.Vector3(1.12, 0.78, 0.85)
  );
  skinHeadParts.push(prepGeo(chin, m));
  chin.dispose();

  // Sculpted nose bridge
  const nose = new THREE.ConeGeometry(0.022, 0.056, 6);
  m.compose(
    new THREE.Vector3(0, 0.154, 0.124),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0.32, 0, 0)),
    new THREE.Vector3(0.85, 1, 0.9)
  );
  skinHeadParts.push(prepGeo(nose, m));
  nose.dispose();

  // Sculpted ears on both sides
  const earGeo = new THREE.SphereGeometry(0.028, 8, 8);
  [-1, 1].forEach((side) => {
    m.compose(
      new THREE.Vector3(side * 0.122, 0.155, 0.002),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, side * 0.25, 0)),
      new THREE.Vector3(0.42, 1.18, 0.78)
    );
    skinHeadParts.push(prepGeo(earGeo, m));
  });
  earGeo.dispose();

  const headMesh = new THREE.Mesh(mergeParts(skinHeadParts), skinMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Distinct Groomed Executive Hairstyles & Optional Short Tactical Beard
  const hairParts: THREE.BufferGeometry[] = [];
  const style = opts.hairStyle ?? 0;

  // Base close-cropped crown cap
  const baseCap = new THREE.SphereGeometry(0.13, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
  m.compose(
    new THREE.Vector3(0, 0.194, -0.012),
    new THREE.Quaternion(),
    new THREE.Vector3(0.96, 1.04, 1.04)
  );
  hairParts.push(prepGeo(baseCap, m));
  baseCap.dispose();

  if (style === 0) {
    // Executive slicked-back pompadour wave
    const pomp = new THREE.BoxGeometry(0.185, 0.068, 0.21);
    m.compose(
      new THREE.Vector3(0, 0.296, 0.004),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.18, 0, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    hairParts.push(prepGeo(pomp, m));
    pomp.dispose();
  } else if (style === 1) {
    // High-and-tight military/tactical crew fade
    const flatTop = new THREE.CylinderGeometry(0.105, 0.116, 0.048, 12);
    m.makeTranslation(0, 0.294, -0.004);
    hairParts.push(prepGeo(flatTop, m));
    flatTop.dispose();
  } else if (style === 2) {
    // Styled executive side-part wave
    const sideWave = new THREE.BoxGeometry(0.195, 0.062, 0.2);
    m.compose(
      new THREE.Vector3(0.014, 0.294, 0.008),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.08, 0, -0.14)),
      new THREE.Vector3(1, 1, 1)
    );
    hairParts.push(prepGeo(sideWave, m));
    sideWave.dispose();
  } else {
    // Clean textured athletic crop
    const crop = new THREE.SphereGeometry(0.125, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.48);
    m.compose(
      new THREE.Vector3(0, 0.22, -0.006),
      new THREE.Quaternion(),
      new THREE.Vector3(0.98, 1.0, 1.02)
    );
    hairParts.push(prepGeo(crop, m));
    crop.dispose();
  }

  // Groomed short executive jawline beard + mustache
  if (opts.hasBeard) {
    const jawBeard = new THREE.BoxGeometry(0.162, 0.062, 0.118);
    m.makeTranslation(0, 0.084, 0.048);
    hairParts.push(prepGeo(jawBeard, m));
    jawBeard.dispose();

    const stache = new THREE.BoxGeometry(0.072, 0.016, 0.022);
    m.makeTranslation(0, 0.12, 0.112);
    hairParts.push(prepGeo(stache, m));
    stache.dispose();
  }

  // Sculpted authoritative eyebrows
  const browGeo = new THREE.BoxGeometry(0.052, 0.012, 0.016);
  [-1, 1].forEach((side) => {
    m.compose(
      new THREE.Vector3(side * 0.044, 0.2, 0.116),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, side * 0.16, side * -0.08)),
      new THREE.Vector3(1, 1, 1)
    );
    hairParts.push(prepGeo(browGeo, m));
  });
  browGeo.dispose();

  headGroup.add(new THREE.Mesh(mergeParts(hairParts), hairMat));

  // Sleek Curved Mirror-Black Secret-Service Aviator Sunglasses!
  if (opts.hasSunglasses) {
    const lensParts: THREE.BufferGeometry[] = [];
    const frameParts: THREE.BufferGeometry[] = [];

    const lensGeo = new THREE.SphereGeometry(0.046, 12, 10);
    [-1, 1].forEach((side) => {
      m.compose(
        new THREE.Vector3(side * 0.052, 0.172, 0.118),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, side * 0.22, 0)),
        new THREE.Vector3(1.16, 0.76, 0.34)
      );
      lensParts.push(prepGeo(lensGeo, m));

      // Sleek metallic temple arm reaching back cleanly over the ear
      const temple = new THREE.BoxGeometry(0.008, 0.01, 0.13);
      m.makeTranslation(side * 0.112, 0.178, 0.058);
      frameParts.push(prepGeo(temple, m));
      temple.dispose();
    });
    lensGeo.dispose();

    // Metallic aviator double nose bridge
    const topBar = new THREE.BoxGeometry(0.115, 0.009, 0.012);
    m.makeTranslation(0, 0.194, 0.124);
    frameParts.push(prepGeo(topBar, m));
    topBar.dispose();

    const midBridge = new THREE.BoxGeometry(0.036, 0.008, 0.012);
    m.makeTranslation(0, 0.178, 0.126);
    frameParts.push(prepGeo(midBridge, m));
    midBridge.dispose();

    headGroup.add(new THREE.Mesh(mergeParts(lensParts), shadesLensMat));
    headGroup.add(new THREE.Mesh(mergeParts(frameParts), silverAccentMat));
  }

  // Authentic Secret-Service Coiled Acoustic Earpiece (right ear -> collar!)
  if (opts.hasEarpiece) {
    const earCordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.128, 0.148, 0.006),
      new THREE.Vector3(0.132, 0.105, -0.018),
      new THREE.Vector3(0.106, 0.062, -0.025),
      new THREE.Vector3(0.088, 0.015, -0.01),
    ]);
    const cordMesh = new THREE.Mesh(
      new THREE.TubeGeometry(earCordCurve, 12, 0.0055, 6, false),
      silverAccentMat
    );
    const budMesh = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), silverAccentMat);
    budMesh.position.set(0.126, 0.15, 0.008);
    headGroup.add(cordMesh, budMesh);
  }

  if (opts.hasGoldCrown) {
    const crown = new THREE.Mesh(
      new THREE.TorusGeometry(0.115, 0.024, 8, 16),
      goldAccentMat
    );
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 0.325;
    headGroup.add(crown);
  }

  return { root, headGroup, leftArm, rightArm, leftLeg, rightLeg, phoneGlow };
}

export function createNpcWorldSystem(contactShadowTexture: THREE.Texture): NpcWorldSystem {
  const group = new THREE.Group();
  group.name = 'NpcWorldSystem';

  // 1. 4 Tall Broad-Shouldered Elite VIP Escort Bodyguards (diamond formation around Sheru!)
  const diamondSlots = [
    new THREE.Vector2(-2.2, -2.4),
    new THREE.Vector2(2.2, -2.4),
    new THREE.Vector2(-3.3, -4.4),
    new THREE.Vector2(3.3, -4.4),
  ];

  const guardProfiles: Array<{
    skin: number;
    hair: number;
    hairStyle: 0 | 1 | 2 | 3;
    hasBeard: boolean;
    tie: number;
    scale: number;
  }> = [
    { skin: 0xd6a17c, hair: 0x151312, hairStyle: 0, hasBeard: true, tie: 0x0b0c10, scale: 1.08 },
    { skin: 0xc28a64, hair: 0x181512, hairStyle: 1, hasBeard: false, tie: 0x14171f, scale: 1.1 },
    { skin: 0xe0b38f, hair: 0x1e1814, hairStyle: 2, hasBeard: true, tie: 0x3b0d14, scale: 1.07 },
    { skin: 0xad7652, hair: 0x141212, hairStyle: 3, hasBeard: true, tie: 0x0b0c10, scale: 1.09 },
  ];

  const bodyguards: BodyguardActor[] = diamondSlots.map((slot, i) => {
    const p = guardProfiles[i % guardProfiles.length];
    const fig = buildSculptedHuman({
      suitColor: 0x101218,
      lapelColor: 0x090a0e,
      shirtColor: 0xf8fafc,
      tieColor: p.tie,
      skinColor: p.skin,
      hairColor: p.hair,
      scale: p.scale,
      isEliteBodyguard: true,
      hairStyle: p.hairStyle,
      hasBeard: p.hasBeard,
      hasSunglasses: true,
      hasEarpiece: true,
      contactShadowTexture,
    });
    fig.root.position.set(slot.x, 0, 18 + slot.y);
    group.add(fig.root);
    return {
      ...fig,
      x: slot.x,
      z: 18 + slot.y,
      yaw: 0,
      walkPhase: i * 1.1,
      slotOffset: slot,
      guardStyle: i,
    };
  });

  // 1B. 2 Permanent Elite Palace Door Bodyguards flanking the Grand Palace Entrance + 2 Mercedes Convoy Guards!
  const stationedSpecs: Array<{ x: number; y: number; z: number; yaw: number; profileIdx: number }> = [
    // Flanking Grand Palace Entrance Doors on top marble landing!
    { x: -5.65, y: 1.2, z: -12.85, yaw: 0.14, profileIdx: 0 },
    { x: 5.65, y: 1.2, z: -12.85, yaw: -0.14, profileIdx: 1 },
    // Standing sharply beside the parked Black Mercedes Convoy Sedans (Board 3 rich.jpg!)
    { x: -13.6, y: 0, z: 7.4, yaw: 0.45, profileIdx: 2 },
    { x: 13.6, y: 0, z: 7.4, yaw: -0.45, profileIdx: 3 },
  ];

  const stationedGuards: BodyguardActor[] = stationedSpecs.map((spec, idx) => {
    const p = guardProfiles[spec.profileIdx % guardProfiles.length];
    const fig = buildSculptedHuman({
      suitColor: 0x0f1117,
      lapelColor: 0x08090c,
      shirtColor: 0xf8fafc,
      tieColor: p.tie,
      skinColor: p.skin,
      hairColor: p.hair,
      scale: p.scale,
      isEliteBodyguard: true,
      hairStyle: p.hairStyle,
      hasBeard: p.hasBeard,
      hasSunglasses: true,
      hasEarpiece: true,
      contactShadowTexture,
    });
    fig.root.position.set(spec.x, spec.y, spec.z);
    fig.root.rotation.y = spec.yaw;
    group.add(fig.root);
    return {
      ...fig,
      x: spec.x,
      z: spec.z,
      yaw: spec.yaw,
      walkPhase: idx * 1.7,
      slotOffset: new THREE.Vector2(0, 0),
      guardStyle: idx + 4,
      stationary: true,
      baseY: spec.y,
    };
  });

  // 2. 2 Black Executive Convoy Sedans that trail Sheru whenever he drives
  const convoySedans = [0, 1].map((idx) => {
    const rig = createVehicleRig('sedan', contactShadowTexture);
    rig.root.visible = false;
    group.add(rig.root);
    return {
      rig,
      x: idx === 0 ? -6 : 6,
      y: 0,
      z: 10,
      yaw: 0,
    };
  });

  // 3. 14 City Crowd & Paparazzi NPCs around Palace Gates, Showroom & Waterfall
  const crowdSpots: Array<[number, number, number]> = [
    [-12, 24, 0x2563eb],
    [13, 25, 0x9333ea],
    [-15, 16, 0x059669],
    [16, 17, 0xd97706],
    [-55, 72, 0x1f2937],
    [-58, 86, 0xb91c1c],
    [-64, 66, 0x0284c7],
    [-82, -20, 0x10b981],
    [-92, -32, 0x7c3aed],
    [-76, -34, 0xe11d48],
    [52, 14, 0x334155],
    [142, 86, 0x0f172a],
    [-8, 168, 0xca8a04],
    [8, 176, 0x475569],
  ];

  const crowd: CrowdNpcActor[] = crowdSpots.map(([cx, cz, outfit], idx) => {
    const fig = buildSculptedHuman({
      suitColor: outfit,
      shirtColor: 0xf1f5f9,
      tieColor: 0xf59e0b,
      skinColor: idx % 3 === 0 ? 0xe0b08d : idx % 3 === 1 ? 0xc68e66 : 0xf0c7a4,
      hairColor: idx % 2 === 0 ? 0x1f1b18 : 0x452c1e,
      scale: 0.96,
      hairStyle: (idx % 4) as 0 | 1 | 2 | 3,
      hasBeard: idx % 3 === 0,
      hasPhone: false,
      contactShadowTexture,
    });
    fig.root.position.set(cx, 0, cz);
    group.add(fig.root);
    return {
      root: fig.root,
      headGroup: fig.headGroup,
      leftArm: fig.leftArm,
      rightArm: fig.rightArm,
      phoneGlow: fig.phoneGlow,
      homeX: cx,
      homeZ: cz,
      x: cx,
      z: cz,
      yaw: idx * 0.9,
      cheerTimer: 0,
      wanderPhase: idx * 1.3,
    };
  });

  // 4. 3 Flashy Rival Rich NPCs (Showroom, Sky-Bridge Entry, Harbor Pier)
  const rivalSpecs = [
    { name: 'Raja Goldie', title: 'Showroom Flex Rival', x: -72, z: 78, suit: 0x7c1d28 },
    { name: 'Crypto Vicky', title: 'Sky-Bridge Boss', x: 74, z: 4, suit: 0x1d4ed8 },
    { name: 'Sheikh Bling', title: 'Harbor Yacht Tycoon', x: 0, z: 194, suit: 0x6d28d9 },
  ];

  const rivals: RivalNpcActor[] = rivalSpecs.map((rs, idx) => {
    const fig = buildSculptedHuman({
      suitColor: rs.suit,
      shirtColor: 0xffd24d,
      tieColor: 0x111111,
      skinColor: 0xdca781,
      hairColor: 0x181512,
      scale: 1.06,
      isEliteBodyguard: true,
      hairStyle: (idx % 3) as 0 | 1 | 2,
      hasBeard: true,
      hasSunglasses: true,
      hasGoldCrown: true,
      contactShadowTexture,
    });
    const y = getGroundHeightAt(rs.x, rs.z, 0);
    fig.root.position.set(rs.x, y, rs.z);
    group.add(fig.root);

    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 1.85, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffd24d,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      })
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(rs.x, y + 0.08, rs.z);
    group.add(ringMesh);

    return {
      name: rs.name,
      title: rs.title,
      root: fig.root,
      ringMesh,
      x: rs.x,
      y,
      z: rs.z,
      defeatedCooldown: 0,
    };
  });

  let cheerRewardCooldown = 0;

  function applyGuardIdleStance(bg: BodyguardActor, dt: number, elapsed: number) {
    const damp = 1 - Math.exp(-8 * dt);
    const phase = elapsed * 0.9 + bg.guardStyle * 1.45;
    // Calm authoritative perimeter head-scan
    bg.headGroup.rotation.y += (Math.sin(phase) * 0.24 - bg.headGroup.rotation.y) * damp;
    bg.leftLeg.rotation.x += (0 - bg.leftLeg.rotation.x) * damp;
    bg.rightLeg.rotation.x += (0 - bg.rightLeg.rotation.x) * damp;

    // Classic Secret-Service ready / hands-clasped-in-front posture + occasional earpiece check!
    const earpiecePulse = Math.sin(elapsed * 0.55 + bg.guardStyle * 2.1) > 0.82 && bg.guardStyle % 2 === 0;
    const targetLeftArmX = -0.34;
    const targetLeftArmZ = 0.2;
    const targetRightArmX = earpiecePulse ? -1.42 : -0.34;
    const targetRightArmZ = earpiecePulse ? 0.16 : -0.2;

    bg.leftArm.rotation.x += (targetLeftArmX - bg.leftArm.rotation.x) * damp;
    bg.leftArm.rotation.z += (targetLeftArmZ - bg.leftArm.rotation.z) * damp;
    bg.rightArm.rotation.x += (targetRightArmX - bg.rightArm.rotation.x) * damp;
    bg.rightArm.rotation.z += (targetRightArmZ - bg.rightArm.rotation.z) * damp;
  }

  return {
    group,
    bodyguards,
    convoySedans,
    crowd,
    rivals,
    update(
      dt,
      elapsed,
      playerX,
      playerY,
      playerZ,
      playerYaw,
      inVehicle,
      inJet,
      bodyguardsEnabled,
      cashRainActive,
      onCrowdCheer
    ) {
      const cosY = Math.cos(playerYaw);
      const sinY = Math.sin(playerYaw);

      // Update on-foot Dynamic VIP Bodyguard Squad (diamond formation)
      const showFootGuards = bodyguardsEnabled && !inVehicle;
      bodyguards.forEach((bg, idx) => {
        bg.root.visible = showFootGuards;
        if (!showFootGuards) return;

        const rx = bg.slotOffset.x * cosY + bg.slotOffset.y * sinY;
        const rz = -bg.slotOffset.x * sinY + bg.slotOffset.y * cosY;
        const targetX = playerX + rx;
        const targetZ = playerZ + rz;

        const dx = targetX - bg.x;
        const dz = targetZ - bg.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 28) {
          bg.x = targetX;
          bg.z = targetZ;
        } else if (dist > 0.45) {
          const speed = Math.min(11.5, dist * 3.1);
          bg.x += (dx / dist) * speed * dt;
          bg.z += (dz / dist) * speed * dt;
          bg.yaw = Math.atan2(dx, dz);
          bg.walkPhase += dt * (speed > 6 ? 10.5 : 7.5);
          const s = Math.sin(bg.walkPhase) * 0.52;
          bg.leftLeg.rotation.x = s;
          bg.rightLeg.rotation.x = -s;
          bg.leftArm.rotation.x = -s * 0.65;
          bg.rightArm.rotation.x = s * 0.65;
          bg.leftArm.rotation.z *= 0.85;
          bg.rightArm.rotation.z *= 0.85;
          bg.headGroup.rotation.y *= 0.85;
        } else {
          // Stand guard facing outward protectively in Secret-Service posture
          const outwardYaw = playerYaw + (idx % 2 === 0 ? -0.45 : 0.45);
          let diff = outwardYaw - bg.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          bg.yaw += diff * (1 - Math.exp(-6 * dt));
          applyGuardIdleStance(bg, dt, elapsed);
        }

        const gy = getGroundHeightAt(bg.x, bg.z, playerY);
        bg.root.position.set(bg.x, gy, bg.z);
        bg.root.rotation.y = bg.yaw;
      });

      // Update Permanent Elite Palace Gate & Mercedes Convoy Bodyguards!
      stationedGuards.forEach((sg) => {
        sg.root.visible = bodyguardsEnabled;
        if (!bodyguardsEnabled) return;
        applyGuardIdleStance(sg, dt, elapsed);
      });

      // Update Black Executive Convoy Sedans when Sheru drives a car!
      const showConvoy = bodyguardsEnabled && inVehicle && !inJet;
      convoySedans.forEach((cs, idx) => {
        cs.rig.root.visible = showConvoy;
        if (!showConvoy) return;

        const backDist = idx === 0 ? -9.5 : -17.5;
        const sideShift = idx === 0 ? -2.8 : 2.8;
        const targetX = playerX + sinY * backDist + cosY * sideShift;
        const targetZ = playerZ + cosY * backDist - sinY * sideShift;

        const dx = targetX - cs.x;
        const dz = targetZ - cs.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 55) {
          cs.x = targetX;
          cs.z = targetZ;
          cs.yaw = playerYaw;
        } else if (dist > 0.6) {
          const damp = 1 - Math.exp(-4.8 * dt);
          cs.x += dx * damp;
          cs.z += dz * damp;
          const desiredYaw = Math.atan2(dx, dz);
          let diff = desiredYaw - cs.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          cs.yaw += diff * (1 - Math.exp(-7 * dt));
          cs.rig.wheels.forEach((w) => {
            w.rotation.x += dist * dt * 1.4;
          });
        }

        cs.y = getGroundHeightAt(cs.x, cs.z, playerY);
        cs.rig.root.position.set(cs.x, cs.y, cs.z);
        cs.rig.root.rotation.y = cs.yaw;

        if (cs.rig.strobeBars) {
          const flash = Math.floor(elapsed * 8) % 2 === 0;
          cs.rig.strobeBars[0].visible = flash;
          cs.rig.strobeBars[1].visible = !flash;
        }
      });

      // Update Crowd & Paparazzi NPCs
      let cheeringNow = 0;
      crowd.forEach((npc) => {
        const distToPlayer = Math.hypot(playerX - npc.x, playerZ - npc.z);
        if (distToPlayer < (cashRainActive ? 26 : 15) && (inVehicle || cashRainActive)) {
          npc.cheerTimer = Math.max(npc.cheerTimer, 2.4);
        }

        if (npc.cheerTimer > 0) {
          npc.cheerTimer = Math.max(0, npc.cheerTimer - dt);
          cheeringNow++;
          npc.yaw = Math.atan2(playerX - npc.x, playerZ - npc.z);
          const jumpY = Math.abs(Math.sin(elapsed * 9 + npc.wanderPhase)) * 0.28;
          npc.root.position.set(npc.x, getGroundHeightAt(npc.x, npc.z, 0) + jumpY, npc.z);
          npc.root.rotation.y = npc.yaw;
          npc.rightArm.rotation.x = -2.25;
          npc.leftArm.rotation.x = -1.6 + Math.sin(elapsed * 12) * 0.35;
          npc.phoneGlow.visible = true;
        } else {
          npc.wanderPhase += dt * 0.7;
          npc.x = npc.homeX + Math.sin(npc.wanderPhase) * 2.2;
          npc.z = npc.homeZ + Math.cos(npc.wanderPhase * 0.8) * 2.2;
          npc.root.position.set(npc.x, getGroundHeightAt(npc.x, npc.z, 0), npc.z);
          npc.root.rotation.y = npc.wanderPhase + Math.PI * 0.5;
          npc.rightArm.rotation.x *= 0.88;
          npc.leftArm.rotation.x *= 0.88;
          npc.phoneGlow.visible = false;
        }
      });

      cheerRewardCooldown = Math.max(0, cheerRewardCooldown - dt);
      if (cheeringNow > 0 && cheerRewardCooldown <= 0) {
        onCrowdCheer(cheeringNow);
        cheerRewardCooldown = 2.6;
      }

      // Update Rivals & detect nearby Rival Flex-Off
      let nearRival: RivalNpcActor | null = null;
      rivals.forEach((r) => {
        r.defeatedCooldown = Math.max(0, r.defeatedCooldown - dt);
        r.ringMesh.rotation.z = elapsed * 1.4;
        const pulse = 1 + Math.sin(elapsed * 3.5) * 0.08;
        r.ringMesh.scale.set(pulse, pulse, 1);
        const d = Math.hypot(playerX - r.x, playerZ - r.z);
        r.root.rotation.y = Math.atan2(playerX - r.x, playerZ - r.z);
        if (d < 8.5 && r.defeatedCooldown <= 0) {
          nearRival = r;
        }
      });

      return { nearRival };
    },
  };
}
