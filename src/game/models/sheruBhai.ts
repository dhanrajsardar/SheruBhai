import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  resolveSheruGlbClipIndices,
  selectSheruGlbClipKey,
  SheruGlbClipKey,
} from '../rules';
import { createSheruTextures } from './sheruTextures';
import {
  fetchValidGlbFromUrls,
  isValidGlbBuffer,
  loadSheruGlbFromStorage,
  saveSheruGlbToStorage,
} from './sheruGlbStore';

export type SheruAnimState =
  | 'idle'
  | 'walk'
  | 'sprint'
  | 'jump'
  | 'flex'
  | 'cashSpray'
  | 'driving';

export interface SheruBhaiRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  glbGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  tailBase: THREE.Group;
  tailMid: THREE.Group;
  sunglassesGroup: THREE.Group;
  auraRing: THREE.Mesh;
  cashGunGroup: THREE.Group;
  contactShadow: THREE.Mesh;
  isGlbLoaded: () => boolean;
  loadGlbFromBuffer: (buffer: ArrayBuffer, persist?: boolean) => Promise<string[]>;
  setDrivingHidden: (driving: boolean) => void;
  setSunglasses: (visible: boolean) => void;
  updateAnimation: (
    dt: number,
    elapsed: number,
    animState: SheruAnimState,
    speedRatio: number,
    flexPulse: number
  ) => void;
  dispose: () => void;
}

interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  cx?: number;
  cz?: number;
  crease?: number;
  squareness?: number;
  backPinch?: number;
}

function prepForMerge(
  src: THREE.BufferGeometry,
  matrix?: THREE.Matrix4
): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src.clone();
  if (matrix) g.applyMatrix4(matrix);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  if (g.attributes.tangent) g.deleteAttribute('tangent');
  if (g.attributes.color) g.deleteAttribute('color');
  return g;
}

function safeMerge(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  if (!merged) {
    throw new Error('Failed to merge Sheru Bhai procedural geometries');
  }
  return merged;
}

function createLoftedTube(
  rings: LoftRing[],
  radialSegs = 22,
  capTop = true,
  capBottom = true
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const cols = radialSegs + 1;
  const rows = rings.length;

  for (let r = 0; r < rows; r++) {
    const ring = rings[r];
    const v = r / Math.max(1, rows - 1);
    const cx = ring.cx ?? 0;
    const cz = ring.cz ?? 0;
    const crease = ring.crease ?? 0;
    const sq = ring.squareness ?? 0;
    const backPinch = ring.backPinch ?? 0;

    for (let c = 0; c <= radialSegs; c++) {
      const u = c / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const exp = 1 - sq * 0.32;
      const sx = Math.sign(cosT) * Math.pow(Math.abs(cosT), exp);
      const sz = Math.sign(sinT) * Math.pow(Math.abs(sinT), exp);

      let x = cx + sx * ring.rx;
      let z = cz + sz * ring.rz;

      if (crease > 0) {
        const frontBackFactor = Math.pow(Math.abs(sinT), 10);
        z += Math.sign(sinT) * crease * frontBackFactor;
      }

      if (backPinch > 0 && sinT < 0) {
        z += backPinch * Math.pow(Math.abs(sinT), 4) * (1 - Math.abs(cosT));
      }

      positions.push(x, ring.y, z);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < radialSegs; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  if (capBottom) {
    const first = rings[0];
    const centerIdx = positions.length / 3;
    positions.push(first.cx ?? 0, first.y, first.cz ?? 0);
    uvs.push(0.5, 0);
    for (let c = 0; c < radialSegs; c++) {
      indices.push(centerIdx, c, c + 1);
    }
  }

  if (capTop) {
    const last = rings[rows - 1];
    const centerIdx = positions.length / 3;
    positions.push(last.cx ?? 0, last.y, last.cz ?? 0);
    uvs.push(0.5, 1);
    const base = (rows - 1) * cols;
    for (let c = 0; c < radialSegs; c++) {
      indices.push(centerIdx, base + c + 1, base + c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Single continuous anatomically sculpted white lion head mesh (ZERO sphere seams!).
 * Mathematically aligned 1:1 with the 1024x1024 faceMap UV layout in sheruTextures.ts:
 * - az = 0 (u = 0.5) is dead-center front (+Z)
 * - v = 0..1 runs from chin/throat (-PI/2) to crown top (+PI/2)
 */
function createSculptedLionHeadGeometry(): THREE.BufferGeometry {
  const segU = 56;
  const segV = 44;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const gauss = (x: number, mu: number, sigma: number) => {
    const d = (x - mu) / sigma;
    return Math.exp(-0.5 * d * d);
  };

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = bottom, 1 = top
    const el = (v - 0.5) * Math.PI; // -PI/2 .. +PI/2
    const cosEl = Math.cos(el);
    const sinEl = Math.sin(el);

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // 0 .. 1 (0.5 = front +Z)
      const az = (u - 0.5) * Math.PI * 2; // -PI .. +PI
      const sinAz = Math.sin(az);
      const cosAz = Math.cos(az);
      const absAz = Math.abs(az);

      // Base noble vertical feline cranium (majestic width with sculpted cheeks!)
      let x = sinAz * cosEl * 0.145;
      let y = 0.165 + sinEl * 0.174;
      let z = cosAz * cosEl * 0.162;

      // 1. Long, broad, chiseled lion muzzle & flat-topped nasal bridge (+Z projection)
      const frontMask = Math.max(0, cosAz);
      const bridgeAz = gauss(absAz, 0, 0.3);
      const bridgeEl = gauss(v, 0.43, 0.16);
      const nasalProtrusion = 0.104 * bridgeAz * bridgeEl * Math.pow(frontMask, 0.5);
      z += nasalProtrusion;
      const flatTop = gauss(absAz, 0, 0.15) * gauss(v, 0.49, 0.085);
      z += 0.015 * flatTop;
      y -= 0.008 * bridgeAz * gauss(v, 0.36, 0.1);

      // 2. Heavy overhanging feline supraorbital brow ridges (fierce regal gaze!)
      const browArch = gauss(absAz, 0.31, 0.17) * gauss(v, 0.635, 0.055);
      z += 0.03 * browArch;
      y += 0.008 * browArch;

      const furrow = gauss(absAz, 0, 0.07) * gauss(v, 0.625, 0.045);
      z -= 0.007 * furrow;

      // 3. Deeply recessed orbital eye sockets so golden almond eyes sit naturally inside skull!
      const eyeSocket = gauss(absAz, 0.37, 0.115) * gauss(v, 0.575, 0.048);
      z -= 0.025 * eyeSocket;

      // 4. Sculpted high feline cheekbones (zygomatic arches — lean, NOT puffy teddy cheeks!)
      const cheekBone = gauss(absAz, 0.56, 0.18) * gauss(v, 0.49, 0.09);
      x += Math.sign(sinAz) * 0.016 * cheekBone;
      z += 0.012 * cheekBone;
      // Subtle hollow below cheekbones tapering smoothly to the jaw
      const cheekHollow = gauss(absAz, 0.58, 0.19) * gauss(v, 0.35, 0.09);
      x -= Math.sign(sinAz) * 0.014 * cheekHollow;

      // 5. Distinct twin rounded feline whisker pads + vertical philtrum cleft
      const whiskerPad = gauss(absAz, 0.165, 0.115) * gauss(v, 0.355, 0.068);
      z += 0.036 * whiskerPad;
      x += Math.sign(sinAz) * 0.011 * whiskerPad;

      // Crisp vertical philtrum cleft between whisker pads under nose
      const philtrum = gauss(absAz, 0, 0.048) * gauss(v, 0.345, 0.05);
      z -= 0.012 * philtrum;

      // 6. Slightly parted lion mouth recess & strong sculpted furry chin
      const mouthRecess = gauss(absAz, 0, 0.2) * gauss(v, 0.295, 0.032);
      z -= 0.026 * mouthRecess;

      const chinBulge = gauss(absAz, 0, 0.22) * gauss(v, 0.22, 0.068);
      z += 0.066 * chinBulge;
      y -= 0.012 * chinBulge;

      // 7. Strong feline lower jawline running back beneath cheeks
      const jawLine = gauss(absAz, 0.42, 0.22) * gauss(v, 0.26, 0.08);
      z += 0.018 * jawLine;
      y -= 0.008 * jawLine;

      // Slight vertical elongation of upper crown for stately lion proportions
      if (v > 0.65) {
        y += (v - 0.65) * 0.032;
      }

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const cols = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const d = (iv + 1) * cols + iu;
      const e = d + 1;
      indices.push(a, b, d);
      indices.push(b, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved, arched 3D feathered fur card ribbon (mapped to maneCardMap + maneCardAlpha).
 * Slight cross-arch gives volumetric shading & thickness from every viewing angle!
 */
function createCurvedFurCardGeometry(
  length: number,
  width: number,
  bendZ: number,
  bendX: number,
  archDepth = 0.014,
  waveAmp = 0.01
): THREE.BufferGeometry {
  const segsY = 6;
  const segsX = 3;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const cols = segsX + 1;

  for (let iy = 0; iy <= segsY; iy++) {
    const t = iy / segsY; // 0 = root, 1 = feathered tip
    // Slight widening right below root, then gentle organic taper to tip
    const wScale = t < 0.2 ? 0.86 + t * 0.7 : 1.0 - (t - 0.2) * 0.22;
    const halfW = width * 0.5 * wScale;

    const cy = -t * length;
    const cz = bendZ * t * t + Math.sin(t * Math.PI * 1.35) * waveAmp;
    const cx = bendX * t * t + Math.sin(t * Math.PI * 1.9) * (waveAmp * 0.75);

    for (let ix = 0; ix <= segsX; ix++) {
      const u = ix / segsX; // 0 .. 1
      const s = u * 2 - 1; // -1 .. +1
      const px = cx + s * halfW;
      // Convex volumetric arch across card width so edges curve gracefully inward
      const arch = (1 - s * s) * archDepth * (1 - t * 0.55);
      const pz = cz + arch;
      positions.push(px, cy, pz);
      uvs.push(u, t);
    }
  }

  for (let iy = 0; iy < segsY; iy++) {
    for (let ix = 0; ix < segsX; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const d = (iy + 1) * cols + ix;
      const e = d + 1;
      indices.push(a, b, d);
      indices.push(b, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCubanChainGeometries(
  curve: THREE.CatmullRomCurve3,
  linkCount: number,
  linkRadius: number,
  tubeRadius: number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const baseLink = new THREE.TorusGeometry(linkRadius, tubeRadius, 6, 10);
  const up = new THREE.Vector3(0, 1, 0);
  const mat = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3(1.26, 0.84, 0.58);

  for (let i = 0; i <= linkCount; i++) {
    const t = i / linkCount;
    const pt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    quat.setFromUnitVectors(up, tangent);

    const twistQ = new THREE.Quaternion().setFromAxisAngle(
      tangent,
      i % 2 === 0 ? 0.42 : -0.42
    );
    quat.premultiply(twistQ);

    mat.compose(pt, quat, scale);
    parts.push(prepForMerge(baseLink, mat));
  }
  baseLink.dispose();
  return parts;
}

/**
 * Builds Sheru Bhai (pixel-faithful 360-degree articulated white lion billionaire)
 * sculpted directly from all 5 uploaded turnaround photographs:
 * - Single seamless anatomically sculpted white lion head + 1024x1024 UV-aligned face map
 * - 190+ curved alpha-feathered snowy-white lion mane hair cards over a volumetric AO mane core
 *   (spiky windswept crown, dark-rimmed rounded ears, cheek ruff, pointed beard, dramatic back V-cascade)
 * - Tailored Italian ivory-white 2-button slim blazer with crisp horizontal hem & under-hem shadow,
 *   beveled notched lapels, hip flap pockets, 4 gold wrist cuff buttons, and inner white cuffs
 * - Bare muscular white-furred lion chest with two chunky interlocking 24K gold Cuban-link chains,
 *   gold rosette lapel pin, champagne-gold 3-peak pocket square & double-draped lapel chain
 * - Muscular 5-fingered furry lion paw hands with sharp curved obsidian claws
 * - Pressed-crease slim ivory trousers & gleaming burnished cognac cap-toe Oxford dress shoes
 * - Long sweeping articulated white lion tail descending to lower-calf height with feathered teardrop plume
 */
export function createSheruBhaiRig(
  contactShadowTexture: THREE.Texture,
  onGlbLoaded?: (clipNames: string[]) => void
): SheruBhaiRig {
  const root = new THREE.Group();
  root.name = 'SheruBhaiRoot';

  const tex = createSheruTextures();

  // Calibrated PBR Materials
  const ivorySuitMat = new THREE.MeshStandardMaterial({
    color: 0xf1ede4,
    map: tex.suitMap,
    bumpMap: tex.suitBump,
    bumpScale: 0.0035,
    roughness: 0.7,
    metalness: 0.03,
  });

  const crispLapelMat = new THREE.MeshStandardMaterial({
    color: 0xf8f5ee,
    map: tex.suitMap,
    bumpMap: tex.suitBump,
    bumpScale: 0.0028,
    roughness: 0.54,
    metalness: 0.04,
  });

  const suitSeamMat = new THREE.MeshStandardMaterial({
    color: 0xbcb2a0,
    roughness: 0.86,
  });

  const jacketUnderHemMat = new THREE.MeshStandardMaterial({
    color: 0x9b9282,
    roughness: 0.92,
  });

  const whiteFurMat = new THREE.MeshStandardMaterial({
    color: 0xf2eee4,
    map: tex.furMap,
    bumpMap: tex.furBump,
    bumpScale: 0.015,
    roughness: 0.85,
    metalness: 0.0,
  });

  const chestFurMat = new THREE.MeshStandardMaterial({
    color: 0xe6dfd1,
    map: tex.chestFurMap,
    bumpMap: tex.chestFurBump,
    bumpScale: 0.022,
    roughness: 0.86,
    metalness: 0.0,
  });

  const faceFurMat = new THREE.MeshStandardMaterial({
    color: 0xf6f2ea,
    map: tex.faceMap,
    bumpMap: tex.faceBump,
    bumpScale: 0.012,
    roughness: 0.82,
    metalness: 0.0,
  });

  const earDarkRimMat = new THREE.MeshStandardMaterial({
    color: 0x564738,
    roughness: 0.9,
  });

  const earInnerMat = new THREE.MeshStandardMaterial({
    color: 0xb4a48e,
    roughness: 0.9,
  });

  const maneCoreMat = new THREE.MeshStandardMaterial({
    color: 0xdad3c5,
    map: tex.maneMap,
    bumpMap: tex.maneBump,
    bumpScale: 0.02,
    roughness: 0.88,
    metalness: 0.0,
  });

  const maneFeatheredMat = new THREE.MeshStandardMaterial({
    color: 0xfefcf8,
    map: tex.maneCardMap,
    alphaMap: tex.maneCardAlpha,
    bumpMap: tex.maneCardBump,
    bumpScale: 0.024,
    alphaTest: 0.36,
    roughness: 0.82,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xf3be34,
    metalness: 0.96,
    roughness: 0.16,
    clearcoat: 0.82,
  });

  const champagneSilkMat = new THREE.MeshStandardMaterial({
    color: 0xc9a359,
    roughness: 0.4,
    metalness: 0.24,
  });

  const oxfordLeatherMat = new THREE.MeshPhysicalMaterial({
    color: 0x8a4a21,
    map: tex.leatherMap,
    bumpMap: tex.leatherBump,
    bumpScale: 0.006,
    roughness: 0.22,
    metalness: 0.08,
    clearcoat: 0.88,
    clearcoatRoughness: 0.14,
  });

  const burnishedToeMat = new THREE.MeshPhysicalMaterial({
    color: 0x512710,
    map: tex.leatherMap,
    roughness: 0.16,
    metalness: 0.1,
    clearcoat: 0.94,
    clearcoatRoughness: 0.12,
  });

  const soleLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x22120a,
    roughness: 0.58,
  });

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x241b18,
    roughness: 0.42,
    metalness: 0.08,
  });

  const nosePadMat = new THREE.MeshPhysicalMaterial({
    color: 0x42332d,
    roughness: 0.34,
    metalness: 0.04,
    clearcoat: 0.36,
  });

  const noseInnerPinkMat = new THREE.MeshPhysicalMaterial({
    color: 0x8f6f64,
    roughness: 0.4,
    clearcoat: 0.25,
  });

  const mouthInnerMat = new THREE.MeshStandardMaterial({
    color: 0x2a1818,
    roughness: 0.92,
  });

  const toothMat = new THREE.MeshStandardMaterial({
    color: 0xfcf9f0,
    roughness: 0.16,
    metalness: 0.04,
  });

  const whiskerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.4,
    transparent: true,
    opacity: 0.44,
  });

  const eyeAmberMat = new THREE.MeshPhysicalMaterial({
    color: 0xb6711d,
    emissive: 0x401f00,
    emissiveIntensity: 0.14,
    roughness: 0.08,
    metalness: 0.04,
    clearcoat: 1.0,
  });

  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const sunglassesLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0c10,
    roughness: 0.08,
    metalness: 0.55,
    clearcoat: 1.0,
  });

  // Soft radial contact shadow flush on ground
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.84, 24),
    new THREE.MeshBasicMaterial({
      map: contactShadowTexture,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  // Golden Aura Shockwave Ring
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 1.38, 36),
    new THREE.MeshBasicMaterial({
      color: 0xffd24d,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.08;
  root.add(auraRing);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // =========================================================================
  // 1. LEGS: PRESSED-CREASE SLIM IVORY TROUSERS & BURNISHED COGNAC OXFORDS
  // =========================================================================
  function buildLeg(side: -1 | 1): THREE.Group {
    const hip = new THREE.Group();
    hip.position.set(side * 0.144, 0.96, 0);

    // Slim tailored ivory wool trouser leg with zero-break hem cleanly revealing burnished cognac Oxfords!
    const trouserGeo = createLoftedTube(
      [
        { y: -0.788, rx: 0.071, rz: 0.08, cx: side * 0.015, cz: 0.004, crease: 0.016 },
        { y: -0.66, rx: 0.08, rz: 0.088, cx: side * 0.014, cz: 0.002, crease: 0.016 },
        { y: -0.49, rx: 0.089, rz: 0.098, cx: side * 0.01, cz: -0.004, crease: 0.016 },
        { y: -0.35, rx: 0.093, rz: 0.102, cx: side * 0.006, cz: 0.007, crease: 0.014 },
        { y: -0.16, rx: 0.11, rz: 0.118, cx: side * 0.002, cz: 0.006, crease: 0.011 },
        { y: 0.02, rx: 0.119, rz: 0.124, cx: 0, cz: 0, crease: 0.005 },
      ],
      20,
      true,
      true
    );
    const trouserMesh = new THREE.Mesh(trouserGeo, ivorySuitMat);
    trouserMesh.castShadow = true;
    hip.add(trouserMesh);

    // Gleaming Burnished Cognac-Chestnut Cap-Toe Oxford Dress Shoe (flush at y = 0!)
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(side * 0.016, -0.96, 0.064);
    shoeGroup.rotation.y = side * 0.17;
    shoeGroup.scale.set(1.04, 1.04, 1.08);

    const vampParts: THREE.BufferGeometry[] = [];
    const m = new THREE.Matrix4();

    // Sculpted leather ankle quarter meeting trouser hem cleanly
    const ankleQuarter = new THREE.CylinderGeometry(0.058, 0.065, 0.16, 16);
    m.makeTranslation(0, 0.092, -0.044);
    vampParts.push(prepForMerge(ankleQuarter, m));
    ankleQuarter.dispose();

    // Sleek sculpted Italian leather instep & vamp
    const midUpper = new THREE.SphereGeometry(0.07, 16, 12);
    m.compose(
      new THREE.Vector3(0, 0.072, 0.038),
      new THREE.Quaternion(),
      new THREE.Vector3(0.96, 0.86, 2.02)
    );
    vampParts.push(prepForMerge(midUpper, m));
    midUpper.dispose();

    const shoeUpperMesh = new THREE.Mesh(safeMerge(vampParts), oxfordLeatherMat);
    shoeUpperMesh.castShadow = true;
    shoeGroup.add(shoeUpperMesh);

    // Prominent Hand-Burnished Darker Almond Cap-Toe + Stitched Cap Seam Ridge
    const toeCapGeo = new THREE.SphereGeometry(0.065, 16, 12);
    toeCapGeo.scale(0.94, 0.58, 1.56);
    const toeCap = new THREE.Mesh(toeCapGeo, burnishedToeMat);
    toeCap.position.set(0, 0.05, 0.158);
    toeCap.castShadow = true;
    shoeGroup.add(toeCap);

    // Stitched cap-toe welt ridge across forefoot
    const capSeam = new THREE.Mesh(
      new THREE.TorusGeometry(0.056, 0.0042, 6, 14, Math.PI),
      soleLeatherMat
    );
    capSeam.position.set(0, 0.054, 0.118);
    capSeam.rotation.x = -0.35;
    shoeGroup.add(capSeam);

    // Stacked dark-espresso dress sole, heel & 5 neat Oxford dress laces
    const darkShoeParts: THREE.BufferGeometry[] = [];

    const outsole = new THREE.BoxGeometry(0.124, 0.022, 0.35);
    m.makeTranslation(0, 0.016, 0.058);
    darkShoeParts.push(prepForMerge(outsole, m));
    outsole.dispose();

    const soleTip = new THREE.CylinderGeometry(0.059, 0.061, 0.022, 14);
    m.makeTranslation(0, 0.016, 0.22);
    darkShoeParts.push(prepForMerge(soleTip, m));
    soleTip.dispose();

    const heelBlock = new THREE.BoxGeometry(0.116, 0.032, 0.104);
    m.makeTranslation(0, 0.016, -0.068);
    darkShoeParts.push(prepForMerge(heelBlock, m));
    heelBlock.dispose();

    const laceBar = new THREE.BoxGeometry(0.054, 0.007, 0.008);
    for (let li = 0; li < 5; li++) {
      m.makeTranslation(0, 0.118 - li * 0.01, 0.028 + li * 0.018);
      darkShoeParts.push(prepForMerge(laceBar, m));
    }
    laceBar.dispose();

    shoeGroup.add(new THREE.Mesh(safeMerge(darkShoeParts), soleLeatherMat));

    hip.add(shoeGroup);
    return hip;
  }

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // =========================================================================
  // 2. PELVIS & BESPOKE ITALIAN V-TAPER IVORY BLAZER (CRISP 360° HEM!)
  // =========================================================================
  const trouserPelvisGeo = createLoftedTube(
    [
      { y: 0.85, rx: 0.2, rz: 0.124, squareness: 0.18 },
      { y: 0.95, rx: 0.214, rz: 0.13, squareness: 0.22 },
      { y: 1.05, rx: 0.198, rz: 0.123, squareness: 0.2 },
    ],
    20,
    true,
    true
  );
  const trouserPelvis = new THREE.Mesh(trouserPelvisGeo, ivorySuitMat);
  trouserPelvis.castShadow = true;
  bodyGroup.add(trouserPelvis);

  // Subtle dark brown leather belt & gold buckle peeking cleanly beneath lower cutaway
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.202, 0.204, 0.036, 16),
    burnishedToeMat
  );
  belt.scale.set(1.0, 1, 0.62);
  belt.position.set(0, 1.015, 0.004);
  bodyGroup.add(belt);

  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.03, 0.018), goldMat);
  beltBuckle.position.set(0, 1.01, 0.132);
  bodyGroup.add(beltBuckle);

  // Crisp Tailored Heroic V-Taper Italian White Suit Jacket (clean flat horizontal hem at y=0.895!)
  const blazerGeo = createLoftedTube(
    [
      { y: 0.895, rx: 0.254, rz: 0.166, cz: -0.004, squareness: 0.44 }, // razor-clean horizontal hem!
      { y: 0.995, rx: 0.24, rz: 0.16, cz: -0.003, squareness: 0.38 },
      { y: 1.135, rx: 0.216, rz: 0.148, cz: 0.0, squareness: 0.34, backPinch: 0.025 }, // athletic V-taper waist!
      { y: 1.26, rx: 0.242, rz: 0.158, cz: 0.003, squareness: 0.38, backPinch: 0.018 },
      { y: 1.42, rx: 0.294, rz: 0.172, cz: 0.004, squareness: 0.46, backPinch: 0.01 }, // broad muscular chest
      { y: 1.565, rx: 0.324, rz: 0.162, cz: 0.0, squareness: 0.56 }, // structured Italian shoulders
      { y: 1.638, rx: 0.28, rz: 0.138, cz: -0.004, squareness: 0.46 },
    ],
    28,
    true,
    true
  );
  const blazerMesh = new THREE.Mesh(blazerGeo, ivorySuitMat);
  blazerMesh.castShadow = true;
  bodyGroup.add(blazerMesh);

  // Subtle tailored under-hem shadow line flush beneath the horizontal blazer hem (no floating bar!)
  const hemShadowLip = new THREE.Mesh(
    createLoftedTube(
      [
        { y: 0.89, rx: 0.242, rz: 0.156, cz: -0.004, squareness: 0.42 },
        { y: 0.896, rx: 0.248, rz: 0.161, cz: -0.004, squareness: 0.44 },
      ],
      24,
      false,
      true
    ),
    jacketUnderHemMat
  );
  bodyGroup.add(hemShadowLip);

  // Subtle flush tailored cutaway seam lines beneath bottom button (sleek Italian fit, zero sticking-out slabs!)
  [-1, 1].forEach((side) => {
    const cutSeamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.12, 0.153),
      new THREE.Vector3(side * 0.022, 1.01, 0.161),
      new THREE.Vector3(side * 0.058, 0.902, 0.164),
    ]);
    const cutSeam = new THREE.Mesh(
      new THREE.TubeGeometry(cutSeamCurve, 10, 0.004, 6, false),
      suitSeamMat
    );
    bodyGroup.add(cutSeam);
  });

  // Bare Muscular Snowy-White Lion Fur Chest inside deep V-opening (mapped cleanly to chestFurMap!)
  const chestPlateGeo = new THREE.SphereGeometry(
    0.188,
    24,
    18,
    -Math.PI * 0.36,
    Math.PI * 0.72,
    Math.PI * 0.2,
    Math.PI * 0.62
  );
  chestPlateGeo.scale(0.88, 1.38, 0.62);
  const chestPlate = new THREE.Mesh(chestPlateGeo, chestFurMat);
  chestPlate.position.set(0, 1.445, 0.088);
  bodyGroup.add(chestPlate);

  // Sturdy lion neck column tucked behind the furry chest plate
  const neckCol = new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.132, 0.34, 16), whiteFurMat);
  neckCol.scale.set(1.06, 1, 0.84);
  neckCol.position.set(0, 1.56, 0.036);
  bodyGroup.add(neckCol);

  // Crisp Tailored Slim Beveled Notched Lapels (hugging chest flush like sheru_bhai_b4bb545b.webp)
  function buildNotchedLapel(side: -1 | 1): THREE.Mesh {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(side * 0.02, 0.012);
    s.lineTo(side * 0.138, 0.356);
    s.lineTo(side * 0.184, 0.394);
    s.lineTo(side * 0.214, 0.366);
    s.lineTo(side * 0.178, 0.328);
    s.lineTo(side * 0.21, 0.304);
    s.lineTo(side * 0.068, 0.032);
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    const mesh = new THREE.Mesh(geo, crispLapelMat);
    mesh.position.set(0, 1.235, 0.165);
    mesh.rotation.x = -0.055;
    mesh.rotation.y = side * -0.14;
    mesh.castShadow = true;
    return mesh;
  }

  bodyGroup.add(buildNotchedLapel(-1), buildNotchedLapel(1));

  // Tailored Suit Collar Wrap around neck
  const collarRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.144, 0.024, 8, 20, Math.PI * 1.2),
    crispLapelMat
  );
  collarRing.position.set(0, 1.625, -0.01);
  collarRing.rotation.x = Math.PI * 0.5;
  collarRing.rotation.z = Math.PI * 0.9;
  bodyGroup.add(collarRing);

  // Bespoke Tailoring Seams & Flap Pockets (Front Hips, Breast Welt, Center-Back & Princess Seams)
  const tailoringParts: THREE.BufferGeometry[] = [];
  const tm = new THREE.Matrix4();

  [-1, 1].forEach((side) => {
    const flap = new THREE.BoxGeometry(0.128, 0.034, 0.013);
    tm.compose(
      new THREE.Vector3(side * 0.145, 1.078, 0.162),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, side * 0.24, side * -0.025)),
      new THREE.Vector3(1, 1, 1)
    );
    tailoringParts.push(prepForMerge(flap, tm));
    flap.dispose();

    // Subtle dark welt shadow line right above each hip pocket flap
    const flapLine = new THREE.BoxGeometry(0.126, 0.006, 0.014);
    tm.compose(
      new THREE.Vector3(side * 0.145, 1.097, 0.163),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, side * 0.24, side * -0.025)),
      new THREE.Vector3(1, 1, 1)
    );
    tailoringParts.push(prepForMerge(flapLine, tm));
    flapLine.dispose();

    // Tailored back princess seams matching sheru_bhai_4_6aca373a.webp!
    const backSeam = new THREE.BoxGeometry(0.007, 0.58, 0.007);
    tm.compose(
      new THREE.Vector3(side * 0.114, 1.23, -0.156),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, side * -0.068)),
      new THREE.Vector3(1, 1, 1)
    );
    tailoringParts.push(prepForMerge(backSeam, tm));
    backSeam.dispose();
  });

  // Left-chest (+X) breast welt pocket bar
  const welt = new THREE.BoxGeometry(0.106, 0.016, 0.014);
  tm.compose(
    new THREE.Vector3(0.172, 1.432, 0.168),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.34, 0.06)),
    new THREE.Vector3(1, 1, 1)
  );
  tailoringParts.push(prepForMerge(welt, tm));
  welt.dispose();

  // Front closure seam & Center-back vertical jacket seam
  const frontSeam = new THREE.BoxGeometry(0.006, 0.14, 0.008);
  tm.makeTranslation(0, 1.17, 0.168);
  tailoringParts.push(prepForMerge(frontSeam, tm));
  frontSeam.dispose();

  const centerBackSeam = new THREE.BoxGeometry(0.008, 0.68, 0.007);
  tm.makeTranslation(0, 1.24, -0.16);
  tailoringParts.push(prepForMerge(centerBackSeam, tm));
  centerBackSeam.dispose();

  bodyGroup.add(new THREE.Mesh(safeMerge(tailoringParts), suitSeamMat));

  // Folded 3-Peak Champagne-Gold Silk Pocket Square tucked neatly inside left breast pocket (+X)
  const pocketSquareParts: THREE.BufferGeometry[] = [];
  const psSpecs: Array<[number, number, number, number, number]> = [
    [0.154, 1.458, 0.172, 0.18, 0.054],
    [0.172, 1.464, 0.168, 0.0, 0.066],
    [0.188, 1.456, 0.162, -0.18, 0.052],
  ];
  psSpecs.forEach(([px, py, pz, rz, h]) => {
    const peak = new THREE.ConeGeometry(0.022, h, 4);
    tm.compose(
      new THREE.Vector3(px, py, pz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0.35, rz)),
      new THREE.Vector3(1, 1, 0.42)
    );
    pocketSquareParts.push(prepForMerge(peak, tm));
    peak.dispose();
  });
  bodyGroup.add(new THREE.Mesh(safeMerge(pocketSquareParts), champagneSilkMat));

  // =========================================================================
  // 2B. SIGNATURE 24K GOLD JEWELRY (2 CHUNKY CUBAN CHAINS + BROOCH + DOUBLE DRAPE + 2 BUTTONS)
  // =========================================================================
  const goldAccParts: THREE.BufferGeometry[] = [];

  // Chain 1 (Upper chunky Cuban-link chain sitting cleanly below chin mane!)
  const chain1Curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.118, 1.608, 0.132),
    new THREE.Vector3(-0.088, 1.528, 0.184),
    new THREE.Vector3(0.0, 1.478, 0.205),
    new THREE.Vector3(0.088, 1.528, 0.184),
    new THREE.Vector3(0.118, 1.608, 0.132),
  ]);
  goldAccParts.push(...createCubanChainGeometries(chain1Curve, 30, 0.015, 0.0064));

  // Chain 2 (Lower heavier Cuban-link chain draped proudly across bare muscular furry chest!)
  const chain2Curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.128, 1.598, 0.128),
    new THREE.Vector3(-0.094, 1.458, 0.194),
    new THREE.Vector3(0.0, 1.385, 0.214),
    new THREE.Vector3(0.094, 1.458, 0.194),
    new THREE.Vector3(0.128, 1.598, 0.128),
  ]);
  goldAccParts.push(...createCubanChainGeometries(chain2Curve, 36, 0.0175, 0.0076));

  // Left-Chest (+X) Ornate Gold Lion-Crest Rosette Lapel Pin (proudly visible on lapel surface!)
  const broochCore = new THREE.CylinderGeometry(0.025, 0.027, 0.015, 14);
  tm.compose(
    new THREE.Vector3(0.15, 1.528, 0.194),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0.24, 0)),
    new THREE.Vector3(1, 1, 1)
  );
  goldAccParts.push(prepForMerge(broochCore, tm));
  broochCore.dispose();

  const broochGem = new THREE.OctahedronGeometry(0.016, 0);
  tm.makeTranslation(0.152, 1.528, 0.204);
  goldAccParts.push(prepForMerge(broochGem, tm));
  broochGem.dispose();

  // Double Draped Gold Lapel Chains (Brooch Pin -> graceful twin catenaries below pocket -> Outer Pocket Edge!)
  const drape1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.152, 1.514, 0.196),
    new THREE.Vector3(0.16, 1.404, 0.2),
    new THREE.Vector3(0.188, 1.356, 0.188),
    new THREE.Vector3(0.214, 1.425, 0.162),
  ]);
  const drape1Geo = new THREE.TubeGeometry(drape1, 18, 0.0046, 6, false);
  goldAccParts.push(prepForMerge(drape1Geo));
  drape1Geo.dispose();

  const drape2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.154, 1.51, 0.196),
    new THREE.Vector3(0.168, 1.386, 0.2),
    new THREE.Vector3(0.194, 1.336, 0.186),
    new THREE.Vector3(0.216, 1.422, 0.16),
  ]);
  const drape2Geo = new THREE.TubeGeometry(drape2, 18, 0.0038, 6, false);
  goldAccParts.push(prepForMerge(drape2Geo));
  drape2Geo.dispose();

  // 2 Ornate Antique-Gold Blazer Front Buttons
  const btnGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.013, 12);
  tm.compose(
    new THREE.Vector3(0.004, 1.24, 0.172),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)),
    new THREE.Vector3(1, 1, 1)
  );
  goldAccParts.push(prepForMerge(btnGeo, tm));

  tm.compose(
    new THREE.Vector3(0.004, 1.132, 0.168),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)),
    new THREE.Vector3(1, 1, 1)
  );
  goldAccParts.push(prepForMerge(btnGeo, tm));
  btnGeo.dispose();

  const goldJewelryMesh = new THREE.Mesh(safeMerge(goldAccParts), goldMat);
  goldJewelryMesh.castShadow = true;
  bodyGroup.add(goldJewelryMesh);

  // =========================================================================
  // 3. SEAMLESS TAILORED ARMS, 4 GOLD CUFF BUTTONS & 5-CLAWED FURRY LION PAWS
  // =========================================================================
  function buildArm(side: -1 | 1): THREE.Group {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.28, 1.56, -0.005);

    const sleeveParts: THREE.BufferGeometry[] = [];
    const sm = new THREE.Matrix4();

    // Flush-blended Italian tailored shoulder head (zero bulbous deltoid bump!)
    const shoulderCap = new THREE.SphereGeometry(0.088, 16, 12);
    sm.compose(
      new THREE.Vector3(side * 0.006, -0.012, 0),
      new THREE.Quaternion(),
      new THREE.Vector3(0.92, 0.94, 0.96)
    );
    sleeveParts.push(prepForMerge(shoulderCap, sm));
    shoulderCap.dispose();

    const sleeveGeo = createLoftedTube(
      [
        { y: -0.578, rx: 0.054, rz: 0.058, cx: side * 0.036, cz: 0.044 }, // tailored wrist cuff
        { y: -0.45, rx: 0.066, rz: 0.072, cx: side * 0.042, cz: 0.022 }, // forearm
        { y: -0.31, rx: 0.076, rz: 0.082, cx: side * 0.044, cz: -0.005 }, // natural athletic elbow
        { y: -0.15, rx: 0.088, rz: 0.094, cx: side * 0.028, cz: 0.003 }, // sleek bicep
        { y: -0.02, rx: 0.086, rz: 0.092, cx: side * 0.008, cz: 0.0 },
      ],
      18,
      true,
      true
    );
    sleeveParts.push(prepForMerge(sleeveGeo));
    sleeveGeo.dispose();

    const sleeveMesh = new THREE.Mesh(safeMerge(sleeveParts), ivorySuitMat);
    sleeveMesh.castShadow = true;
    shoulder.add(sleeveMesh);

    // Crisp white inner cuff edge peeking at wrist
    const innerCuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.05, 0.022, 16),
      crispLapelMat
    );
    innerCuff.position.set(side * 0.036, -0.588, 0.046);
    shoulder.add(innerCuff);

    // 4 neat stacked 24K gold surgeon's cuff buttons on outer-back wrist seam (matches back view!)
    const cuffBtnParts: THREE.BufferGeometry[] = [];
    const cBtn = new THREE.CylinderGeometry(0.0074, 0.0074, 0.009, 8);
    const bm = new THREE.Matrix4();
    for (let bi = 0; bi < 4; bi++) {
      bm.compose(
        new THREE.Vector3(side * 0.089, -0.562 + bi * 0.0165, 0.028 - bi * 0.003),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)),
        new THREE.Vector3(1, 1, 1)
      );
      cuffBtnParts.push(prepForMerge(cBtn, bm));
    }
    cBtn.dispose();
    shoulder.add(new THREE.Mesh(safeMerge(cuffBtnParts), goldMat));

    // Sculpted Powerful 5-Fingered White Lion Paw Hand with Curved Obsidian Claws!
    const pawGroup = new THREE.Group();
    pawGroup.position.set(side * 0.036, -0.608, 0.052);
    shoulder.add(pawGroup);

    const pawFurParts: THREE.BufferGeometry[] = [];
    const clawParts: THREE.BufferGeometry[] = [];
    const pm = new THREE.Matrix4();

    const wristJoin = new THREE.SphereGeometry(0.055, 12, 10);
    pm.compose(
      new THREE.Vector3(0, -0.01, 0),
      new THREE.Quaternion(),
      new THREE.Vector3(1.02, 0.92, 0.96)
    );
    pawFurParts.push(prepForMerge(wristJoin, pm));
    wristJoin.dispose();

    const palm = new THREE.SphereGeometry(0.068, 14, 12);
    pm.compose(
      new THREE.Vector3(side * 0.006, -0.058, 0.004),
      new THREE.Quaternion(),
      new THREE.Vector3(0.88, 1.08, 1.16)
    );
    pawFurParts.push(prepForMerge(palm, pm));
    palm.dispose();

    const fingerSpecs = [
      { z: 0.046, y: -0.104, len: 0.072, r: 0.0175 },
      { z: 0.016, y: -0.11, len: 0.078, r: 0.0185 },
      { z: -0.014, y: -0.105, len: 0.074, r: 0.0175 },
      { z: -0.042, y: -0.096, len: 0.062, r: 0.0155 },
    ];

    const segGeo = new THREE.CapsuleGeometry(1, 1, 4, 8);
    const clawGeo = new THREE.ConeGeometry(0.0082, 0.032, 6);

    fingerSpecs.forEach((f) => {
      pm.compose(
        new THREE.Vector3(side * 0.014, f.y, f.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, side * -0.18)),
        new THREE.Vector3(f.r, f.len * 0.36, f.r)
      );
      pawFurParts.push(prepForMerge(segGeo, pm));

      pm.compose(
        new THREE.Vector3(side * 0.002, f.y - f.len * 0.52, f.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, side * 0.44)),
        new THREE.Vector3(f.r * 0.88, f.len * 0.32, f.r * 0.88)
      );
      pawFurParts.push(prepForMerge(segGeo, pm));

      pm.compose(
        new THREE.Vector3(side * -0.013, f.y - f.len * 0.86, f.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, side * -0.6)),
        new THREE.Vector3(1, 1, 1)
      );
      clawParts.push(prepForMerge(clawGeo, pm));
    });

    // Opposable furry thumb + claw
    pm.compose(
      new THREE.Vector3(side * -0.018, -0.074, 0.064),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.52, 0, side * 0.34)),
      new THREE.Vector3(0.02, 0.038, 0.02)
    );
    pawFurParts.push(prepForMerge(segGeo, pm));

    pm.compose(
      new THREE.Vector3(side * -0.029, -0.114, 0.08),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI - 0.35, 0, side * -0.46)),
      new THREE.Vector3(1.06, 1.06, 1.06)
    );
    clawParts.push(prepForMerge(clawGeo, pm));

    segGeo.dispose();
    clawGeo.dispose();

    const pawMesh = new THREE.Mesh(safeMerge(pawFurParts), whiteFurMat);
    pawMesh.castShadow = true;
    const clawsMesh = new THREE.Mesh(safeMerge(clawParts), obsidianMat);
    pawGroup.add(pawMesh, clawsMesh);

    return shoulder;
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  bodyGroup.add(leftArm, rightArm);

  // Golden Cash-Gun attached to right paw
  const cashGunGroup = new THREE.Group();
  cashGunGroup.position.set(0.045, -0.66, 0.14);
  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.28), goldMat);
  const gunBarrel = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.05, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x2c4c34, roughness: 0.4 })
  );
  gunBarrel.position.set(0, 0.03, 0.16);
  cashGunGroup.add(gunBody, gunBarrel);
  cashGunGroup.visible = false;
  rightArm.add(cashGunGroup);

  // =========================================================================
  // 4. LONG SWEEPING WHITE LION TAIL WITH FEATHERED TEARDROP PLUME (sheru_bhai_4!)
  // =========================================================================
  const tailBase = new THREE.Group();
  tailBase.position.set(0, 0.892, -0.16);
  bodyGroup.add(tailBase);

  const tailUpperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.015, 0.01),
    new THREE.Vector3(0.004, -0.09, -0.052),
    new THREE.Vector3(-0.008, -0.21, -0.076),
    new THREE.Vector3(-0.024, -0.33, -0.082),
  ]);
  const tailUpperMesh = new THREE.Mesh(
    new THREE.TubeGeometry(tailUpperCurve, 14, 0.028, 10, false),
    whiteFurMat
  );
  tailUpperMesh.castShadow = true;
  tailBase.add(tailUpperMesh);

  const tailMid = new THREE.Group();
  tailMid.position.set(-0.024, -0.32, -0.074);
  tailBase.add(tailMid);

  // Sweeps gracefully down to lower-calf height (y ~ 0.18 above ground — exact sheru_bhai_4 match!)
  const tailLowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.026, -0.095, -0.004),
    new THREE.Vector3(-0.072, -0.19, 0.004),
    new THREE.Vector3(-0.125, -0.26, 0.012),
  ]);
  const tailLowerMesh = new THREE.Mesh(
    new THREE.TubeGeometry(tailLowerCurve, 14, 0.022, 10, false),
    whiteFurMat
  );
  tailLowerMesh.castShadow = true;
  tailMid.add(tailLowerMesh);

  // Lush Feathered Alpha-Cutout Teardrop Tail Plume (matches sheru_bhai_4_6aca373a.webp!)
  const tuftCore = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), maneCoreMat);
  tuftCore.scale.set(0.88, 1.85, 0.88);
  tuftCore.position.set(-0.152, -0.298, 0.014);
  tuftCore.rotation.z = -0.58;
  tailMid.add(tuftCore);

  const tuftCardParts: THREE.BufferGeometry[] = [];
  const tfm = new THREE.Matrix4();
  for (let ti = 0; ti < 10; ti++) {
    const ang = (ti / 10) * Math.PI * 2;
    const cardGeo = createCurvedFurCardGeometry(0.19, 0.09, 0.015, -0.025, 0.014, 0.008);
    tfm.compose(
      new THREE.Vector3(-0.118 + Math.cos(ang) * 0.012, -0.245, 0.012 + Math.sin(ang) * 0.012),
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(Math.sin(ang) * 0.14, ang, -0.56 + Math.cos(ang) * 0.1)
      ),
      new THREE.Vector3(1, 1, 1)
    );
    tuftCardParts.push(prepForMerge(cardGeo, tfm));
    cardGeo.dispose();
  }
  const tailTuftMesh = new THREE.Mesh(safeMerge(tuftCardParts), maneFeatheredMat);
  tailTuftMesh.castShadow = true;
  tailMid.add(tailTuftMesh);

  // =========================================================================
  // 5. CONTINUOUS SCULPTED WHITE LION HEAD + 190-CARD ALPHA-FEATHERED MANE!
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.682, 0.02);
  bodyGroup.add(headGroup);

  // 5A. Single Seamless Sculpted Lion Head Mesh (mapped 1:1 to 1024x1024 faceMap!)
  const sculptedHeadGeo = createSculptedLionHeadGeometry();
  const sculptedHeadMesh = new THREE.Mesh(sculptedHeadGeo, faceFurMat);
  sculptedHeadMesh.castShadow = true;
  headGroup.add(sculptedHeadMesh);

  // 5B. Sculpted Broad Triangular Lion Nose Leather + Subtle Pink-Taupe Bridge Pad + Nostril Slits
  const noseShape = new THREE.Shape();
  noseShape.moveTo(0, -0.023);
  noseShape.quadraticCurveTo(0.032, -0.004, 0.039, 0.016);
  noseShape.quadraticCurveTo(0.018, 0.024, 0, 0.02);
  noseShape.quadraticCurveTo(-0.018, 0.024, -0.039, 0.016);
  noseShape.quadraticCurveTo(-0.032, -0.004, 0, -0.023);
  const noseGeo = new THREE.ExtrudeGeometry(noseShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  const noseMesh = new THREE.Mesh(noseGeo, nosePadMat);
  noseMesh.position.set(0, 0.114, 0.246);
  noseMesh.rotation.x = 0.2;
  headGroup.add(noseMesh);

  // Warm taupe-rose upper nose leather center pad (subtle lifelike white-lion nose detail!)
  const noseCenterPad = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), noseInnerPinkMat);
  noseCenterPad.scale.set(1.2, 0.56, 0.45);
  noseCenterPad.position.set(0, 0.123, 0.268);
  headGroup.add(noseCenterPad);

  // Sculpted Obsidian Lion Lips, Philtrum Cleft, Eyeliner Rims & Nostril Cavities
  const darkFaceParts: THREE.BufferGeometry[] = [];
  const fm = new THREE.Matrix4();

  // Carved dark nostril slits
  const nostrilGeo = new THREE.SphereGeometry(0.0075, 8, 6);
  [-1, 1].forEach((side) => {
    fm.compose(
      new THREE.Vector3(side * 0.017, 0.112, 0.271),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, side * 0.35, side * -0.45)),
      new THREE.Vector3(1.15, 0.55, 0.6)
    );
    darkFaceParts.push(prepForMerge(nostrilGeo, fm));
  });
  nostrilGeo.dispose();

  // Vertical philtrum seam from nose tip to upper lip
  const philtrum = new THREE.BoxGeometry(0.007, 0.034, 0.012);
  fm.makeTranslation(0, 0.084, 0.258);
  darkFaceParts.push(prepForMerge(philtrum, fm));
  philtrum.dispose();

  // Refined feline lip line (calm, regal, subtly parted lion mouth matching sheru_bhai_2 & 3!)
  const upperLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.054, 0.06, 0.2),
    new THREE.Vector3(-0.028, 0.063, 0.246),
    new THREE.Vector3(0, 0.067, 0.258),
    new THREE.Vector3(0.028, 0.063, 0.246),
    new THREE.Vector3(0.054, 0.06, 0.2),
  ]);
  const upperLipGeo = new THREE.TubeGeometry(upperLipCurve, 16, 0.0042, 6, false);
  darkFaceParts.push(prepForMerge(upperLipGeo));
  upperLipGeo.dispose();

  const lowerLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.046, 0.054, 0.198),
    new THREE.Vector3(-0.022, 0.049, 0.236),
    new THREE.Vector3(0, 0.048, 0.245),
    new THREE.Vector3(0.022, 0.049, 0.236),
    new THREE.Vector3(0.046, 0.054, 0.198),
  ]);
  const lowerLipGeo = new THREE.TubeGeometry(lowerLipCurve, 16, 0.0036, 6, false);
  darkFaceParts.push(prepForMerge(lowerLipGeo));
  lowerLipGeo.dispose();

  // Deep-set Almond Golden-Hazel Lion Eyes with Heavy Hooded Royal Upper Eyelids!
  [-1, 1].forEach((side) => {
    const eyeX = side * 0.061;
    const eyeY = 0.194;
    const eyeZ = 0.165;

    const liner = new THREE.TorusGeometry(0.021, 0.0044, 6, 16);
    fm.compose(
      new THREE.Vector3(eyeX, eyeY, eyeZ),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, side * 0.3, side * 0.22)),
      new THREE.Vector3(1.24, 0.56, 0.68)
    );
    darkFaceParts.push(prepForMerge(liner, fm));
    liner.dispose();

    const upperLid = new THREE.BoxGeometry(0.048, 0.0095, 0.016);
    fm.compose(
      new THREE.Vector3(eyeX, eyeY + 0.0082, eyeZ + 0.006),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.16, side * 0.3, side * 0.18)),
      new THREE.Vector3(1, 1, 1)
    );
    darkFaceParts.push(prepForMerge(upperLid, fm));
    upperLid.dispose();

    const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(0.019, 14, 12), eyeAmberMat);
    eyeBall.scale.set(1.12, 0.64, 0.82);
    eyeBall.position.set(eyeX, eyeY - 0.001, eyeZ - 0.004);
    eyeBall.rotation.y = side * 0.3;
    headGroup.add(eyeBall);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0092, 8, 8), obsidianMat);
    pupil.scale.set(0.76, 0.96, 0.6);
    pupil.position.set(eyeX + side * 0.003, eyeY - 0.001, eyeZ + 0.011);
    headGroup.add(pupil);

    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.003, 6, 6), catchlightMat);
    spark.position.set(eyeX + 0.0042, eyeY + 0.003, eyeZ + 0.015);
    headGroup.add(spark);
  });

  headGroup.add(new THREE.Mesh(safeMerge(darkFaceParts), obsidianMat));

  // Subtle narrow recessed mouth shadow + understated feline canines peeking softly
  const mouthCavity = new THREE.Mesh(
    new THREE.BoxGeometry(0.058, 0.012, 0.046),
    mouthInnerMat
  );
  mouthCavity.position.set(0, 0.056, 0.214);
  headGroup.add(mouthCavity);

  const teethParts: THREE.BufferGeometry[] = [];
  const fangGeo = new THREE.ConeGeometry(0.0042, 0.011, 6);
  [-1, 1].forEach((side) => {
    fm.compose(
      new THREE.Vector3(side * 0.02, 0.058, 0.238),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    teethParts.push(prepForMerge(fangGeo, fm));
  });
  const incisorBar = new THREE.BoxGeometry(0.024, 0.0048, 0.006);
  fm.makeTranslation(0, 0.06, 0.244);
  teethParts.push(prepForMerge(incisorBar, fm));
  fangGeo.dispose();
  incisorBar.dispose();
  headGroup.add(new THREE.Mesh(safeMerge(teethParts), toothMat));

  // Ultra-fine translucent white feline whisker filaments (6 per side)
  const whiskerParts: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    for (let wi = 0; wi < 6; wi++) {
      const row = Math.floor(wi / 3);
      const col = wi % 3;
      const wCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * (0.042 + col * 0.008), 0.088 - row * 0.014, 0.24 - col * 0.01),
        new THREE.Vector3(side * (0.098 + col * 0.01), 0.082 - row * 0.016, 0.228 - col * 0.014),
        new THREE.Vector3(side * (0.148 + col * 0.012), 0.064 - row * 0.022, 0.208 - col * 0.018),
      ]);
      const wg = new THREE.TubeGeometry(wCurve, 6, 0.00062, 4, false);
      whiskerParts.push(prepForMerge(wg));
      wg.dispose();
    }
  });
  headGroup.add(new THREE.Mesh(safeMerge(whiskerParts), whiskerMat));

  // Natural Rounded White-Lion Ears Nestled into Upper Mane (soft fawn interior, dark taupe back rim!)
  [-1, 1].forEach((side) => {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.128, 0.282, 0.016);
    earGroup.rotation.z = side * -0.46;
    earGroup.rotation.y = side * 0.42;

    const outerEar = new THREE.Mesh(new THREE.SphereGeometry(0.046, 14, 12), earDarkRimMat);
    outerEar.scale.set(0.95, 1.04, 0.48);
    earGroup.add(outerEar);

    const earRim = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.011, 8, 16), faceFurMat);
    earRim.position.z = 0.012;
    earGroup.add(earRim);

    const earHollow = new THREE.Mesh(new THREE.CircleGeometry(0.026, 12), earInnerMat);
    earHollow.position.z = 0.015;
    earGroup.add(earHollow);

    // Generous fluffy cream ear-base fur tuft softening the lower ear opening like real lions!
    const earTuft = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.048, 6), faceFurMat);
    earTuft.position.set(side * -0.012, -0.01, 0.022);
    earTuft.rotation.z = side * -0.58;
    earGroup.add(earTuft);

    headGroup.add(earGroup);
  });

  // =========================================================================
  // 5C. TWO-LAYER VOLUMETRIC CORE + 206-CARD WILD SPIKY FEATHERED SNOWY MANE!
  //     (Zero helmet dome! Wild spiky crown between dark-rimmed ears + shaggy V-cascade back!)
  // =========================================================================
  const maneCoreParts: THREE.BufferGeometry[] = [];
  const mm = new THREE.Matrix4();

  // Compact inner AO mane core tucked strictly INSIDE the feathered fur cards (never pokes through!)
  const crownCore = new THREE.SphereGeometry(0.132, 16, 14);
  mm.compose(
    new THREE.Vector3(0, 0.205, -0.035),
    new THREE.Quaternion(),
    new THREE.Vector3(1.12, 1.05, 1.0)
  );
  maneCoreParts.push(prepForMerge(crownCore, mm));
  crownCore.dispose();

  const ruffCore = new THREE.TorusGeometry(0.136, 0.046, 10, 20);
  mm.compose(
    new THREE.Vector3(0, 0.135, 0.005),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0.14, 0, 0)),
    new THREE.Vector3(1.04, 1.12, 0.82)
  );
  maneCoreParts.push(prepForMerge(ruffCore, mm));
  ruffCore.dispose();

  // Compact Back V-cascade inner volume tucked cleanly beneath the 56 shaggy back cards
  const backManeCoreGeo = createLoftedTube(
    [
      { y: -0.245, rx: 0.018, rz: 0.016, cz: -0.172 },
      { y: -0.13, rx: 0.082, rz: 0.038, cz: -0.168 },
      { y: -0.01, rx: 0.15, rz: 0.06, cz: -0.15 },
      { y: 0.12, rx: 0.18, rz: 0.078, cz: -0.118 },
      { y: 0.24, rx: 0.142, rz: 0.075, cz: -0.07 },
    ],
    18,
    true,
    true
  );
  maneCoreParts.push(prepForMerge(backManeCoreGeo));
  backManeCoreGeo.dispose();

  const maneCoreMesh = new THREE.Mesh(safeMerge(maneCoreParts), maneCoreMat);
  maneCoreMesh.castShadow = true;
  headGroup.add(maneCoreMesh);

  // Layer 2: 206 Curved Alpha-Feathered Lion Hair Cards merged into 1 single draw call!
  const maneCardParts: THREE.BufferGeometry[] = [];

  function addFurCard(
    pos: [number, number, number],
    rot: [number, number, number],
    length: number,
    width: number,
    bendZ: number,
    bendX: number,
    archDepth = 0.016
  ) {
    const cardGeo = createCurvedFurCardGeometry(length, width, bendZ, bendX, archDepth, 0.012);
    mm.compose(
      new THREE.Vector3(pos[0], pos[1], pos[2]),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ')),
      new THREE.Vector3(1, 1, 1)
    );
    maneCardParts.push(prepForMerge(cardGeo, mm));
    cardGeo.dispose();
  }

  // ZONE 1: BROAD MAJESTIC WINDSWEPT CROWN HALO (48 full-width radiating feathered tufts across forehead, temples & behind ears!)
  // Wide front forehead crown fanning UP & OUTWARD across temples (no narrow mohawk!)
  for (let i = 0; i < 18; i++) {
    const u = (i / 17) * 2 - 1; // -1 .. +1 full width across temples!
    const x = u * 0.165;
    const z = 0.095 - Math.abs(u) * 0.085;
    const y = 0.278 - Math.abs(u) * 0.032;
    const jitter = ((i * 37) % 11) / 11 - 0.5;
    addFurCard(
      [x, y, z],
      [2.78 + jitter * 0.26, u * 0.45 + jitter * 0.16, -u * 0.72 + jitter * 0.18],
      0.145 + (1 - Math.abs(u) * 0.4) * 0.032 + (i % 3) * 0.014,
      0.112,
      0.048,
      u * 0.036,
      0.018
    );
  }
  // Mid-crown full royal halo wrapping generously BEHIND & ABOVE both ears!
  for (let i = 0; i < 16; i++) {
    const u = (i / 15) * 2 - 1;
    const x = u * 0.182;
    const z = 0.01 - Math.abs(u) * 0.075;
    const y = 0.296 - Math.abs(u) * 0.036;
    const jitter = ((i * 53) % 13) / 13 - 0.5;
    addFurCard(
      [x, y, z],
      [2.48 + jitter * 0.3, u * 0.52 + jitter * 0.18, -u * 0.86 + jitter * 0.18],
      0.172 + (1 - Math.abs(u) * 0.3) * 0.036 + (i % 2) * 0.018,
      0.126,
      0.056,
      u * 0.044,
      0.02
    );
  }
  // Rear-crown fluffy upward/back-sweeping crest (gives lush full back-view halo around dark-rimmed ears!)
  for (let i = 0; i < 14; i++) {
    const u = (i / 13) * 2 - 1;
    const x = u * 0.162;
    const z = -0.065 - (1 - Math.abs(u)) * 0.035;
    const y = 0.298 - Math.abs(u) * 0.032;
    const jitter = ((i * 29) % 9) / 9 - 0.5;
    addFurCard(
      [x, y, z],
      [2.08 + jitter * 0.28, Math.PI - u * 0.36, u * 0.62 + jitter * 0.18],
      0.168 + (1 - Math.abs(u) * 0.3) * 0.038,
      0.122,
      0.048,
      -u * 0.032,
      0.018
    );
  }

  // ZONE 2: WIDE OUTER SIDE-MANE HALO WRAPPING BEHIND EARS & TEMPLES (30 lush feathery cards!)
  for (let i = 0; i < 30; i++) {
    const side = i < 15 ? -1 : 1;
    const k = (i % 15) / 14;
    const jitter = ((i * 41) % 11) / 11 - 0.5;
    const x = side * (0.172 + Math.sin(k * Math.PI) * 0.068);
    const y = 0.292 - k * 0.282; // starts high behind the ears to frame them in snowy fur!
    const z = 0.015 - k * 0.125 + (i % 2) * 0.026;
    addFurCard(
      [x, y, z],
      [0.24 + k * 0.22 + jitter * 0.14, side * (0.76 - k * 0.28) + jitter * 0.18, side * (0.68 - k * 0.34)],
      0.225 + Math.sin(k * Math.PI) * 0.08 + (i % 3) * 0.018,
      0.132,
      -0.042,
      side * 0.052,
      0.018
    );
  }

  // ZONE 3: TIGHT FACE-FRAMING CHEEK & JAWLINE RUFF (34 overlapping feathery cards hugging face cleanly!)
  for (let i = 0; i < 34; i++) {
    const side = i < 17 ? -1 : 1;
    const k = (i % 17) / 16;
    const jitter = ((i * 23) % 9) / 9 - 0.5;
    const radX = 0.132 + Math.sin(k * Math.PI) * 0.048;
    const x = side * radX;
    const y = 0.255 - k * 0.275;
    const z = 0.094 - Math.abs(k - 0.32) * 0.105 + (i % 2) * 0.022;
    addFurCard(
      [x, y, z],
      [0.16 - k * 0.16 + jitter * 0.14, side * (0.44 - k * 0.2), side * (0.5 - k * 0.34)],
      0.195 + Math.sin(k * Math.PI) * 0.075,
      0.115,
      -0.035,
      side * 0.038,
      0.016
    );
  }

  // ZONE 4: TRIMMED POINTED CHIN BEARD & THROAT MANE (18 feathered cards — stops right above Chain 1!)
  for (let i = 0; i < 18; i++) {
    const u = (i / 17) * 2 - 1;
    const x = u * 0.128;
    const y = 0.032 - (1 - Math.abs(u)) * 0.022;
    const z = 0.124 - Math.abs(u) * 0.058 + (i % 2) * 0.012;
    addFurCard(
      [x, y, z],
      [-0.14 + Math.abs(u) * 0.12, u * 0.28, u * 0.16],
      0.118 + (1 - Math.abs(u)) * 0.045,
      0.095,
      0.014,
      u * 0.012,
      0.012
    );
  }

  // ZONE 5: WAVY SHOULDER MANTLE DRAPE (28 long feathered locks fanning across white blazer shoulders!)
  for (let i = 0; i < 28; i++) {
    const side = i < 14 ? -1 : 1;
    const k = (i % 14) / 13;
    const jitter = ((i * 19) % 7) / 7 - 0.5;
    const x = side * (0.174 + Math.sin(k * Math.PI) * 0.072);
    const y = 0.155 - k * 0.068;
    const z = 0.05 - k * 0.205;
    addFurCard(
      [x, y, z],
      [0.24 + k * 0.26 + jitter * 0.14, side * (0.56 - k * 0.44), side * (0.48 - k * 0.18)],
      0.248 + (1 - Math.abs(k - 0.5)) * 0.068,
      0.132,
      -0.048,
      side * 0.052,
      0.018
    );
  }

  // ZONE 6: ICONIC SHAGGY BACK V-CASCADE WATERFALL (56 wavy textured locks matching sheru_bhai_4!)
  const backRows: Array<{ y: number; z: number; count: number; spreadX: number; len: number; w: number }> = [
    { y: 0.278, z: -0.096, count: 9, spreadX: 0.182, len: 0.235, w: 0.132 },
    { y: 0.205, z: -0.136, count: 10, spreadX: 0.214, len: 0.275, w: 0.138 },
    { y: 0.122, z: -0.162, count: 10, spreadX: 0.2, len: 0.295, w: 0.138 },
    { y: 0.04, z: -0.174, count: 9, spreadX: 0.162, len: 0.288, w: 0.134 },
    { y: -0.04, z: -0.176, count: 8, spreadX: 0.118, len: 0.272, w: 0.126 },
    { y: -0.118, z: -0.172, count: 6, spreadX: 0.07, len: 0.25, w: 0.116 },
    { y: -0.185, z: -0.166, count: 4, spreadX: 0.026, len: 0.23, w: 0.104 },
  ];
  let backIdx = 0;
  backRows.forEach((row) => {
    for (let j = 0; j < row.count; j++) {
      const u = row.count === 1 ? 0 : (j / (row.count - 1)) * 2 - 1;
      const jitter = ((backIdx * 31) % 11) / 11 - 0.5;
      const x = u * row.spreadX + jitter * 0.012;
      const zCurve = row.z + Math.abs(u) * 0.044 - (backIdx % 2) * 0.018;
      const convergeZ = -u * 0.28;
      addFurCard(
        [x, row.y, zCurve],
        [0.14 + (backIdx % 3) * 0.06 + jitter * 0.1, Math.PI - u * 0.22 + jitter * 0.16, -convergeZ + jitter * 0.12],
        row.len + (1 - Math.abs(u)) * 0.048 + jitter * 0.024,
        row.w,
        0.036,
        u * 0.036,
        0.022
      );
      backIdx++;
    }
  });

  const maneFeatheredMesh = new THREE.Mesh(safeMerge(maneCardParts), maneFeatheredMat);
  maneFeatheredMesh.castShadow = true;
  headGroup.add(maneFeatheredMesh);

  // Toggleable Gold-Rimmed Dark Aviator Sunglasses
  const sunglassesGroup = new THREE.Group();
  sunglassesGroup.position.set(0, 0.192, 0.202);
  [-1, 1].forEach((side) => {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.044, 0.014), sunglassesLensMat);
    lens.position.set(side * 0.056, 0, -0.008);
    lens.rotation.y = side * 0.22;
    sunglassesGroup.add(lens);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.052, 0.01), goldMat);
    frame.position.set(side * 0.056, 0, -0.012);
    frame.rotation.y = side * 0.22;
    sunglassesGroup.add(frame);
  });
  const glassBridge = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.01, 0.012), goldMat);
  glassBridge.position.set(0, 0.012, 0.004);
  sunglassesGroup.add(glassBridge);
  sunglassesGroup.visible = false;
  headGroup.add(sunglassesGroup);

  let walkPhase = 0;

  // =========================================================================
  // 6. RIGGED GLB CHARACTER (/sheru_bhai_rigged.glb) + ANIMATION MIXER
  // =========================================================================
  const glbGroup = new THREE.Group();
  glbGroup.name = 'SheruBhaiGlbRoot';
  glbGroup.visible = false;
  root.add(glbGroup);

  const CROSSFADE_SECONDS = 0.2;
  let glbLoaded = false;
  let drivingHidden = false;
  let disposed = false;
  let mixer: THREE.AnimationMixer | null = null;
  const glbActions: Partial<Record<SheruGlbClipKey, THREE.AnimationAction>> = {};
  let activeGlbKey: SheruGlbClipKey | null = null;
  let activeGlbAction: THREE.AnimationAction | null = null;
  let latestAnimState: SheruAnimState = 'idle';

  const syncVisibility = () => {
    if (glbLoaded) {
      // Hide old procedural Sheru Bhai mesh once GLB finishes loading
      bodyGroup.visible = false;
      // Hide GLB while driving inside any vehicle
      glbGroup.visible = !drivingHidden;
      contactShadow.visible = !drivingHidden;
    } else {
      bodyGroup.visible = true;
      glbGroup.visible = false;
    }
  };

  const crossFadeToClip = (clipKey: SheruGlbClipKey, instant = false) => {
    const nextAction = glbActions[clipKey] ?? glbActions.idle;
    if (!nextAction) return;
    if (activeGlbKey === clipKey && activeGlbAction === nextAction) return;

    nextAction.enabled = true;
    nextAction.reset();
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);

    if (!instant && activeGlbAction && activeGlbAction !== nextAction) {
      nextAction.crossFadeFrom(activeGlbAction, CROSSFADE_SECONDS, false);
    } else if (!instant) {
      nextAction.fadeIn(CROSSFADE_SECONDS);
    }
    nextAction.play();
    activeGlbAction = nextAction;
    activeGlbKey = clipKey;
  };

  const gltfLoader = new GLTFLoader();

  const applyParsedGltf = (gltf: GLTF): string[] => {
    // Clear any previously mounted GLB instance & mixer
    if (mixer) {
      mixer.stopAllAction();
      mixer = null;
    }
    while (glbGroup.children.length > 0) {
      glbGroup.remove(glbGroup.children[0]);
    }
    for (const k of Object.keys(glbActions) as SheruGlbClipKey[]) {
      delete glbActions[k];
    }
    activeGlbKey = null;
    activeGlbAction = null;

    const model = gltf.scene;
    // Model is Y-up in metres (~1.9m tall), facing +Z (same forward axis as root), feet at y = 0
    model.position.set(0, 0, 0);
    model.rotation.set(0, 0, 0);

    model.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
          mesh.frustumCulled = false;
        }
      }
    });

    glbGroup.add(model);

    const clipNames = (gltf.animations ?? []).map((clip) => clip.name);
    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(model);
      const clipIndices = resolveSheruGlbClipIndices(clipNames);
      const keys: SheruGlbClipKey[] = ['idle', 'walk', 'run', 'wave', 'jump'];
      for (const key of keys) {
        const idx = clipIndices[key];
        if (idx === undefined) continue;
        const action = mixer.clipAction(gltf.animations[idx]);
        if (key === 'jump') {
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
        } else {
          action.setLoop(THREE.LoopRepeat, Infinity);
        }
        glbActions[key] = action;
      }

      // Fall back to first embedded clip as Idle if none matched by name
      if (!glbActions.idle && gltf.animations[0]) {
        const fallback = mixer.clipAction(gltf.animations[0]);
        fallback.setLoop(THREE.LoopRepeat, Infinity);
        glbActions.idle = fallback;
      }

      crossFadeToClip(selectSheruGlbClipKey(latestAnimState), true);
    }

    glbLoaded = true;
    syncVisibility();
    onGlbLoaded?.(clipNames);
    return clipNames;
  };

  const loadGlbFromBuffer = async (buffer: ArrayBuffer, persist = false): Promise<string[]> => {
    if (!isValidGlbBuffer(buffer)) {
      throw new Error('Selected file is not a valid binary .glb model.');
    }
    const gltf = await new Promise<GLTF>((resolve, reject) => {
      gltfLoader.parse(buffer.slice(0), '', resolve, reject);
    });
    if (disposed) return [];
    const clipNames = applyParsedGltf(gltf);
    if (persist) {
      await saveSheruGlbToStorage(buffer);
    }
    return clipNames;
  };

  // Auto-load from hosted /sheru_bhai_rigged.glb first, then fall back to persisted browser cache
  void (async () => {
    const hostedBuf = await fetchValidGlbFromUrls([
      'sheru_bhai_rigged.glb',
      'assets/aistudio/sheru_bhai_rigged.glb',
    ]);
    if (disposed) return;
    if (hostedBuf) {
      try {
        await loadGlbFromBuffer(hostedBuf, false);
        return;
      } catch {
        // Fall through to cached model if hosted file fails to parse
      }
    }
    const cachedBuf = await loadSheruGlbFromStorage();
    if (disposed || !cachedBuf) return;
    try {
      await loadGlbFromBuffer(cachedBuf, false);
    } catch {
      // Keep procedural Sheru Bhai mesh visible gracefully
    }
  })();

  return {
    root,
    bodyGroup,
    glbGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    tailBase,
    tailMid,
    sunglassesGroup,
    auraRing,
    cashGunGroup,
    contactShadow,
    isGlbLoaded() {
      return glbLoaded;
    },
    loadGlbFromBuffer,
    setDrivingHidden(driving: boolean) {
      drivingHidden = driving;
      syncVisibility();
    },
    setSunglasses(visible: boolean) {
      sunglassesGroup.visible = visible;
    },
    updateAnimation(
      dt: number,
      elapsed: number,
      animState: SheruAnimState,
      speedRatio: number,
      flexPulse: number
    ) {
      latestAnimState = animState;

      if (flexPulse > 0.01) {
        const s = 1 + (1 - flexPulse) * 4.5;
        auraRing.scale.set(s, s, 1);
        (auraRing.material as THREE.MeshBasicMaterial).opacity = flexPulse * 0.72;
      } else {
        (auraRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }

      if (glbLoaded) {
        drivingHidden = animState === 'driving';
        syncVisibility();
        if (!drivingHidden) {
          const desiredClip = selectSheruGlbClipKey(animState);
          crossFadeToClip(desiredClip);
          mixer?.update(dt);
        }
        return;
      }

      const damp = 1 - Math.exp(-12 * dt);

      cashGunGroup.visible = animState === 'cashSpray';

      if (animState === 'driving') {
        bodyGroup.position.y += (-0.36 - bodyGroup.position.y) * damp;
        leftLeg.rotation.x += (-1.25 - leftLeg.rotation.x) * damp;
        rightLeg.rotation.x += (-1.25 - rightLeg.rotation.x) * damp;
        leftArm.rotation.x += (-0.85 - leftArm.rotation.x) * damp;
        rightArm.rotation.x += (-0.85 - rightArm.rotation.x) * damp;
        leftArm.rotation.z += (0.14 - leftArm.rotation.z) * damp;
        rightArm.rotation.z += (-0.14 - rightArm.rotation.z) * damp;
        tailBase.rotation.y = Math.sin(elapsed * 2) * 0.1;
        contactShadow.visible = false;
        return;
      }

      contactShadow.visible = true;

      if (animState === 'walk' || animState === 'sprint') {
        const freq = animState === 'sprint' ? 11.2 : 7.0;
        const amp = animState === 'sprint' ? 0.74 : 0.45;
        walkPhase += dt * freq * Math.max(0.45, speedRatio);
        const s = Math.sin(walkPhase);
        const c = Math.cos(walkPhase);

        leftLeg.rotation.x = s * amp;
        rightLeg.rotation.x = -s * amp;
        leftArm.rotation.x = -s * amp * 0.75;
        rightArm.rotation.x = s * amp * 0.75;
        leftArm.rotation.z += (-0.06 - leftArm.rotation.z) * damp;
        rightArm.rotation.z += (0.06 - rightArm.rotation.z) * damp;

        bodyGroup.position.y = Math.abs(c) * (animState === 'sprint' ? 0.08 : 0.042);
        bodyGroup.rotation.z = s * 0.032;
        headGroup.rotation.y = -s * 0.055;
        tailBase.rotation.y = Math.sin(walkPhase * 0.85) * 0.36;
        tailMid.rotation.y = Math.sin(walkPhase * 0.85 - 0.65) * 0.28;
      } else if (animState === 'jump') {
        leftLeg.rotation.x += (-0.32 - leftLeg.rotation.x) * damp;
        rightLeg.rotation.x += (0.26 - rightLeg.rotation.x) * damp;
        leftArm.rotation.x += (-0.45 - leftArm.rotation.x) * damp;
        rightArm.rotation.x += (-0.45 - rightArm.rotation.x) * damp;
        leftArm.rotation.z += (-0.42 - leftArm.rotation.z) * damp;
        rightArm.rotation.z += (0.42 - rightArm.rotation.z) * damp;
        tailBase.rotation.x = 0.22;
      } else if (animState === 'flex') {
        leftArm.rotation.x += (-0.22 - leftArm.rotation.x) * damp;
        rightArm.rotation.x += (-0.22 - rightArm.rotation.x) * damp;
        leftArm.rotation.z += (-1.08 - leftArm.rotation.z) * damp;
        rightArm.rotation.z += (1.08 - rightArm.rotation.z) * damp;
        leftLeg.rotation.x += (0 - leftLeg.rotation.x) * damp;
        rightLeg.rotation.x += (0 - rightLeg.rotation.x) * damp;
        bodyGroup.position.y += (0.035 - bodyGroup.position.y) * damp;
        tailBase.rotation.y = Math.sin(elapsed * 5.5) * 0.3;
      } else if (animState === 'cashSpray') {
        rightArm.rotation.x += (-1.35 - rightArm.rotation.x) * damp;
        rightArm.rotation.z += (0.14 + Math.sin(elapsed * 16) * 0.14 - rightArm.rotation.z) * damp;
        leftArm.rotation.x += (-0.22 - leftArm.rotation.x) * damp;
        leftArm.rotation.z += (-0.45 - leftArm.rotation.z) * damp;
        leftLeg.rotation.x += (0 - leftLeg.rotation.x) * damp;
        rightLeg.rotation.x += (0 - rightLeg.rotation.x) * damp;
        bodyGroup.position.y += (Math.sin(elapsed * 10) * 0.022 - bodyGroup.position.y) * damp;
        tailBase.rotation.y = Math.sin(elapsed * 5) * 0.34;
      } else {
        const breath = Math.sin(elapsed * 2.0);
        bodyGroup.position.y += (breath * 0.012 - bodyGroup.position.y) * damp;
        bodyGroup.rotation.z += (Math.sin(elapsed * 1.0) * 0.01 - bodyGroup.rotation.z) * damp;
        headGroup.rotation.y += (Math.sin(elapsed * 0.7) * 0.07 - headGroup.rotation.y) * damp;
        leftLeg.rotation.x += (0 - leftLeg.rotation.x) * damp;
        rightLeg.rotation.x += (0 - rightLeg.rotation.x) * damp;
        leftArm.rotation.x += (0 - leftArm.rotation.x) * damp;
        rightArm.rotation.x += (0 - rightArm.rotation.x) * damp;
        leftArm.rotation.z += (-0.075 - leftArm.rotation.z) * damp;
        rightArm.rotation.z += (0.075 - rightArm.rotation.z) * damp;
        tailBase.rotation.y = Math.sin(elapsed * 2.0) * 0.2;
        tailMid.rotation.y = Math.sin(elapsed * 2.0 - 0.7) * 0.16;
      }
    },
    dispose() {
      disposed = true;
      if (mixer) {
        mixer.stopAllAction();
        mixer = null;
      }
    },
  };
}
