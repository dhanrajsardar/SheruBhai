import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Defines one longitudinal cross-section station along a car's Z axis (-Z rear -> +Z front).
 * Right-half profile points are automatically mirrored symmetrically across X=0
 * to create smooth, watertight, double-curved automotive sheet metal.
 */
export interface CarSectionStation {
  z: number;
  yBot: number; // Underbody center height
  wBot: number; // Lower sill half-width
  yRocker: number; // Outer rocker edge height
  wMid: number; // Widest lower-door / fender flare half-width
  yMid: number; // Widest point height
  wBelt: number; // Shoulder beltline half-width
  yBelt: number; // Shoulder beltline height
  wCrown: number; // Inner hood/deck/roof edge half-width
  yCrown: number; // Inner hood/deck/roof edge height
  yCenter: number; // Top center spine height (gives hood crown / power dome!)
}

export type WheelStyle =
  | 'lambo_deepdish'
  | 'ferrari_star'
  | 'rr_turbine'
  | 'muscle_classic'
  | 'mustang_modern';

/**
 * Safely merges an array of BufferGeometries by converting indexed geometries
 * to non-indexed and ensuring consistent position/normal/uv attributes.
 */
export function mergeParts(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (const raw of geometries) {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    const posCount = g.attributes.position.count;
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posCount * 2), 2));
    }
    // Strip any stray attributes (like tangent or color) so mergeGeometries never fails
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        g.deleteAttribute(key);
      }
    }
    normalized.push(g);
    raw.dispose();
  }
  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  if (!merged) {
    return new THREE.BoxGeometry(0.1, 0.1, 0.1);
  }
  return merged;
}

/**
 * Generates a smooth, watertight, double-curved 3D automotive body shell from
 * longitudinal cross-section stations (ordered strictly from rear -Z to front +Z).
 */
export function buildLoftedShell(stations: CarSectionStation[]): THREE.BufferGeometry {
  // 12-point symmetric cross-section loop per station (clockwise looking from +Z to -Z):
  // 0: (0, yBot) bottom center
  // 1: (+wBot, yRocker) right rocker
  // 2: (+wMid, yMid) right mid body / haunch
  // 3: (+wBelt, yBelt) right beltline shoulder
  // 4: (+wCrown, yCrown) right top crown edge
  // 5: (0, yCenter) top center spine
  // 6: (-wCrown, yCrown) left top crown edge
  // 7: (-wBelt, yBelt) left beltline shoulder
  // 8: (-wMid, yMid) left mid body / haunch
  // 9: (-wBot, yRocker) left rocker
  const ringLen = 10;
  const numStations = stations.length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const zMin = stations[0].z;
  const zMax = stations[numStations - 1].z;
  const zSpan = Math.max(0.001, zMax - zMin);

  for (let s = 0; s < numStations; s++) {
    const st = stations[s];
    const vCoord = (st.z - zMin) / zSpan;
    const pts: Array<[number, number]> = [
      [0, st.yBot],
      [st.wBot, st.yRocker],
      [st.wMid, st.yMid],
      [st.wBelt, st.yBelt],
      [st.wCrown, st.yCrown],
      [0, st.yCenter],
      [-st.wCrown, st.yCrown],
      [-st.wBelt, st.yBelt],
      [-st.wMid, st.yMid],
      [-st.wBot, st.yRocker],
    ];
    for (let p = 0; p < ringLen; p++) {
      positions.push(pts[p][0], pts[p][1], st.z);
      uvs.push(p / ringLen, vCoord);
    }
  }

  // Stitch side quads with verified outward normals
  for (let s = 0; s < numStations - 1; s++) {
    const rowA = s * ringLen;
    const rowB = (s + 1) * ringLen;
    for (let p = 0; p < ringLen; p++) {
      const pNext = (p + 1) % ringLen;
      const a = rowA + p;
      const b = rowA + pNext;
      const c = rowB + p;
      const d = rowB + pNext;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Watertight rear cap (outward normal -Z)
  const rearSt = stations[0];
  const rearCenterIdx = positions.length / 3;
  positions.push(0, (rearSt.yBot + rearSt.yCenter) * 0.5, rearSt.z);
  uvs.push(0.5, 0);
  for (let p = 0; p < ringLen; p++) {
    const pNext = (p + 1) % ringLen;
    indices.push(rearCenterIdx, pNext, p);
  }

  // Watertight front cap (outward normal +Z)
  const frontSt = stations[numStations - 1];
  const frontRow = (numStations - 1) * ringLen;
  const frontCenterIdx = positions.length / 3;
  positions.push(0, (frontSt.yBot + frontSt.yCenter) * 0.5, frontSt.z);
  uvs.push(0.5, 1);
  for (let p = 0; p < ringLen; p++) {
    const pNext = (p + 1) % ringLen;
    indices.push(frontCenterIdx, frontRow + p, frontRow + pNext);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a smooth lofted glass greenhouse canopy (windshield + side glass + rear glass)
 * from rear-to-front cross-section slices.
 */
export interface CanopyStation {
  z: number;
  yBase: number;
  wBase: number;
  yMid: number;
  wMid: number;
  yTop: number;
  wTop: number;
  yCenter: number;
}

export function buildLoftedCanopy(stations: CanopyStation[]): THREE.BufferGeometry {
  // 8-point loop: bottom-center -> right-base -> right-mid -> right-top -> top-center -> left-top -> left-mid -> left-base
  const ringLen = 8;
  const numStations = stations.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < numStations; s++) {
    const st = stations[s];
    const vCoord = s / Math.max(1, numStations - 1);
    const pts: Array<[number, number]> = [
      [0, st.yBase],
      [st.wBase, st.yBase],
      [st.wMid, st.yMid],
      [st.wTop, st.yTop],
      [0, st.yCenter],
      [-st.wTop, st.yTop],
      [-st.wMid, st.yMid],
      [-st.wBase, st.yBase],
    ];
    for (let p = 0; p < ringLen; p++) {
      positions.push(pts[p][0], pts[p][1], st.z);
      uvs.push(p / ringLen, vCoord);
    }
  }

  for (let s = 0; s < numStations - 1; s++) {
    const rowA = s * ringLen;
    const rowB = (s + 1) * ringLen;
    for (let p = 0; p < ringLen; p++) {
      const pNext = (p + 1) % ringLen;
      indices.push(rowA + p, rowA + pNext, rowB + p);
      indices.push(rowA + pNext, rowB + pNext, rowB + p);
    }
  }

  // Rear cap
  const rSt = stations[0];
  const rIdx = positions.length / 3;
  positions.push(0, (rSt.yBase + rSt.yCenter) * 0.5, rSt.z);
  uvs.push(0.5, 0);
  for (let p = 0; p < ringLen; p++) {
    indices.push(rIdx, (p + 1) % ringLen, p);
  }

  // Front cap
  const fSt = stations[numStations - 1];
  const fRow = (numStations - 1) * ringLen;
  const fIdx = positions.length / 3;
  positions.push(0, (fSt.yBase + fSt.yCenter) * 0.5, fSt.z);
  uvs.push(0.5, 1);
  for (let p = 0; p < ringLen; p++) {
    indices.push(fIdx, fRow + p, fRow + ((p + 1) % ringLen));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds twin sculpted stripes following a sequence of (z, y) centerline points
 * so racing stripes hug domed hoods, windshields/roofs, and rear decks without floating!
 */
export function buildContouredStripe(
  pointsZY: Array<[number, number]>,
  stripeWidth: number,
  xOffset: number,
  thickness = 0.008
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const halfW = stripeWidth * 0.5;
  const n = pointsZY.length;

  for (let i = 0; i < n; i++) {
    const [z, y] = pointsZY[i];
    const v = i / Math.max(1, n - 1);
    positions.push(xOffset - halfW, y + thickness, z);
    uvs.push(0, v);
    positions.push(xOffset + halfW, y + thickness, z);
    uvs.push(1, v);
  }

  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2;
    const d = (i + 1) * 2 + 1;
    // Outward normal +Y: (c - a) is +Z, (b - a) is +X -> (+Z) x (+X) = +Y
    indices.push(a, c, b);
    indices.push(b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Adds a visible luxury/racing cabin interior (twin bucket seats with bolster trim,
 * dashboard cowl, circular steering wheel, and rear-view mirror) behind slightly
 * translucent tinted windshields (exact detail seen in Photo 1 & Photo 5!).
 */
export function buildCabinInterior(
  cabinWidth: number,
  floorY: number,
  cabinZ: number,
  seatColor = 0x16171b,
  stitchColor = 0xd6d9e0
): THREE.Group {
  const g = new THREE.Group();

  const seatMat = new THREE.MeshStandardMaterial({
    color: seatColor,
    roughness: 0.72,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: stitchColor,
    roughness: 0.4,
    metalness: 0.2,
  });

  const seatGeos: THREE.BufferGeometry[] = [];
  const trimGeos: THREE.BufferGeometry[] = [];

  // Twin contoured racing bucket seats + headrests + bolsters
  [-1, 1].forEach((side) => {
    const sx = side * (cabinWidth * 0.25);
    const back = new THREE.BoxGeometry(0.36, 0.44, 0.09);
    back.rotateX(-0.22);
    back.translate(sx, floorY + 0.24, cabinZ - 0.14);
    seatGeos.push(back);

    const headrest = new THREE.BoxGeometry(0.22, 0.16, 0.08);
    headrest.rotateX(-0.18);
    headrest.translate(sx, floorY + 0.48, cabinZ - 0.21);
    seatGeos.push(headrest);

    // Subtle light piping accent on bucket seat shoulders (visible through Huracán windshield!)
    const trim = new THREE.BoxGeometry(0.26, 0.03, 0.095);
    trim.rotateX(-0.22);
    trim.translate(sx, floorY + 0.41, cabinZ - 0.18);
    trimGeos.push(trim);
  });

  // Sculpted dashboard cowl
  const dash = new THREE.BoxGeometry(cabinWidth * 0.86, 0.16, 0.34);
  dash.translate(0, floorY + 0.2, cabinZ + 0.48);
  seatGeos.push(dash);

  // Steering wheel (left-hand drive position)
  const wheelRim = new THREE.TorusGeometry(0.14, 0.02, 8, 18);
  wheelRim.rotateX(0.35);
  wheelRim.translate(-cabinWidth * 0.25, floorY + 0.29, cabinZ + 0.32);
  seatGeos.push(wheelRim);

  // Rear-view mirror hanging at top center of windshield
  const rvm = new THREE.BoxGeometry(0.18, 0.055, 0.04);
  rvm.translate(0, floorY + 0.56, cabinZ + 0.42);
  seatGeos.push(rvm);

  const seatMesh = new THREE.Mesh(mergeParts(seatGeos), seatMat);
  const trimMesh = new THREE.Mesh(mergeParts(trimGeos), trimMat);
  g.add(seatMesh, trimMesh);

  return g;
}

/**
 * Creates a clean tapered pillar/strut cylinder spanning exact 3D points p1 -> p2,
 * ensuring A-pillars, flying buttress ribs, and aero uprights hug glass canopies
 * with millimeter precision and zero protruding corners.
 */
export function createStrutBetween(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  radiusTop: number,
  radiusBottom = radiusTop
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = Math.max(0.01, dir.length());
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, len, 8);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize()
  );
  geo.applyQuaternion(quat);
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  geo.translate(mid.x, mid.y, mid.z);
  return geo;
}

/**
 * Adds dark recessed wheel-arch liners and subtle sculpted fender lips that stay
 * strictly below low supercar fender crowns (never poking through sloped hoods).
 */
export function addWheelArchDetails(
  parent: THREE.Group,
  wheelX: number,
  wheelRadius: number,
  frontZ: number,
  rearZ: number,
  paintMat: THREE.Material,
  darkLinerMat: THREE.Material,
  archWidth = 0.32
): void {
  const linerGeos: THREE.BufferGeometry[] = [];
  const flareGeos: THREE.BufferGeometry[] = [];

  [-1, 1].forEach((side) => {
    [frontZ, rearZ].forEach((wz) => {
      // Compact recessed inner wheel-house backing (stays strictly inside the body shell)
      const well = new THREE.CylinderGeometry(
        wheelRadius * 0.94,
        wheelRadius * 0.94,
        archWidth * 0.72,
        16
      );
      well.rotateZ(Math.PI / 2);
      well.translate(side * (wheelX - 0.16), wheelRadius - 0.03, wz);
      linerGeos.push(well);

      // Sleek low-profile sculpted outer wheel-arch eyebrow lip
      const flare = new THREE.TorusGeometry(wheelRadius * 1.03, 0.026, 8, 18, Math.PI * 0.92);
      flare.rotateY(Math.PI / 2);
      flare.rotateX(0.04 * Math.PI);
      flare.translate(side * (wheelX + 0.055), wheelRadius - 0.015, wz);
      flareGeos.push(flare);
    });
  });

  const linerMesh = new THREE.Mesh(mergeParts(linerGeos), darkLinerMat);
  const flareMesh = new THREE.Mesh(mergeParts(flareGeos), paintMat);
  parent.add(linerMesh, flareMesh);
}

/**
 * Builds an ultra-realistic, properly-oriented deep-dish alloy wheel with:
 * - Rounded LatheGeometry rubber tire sidewall
 * - Deep concave inner rim barrel + gleaming chrome/machined outer rim lip
 * - Style-specific forged multi-spoke / twin-star / turbine / Magnum spokes
 * - Slotted metallic brake disc rotor + prominent colored Brembo brake caliper
 * - Center cap medallion
 *
 * `side`: -1 = left side (-X outer face), +1 = right side (+X outer face).
 * Spins cleanly around local X axis (`wheel.rotation.x += spin`).
 */
export function createBespokeWheel(
  radius: number,
  width: number,
  style: WheelStyle,
  side: -1 | 1,
  rimColor: number,
  caliperColor: number,
  centerCapColor?: number
): THREE.Group {
  const wheelGroup = new THREE.Group();
  const halfW = width * 0.5;
  const rimR = radius * 0.72;
  const innerBarrelR = radius * 0.65;

  // Materials
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x141518,
    roughness: 0.88,
    metalness: 0.04,
  });
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: rimColor,
    metalness: 0.9,
    roughness: 0.18,
    clearcoat: 0.9,
  });
  const chromeLipMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f6fa,
    metalness: 0.98,
    roughness: 0.06,
    clearcoat: 1.0,
  });
  const darkBarrelMat = new THREE.MeshStandardMaterial({
    color: 0x101216,
    roughness: 0.5,
    metalness: 0.45,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x8f96a2,
    metalness: 0.85,
    roughness: 0.32,
  });
  const caliperMat = new THREE.MeshPhysicalMaterial({
    color: caliperColor,
    roughness: 0.24,
    metalness: 0.35,
    clearcoat: 0.9,
  });

  // 1. Profiled rounded rubber tire using LatheGeometry (rotated so axis = X)
  const tireProfile: THREE.Vector2[] = [
    new THREE.Vector2(rimR * 0.96, -halfW * 0.84),
    new THREE.Vector2(radius * 0.92, -halfW),
    new THREE.Vector2(radius, -halfW * 0.82),
    new THREE.Vector2(radius, halfW * 0.82),
    new THREE.Vector2(radius * 0.92, halfW),
    new THREE.Vector2(rimR * 0.96, halfW * 0.84),
    new THREE.Vector2(innerBarrelR, halfW * 0.72),
    new THREE.Vector2(innerBarrelR, -halfW * 0.72),
  ];
  const tireGeo = new THREE.LatheGeometry(tireProfile, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = true;
  wheelGroup.add(tireMesh);

  // 2. Dark recessed inner barrel drum
  const barrelGeo = new THREE.CylinderGeometry(innerBarrelR, innerBarrelR, width * 0.72, 20);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrelMesh = new THREE.Mesh(barrelGeo, darkBarrelMat);
  wheelGroup.add(barrelMesh);

  // Outer face X offset (+halfW for right side, -halfW for left side)
  const faceX = side * (halfW * 0.82);
  const lipX = side * (halfW * 0.88);
  const spokeCenterX = side * (halfW * 0.64);
  const rotorX = side * (halfW * 0.24);

  // 3. Outer rim lip ring (gleaming mirror-chrome on Lambo deep-dish / RR / classic muscle!)
  const hasChromeLip =
    style === 'lambo_deepdish' || style === 'rr_turbine' || style === 'muscle_classic';
  const lipRingGeo = new THREE.TorusGeometry(rimR * 0.98, radius * 0.052, 10, 24);
  lipRingGeo.rotateY(Math.PI / 2);
  lipRingGeo.translate(lipX, 0, 0);
  const lipMesh = new THREE.Mesh(lipRingGeo, hasChromeLip ? chromeLipMat : rimMat);
  wheelGroup.add(lipMesh);

  // Deep dish stepped inner lip ring for Lambo / Muscle
  if (style === 'lambo_deepdish' || style === 'muscle_classic') {
    const dishRingGeo = new THREE.CylinderGeometry(rimR * 0.96, rimR * 0.96, width * 0.24, 22, 1, true);
    dishRingGeo.rotateZ(Math.PI / 2);
    dishRingGeo.translate(side * (halfW * 0.74), 0, 0);
    const dishMat = chromeLipMat.clone();
    dishMat.side = THREE.DoubleSide;
    wheelGroup.add(new THREE.Mesh(dishRingGeo, dishMat));
  }

  // 4. Slotted metallic brake disc rotor + prominent Brembo brake caliper
  const rotorGeo = new THREE.CylinderGeometry(rimR * 0.72, rimR * 0.72, 0.032, 18);
  rotorGeo.rotateZ(Math.PI / 2);
  rotorGeo.translate(rotorX, 0, 0);
  wheelGroup.add(new THREE.Mesh(rotorGeo, rotorMat));

  const caliperGeo = new THREE.BoxGeometry(0.068, rimR * 0.52, rimR * 0.28);
  caliperGeo.translate(rotorX + side * 0.025, 0.02, -rimR * 0.44);
  wheelGroup.add(new THREE.Mesh(caliperGeo, caliperMat));

  // 5. Style-specific forged alloy spokes (merged into 1 draw call!)
  const spokeGeos: THREE.BufferGeometry[] = [];
  const hubGeo = new THREE.CylinderGeometry(rimR * 0.24, rimR * 0.26, 0.06, 14);
  hubGeo.rotateZ(Math.PI / 2);
  hubGeo.translate(spokeCenterX + side * 0.02, 0, 0);
  spokeGeos.push(hubGeo);

  if (style === 'ferrari_star') {
    // 5-twin-spoke V-star Ferrari F8 forged alloy (exact Photo 5!)
    for (let i = 0; i < 5; i++) {
      const baseAngle = (i / 5) * Math.PI * 2;
      [-0.14, 0.14].forEach((offset) => {
        const a = baseAngle + offset;
        const sp = new THREE.BoxGeometry(0.038, rimR * 0.86, radius * 0.075);
        sp.translate(0, rimR * 0.46, 0);
        sp.rotateX(a);
        sp.translate(spokeCenterX + side * 0.04, 0, 0);
        spokeGeos.push(sp);
      });
    }
  } else if (style === 'lambo_deepdish') {
    // 10 sharp deep-dish forged Y-spokes tucked slightly concave behind gleaming chrome lip (exact Photo 2!)
    for (let i = 0; i < 5; i++) {
      const baseAngle = (i / 5) * Math.PI * 2;
      [-0.22, 0.22].forEach((offset) => {
        const a = baseAngle + offset;
        const sp = new THREE.BoxGeometry(0.034, rimR * 0.88, radius * 0.062);
        sp.translate(0, rimR * 0.46, 0);
        sp.rotateZ(side * -0.14); // concave dish angle!
        sp.rotateX(a);
        sp.translate(spokeCenterX - side * 0.02, 0, 0);
        spokeGeos.push(sp);
      });
    }
  } else if (style === 'rr_turbine') {
    // 14 slender Rolls-Royce Ghost multi-spoke turbine vanes (exact Photo 4!)
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const sp = new THREE.BoxGeometry(0.036, rimR * 0.86, radius * 0.048);
      sp.translate(0, rimR * 0.46, 0);
      sp.rotateX(a);
      sp.translate(spokeCenterX + side * 0.04, 0, 0);
      spokeGeos.push(sp);
    }
  } else if (style === 'muscle_classic') {
    // Bold 5-spoke Torq-Thrust / Magnum deep-dish muscle wheel (Photos 3 & 7!)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const sp = new THREE.BoxGeometry(0.046, rimR * 0.84, radius * 0.145);
      sp.translate(0, rimR * 0.45, 0);
      sp.rotateZ(side * -0.1);
      sp.rotateX(a);
      sp.translate(spokeCenterX, 0, 0);
      spokeGeos.push(sp);
    }
  } else {
    // Modern 5-twin-spoke Mustang GT performance alloy (Photo 6!)
    for (let i = 0; i < 5; i++) {
      const baseAngle = (i / 5) * Math.PI * 2;
      [-0.12, 0.12].forEach((offset) => {
        const sp = new THREE.BoxGeometry(0.04, rimR * 0.85, radius * 0.08);
        sp.translate(0, rimR * 0.45, 0);
        sp.rotateX(baseAngle + offset);
        sp.translate(spokeCenterX + side * 0.04, 0, 0);
        spokeGeos.push(sp);
      });
    }
  }

  wheelGroup.add(new THREE.Mesh(mergeParts(spokeGeos), rimMat));

  // 6. Center cap emblem medallion
  const capMat = new THREE.MeshPhysicalMaterial({
    color: centerCapColor ?? (style === 'ferrari_star' ? 0xfacc15 : 0xe5e7eb),
    metalness: style === 'ferrari_star' ? 0.35 : 0.92,
    roughness: 0.18,
    clearcoat: 1.0,
  });
  const capGeo = new THREE.CylinderGeometry(rimR * 0.15, rimR * 0.15, 0.04, 12);
  capGeo.rotateZ(Math.PI / 2);
  capGeo.translate(faceX - side * 0.04, 0, 0);
  wheelGroup.add(new THREE.Mesh(capGeo, capMat));

  return wheelGroup;
}
