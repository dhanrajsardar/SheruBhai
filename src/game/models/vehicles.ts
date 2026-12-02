import * as THREE from 'three';
import { VehicleType } from '../types';
import {
  addWheelArchDetails,
  buildCabinInterior,
  buildContouredStripe,
  buildLoftedCanopy,
  buildLoftedShell,
  CanopyStation,
  CarSectionStation,
  createBespokeWheel,
  createStrutBetween,
  mergeParts,
  WheelStyle,
} from './carGeometry';

export interface VehicleRig {
  type: VehicleType;
  root: THREE.Group;
  bodyTilt: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  nitroFlames: THREE.Mesh[];
  seatOffset: THREE.Vector3;
  strobeBars?: THREE.Mesh[];
}

interface SharedMaterials {
  carbonMat: THREE.MeshStandardMaterial;
  matteBlackMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshPhysicalMaterial;
  goldTrimMat: THREE.MeshPhysicalMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  clearLensMat: THREE.MeshPhysicalMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  amberLightMat: THREE.MeshStandardMaterial;
  flameMat: THREE.MeshBasicMaterial;
}

function attachFourWheels(
  root: THREE.Group,
  wheels: THREE.Object3D[],
  frontWheelPivots: THREE.Object3D[],
  wheelX: number,
  wheelRadius: number,
  wheelWidth: number,
  frontZ: number,
  rearZ: number,
  style: WheelStyle,
  rimColor: number,
  caliperColor: number,
  centerCapColor?: number
): void {
  const coords: Array<{ x: number; z: number; side: -1 | 1; front: boolean }> = [
    { x: -wheelX, z: frontZ, side: -1, front: true },
    { x: wheelX, z: frontZ, side: 1, front: true },
    { x: -wheelX, z: rearZ, side: -1, front: false },
    { x: wheelX, z: rearZ, side: 1, front: false },
  ];
  coords.forEach((wp) => {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, wheelRadius, wp.z);
    const wheelMesh = createBespokeWheel(
      wheelRadius,
      wheelWidth,
      style,
      wp.side,
      rimColor,
      caliperColor,
      centerCapColor
    );
    pivot.add(wheelMesh);
    root.add(pivot);
    wheels.push(wheelMesh);
    if (wp.front) {
      frontWheelPivots.push(pivot);
    }
  });
}

function attachDualExhausts(
  bodyTilt: THREE.Group,
  nitroFlames: THREE.Mesh[],
  xs: number[],
  y: number,
  z: number,
  pipeRadius: number,
  chromeMat: THREE.Material,
  flameMat: THREE.Material
): void {
  const pipeGeos: THREE.BufferGeometry[] = [];
  xs.forEach((ex) => {
    const pipe = new THREE.CylinderGeometry(pipeRadius, pipeRadius * 1.05, 0.24, 12);
    pipe.rotateX(Math.PI / 2);
    pipe.translate(ex, y, z);
    pipeGeos.push(pipe);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(pipeRadius * 1.5, 1.3, 10), flameMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(ex, y, z - 0.72);
    flame.visible = false;
    bodyTilt.add(flame);
    nitroFlames.push(flame);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(pipeGeos), chromeMat));
}

function addTeardropMirrors(
  bodyTilt: THREE.Group,
  x: number,
  y: number,
  z: number,
  capMat: THREE.Material,
  stalkMat: THREE.Material
): void {
  const capGeos: THREE.BufferGeometry[] = [];
  const stalkGeos: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    const stalk = new THREE.BoxGeometry(0.14, 0.036, 0.06);
    stalk.rotateZ(side * 0.32);
    stalk.translate(side * (x - 0.07), y - 0.02, z);
    stalkGeos.push(stalk);

    const cap = new THREE.SphereGeometry(0.085, 12, 10);
    cap.scale(1.45, 0.62, 1.0);
    cap.translate(side * (x + 0.04), y + 0.015, z - 0.02);
    capGeos.push(cap);
  });
  bodyTilt.add(
    new THREE.Mesh(mergeParts(stalkGeos), stalkMat),
    new THREE.Mesh(mergeParts(capGeos), capMat)
  );
}

// ============================================================================
// 1. PEARL-WHITE LAMBORGHINI HURACÁN EVO / AVENTADOR SV (Photos 1 & 2!)
// ============================================================================
function buildLamborghiniWhite(
  root: THREE.Group,
  bodyTilt: THREE.Group,
  wheels: THREE.Object3D[],
  frontWheelPivots: THREE.Object3D[],
  nitroFlames: THREE.Mesh[],
  mats: SharedMaterials
): THREE.Vector3 {
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f5f7, // Crisp Pearl White (Photos 1 & 2!)
    metalness: 0.24,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  // 14-station ultra-low fighter-jet wedge loft (-2.34 rear -> +2.34 razor nose)
  const stations: CarSectionStation[] = [
    { z: -2.34, yBot: 0.34, wBot: 0.78, yRocker: 0.38, wMid: 0.96, yMid: 0.66, wBelt: 0.92, yBelt: 0.86, wCrown: 0.68, yCrown: 0.90, yCenter: 0.88 },
    { z: -2.02, yBot: 0.20, wBot: 0.92, yRocker: 0.24, wMid: 1.06, yMid: 0.64, wBelt: 1.00, yBelt: 0.92, wCrown: 0.72, yCrown: 0.96, yCenter: 0.92 },
    { z: -1.42, yBot: 0.16, wBot: 0.96, yRocker: 0.20, wMid: 1.09, yMid: 0.62, wBelt: 1.02, yBelt: 0.95, wCrown: 0.74, yCrown: 0.98, yCenter: 0.95 },
    { z: -0.78, yBot: 0.16, wBot: 0.95, yRocker: 0.19, wMid: 1.05, yMid: 0.56, wBelt: 0.99, yBelt: 0.89, wCrown: 0.76, yCrown: 0.92, yCenter: 0.90 },
    { z: -0.05, yBot: 0.16, wBot: 0.94, yRocker: 0.19, wMid: 1.00, yMid: 0.52, wBelt: 0.95, yBelt: 0.84, wCrown: 0.75, yCrown: 0.86, yCenter: 0.84 },
    { z: 0.75, yBot: 0.16, wBot: 0.94, yRocker: 0.19, wMid: 1.01, yMid: 0.50, wBelt: 0.96, yBelt: 0.81, wCrown: 0.74, yCrown: 0.83, yCenter: 0.80 },
    { z: 1.38, yBot: 0.16, wBot: 0.94, yRocker: 0.20, wMid: 1.04, yMid: 0.50, wBelt: 0.96, yBelt: 0.77, wCrown: 0.70, yCrown: 0.75, yCenter: 0.73 },
    { z: 1.85, yBot: 0.15, wBot: 0.90, yRocker: 0.19, wMid: 0.98, yMid: 0.44, wBelt: 0.90, yBelt: 0.64, wCrown: 0.62, yCrown: 0.64, yCenter: 0.62 },
    { z: 2.18, yBot: 0.14, wBot: 0.80, yRocker: 0.17, wMid: 0.88, yMid: 0.36, wBelt: 0.78, yBelt: 0.52, wCrown: 0.46, yCrown: 0.53, yCenter: 0.51 },
    { z: 2.34, yBot: 0.14, wBot: 0.58, yRocker: 0.17, wMid: 0.66, yMid: 0.29, wBelt: 0.58, yBelt: 0.42, wCrown: 0.32, yCrown: 0.43, yCenter: 0.43 },
  ];

  const shellMesh = new THREE.Mesh(buildLoftedShell(stations), paintMat);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  bodyTilt.add(shellMesh);

  // Continuous low-slung wedge greenhouse canopy (exact Photo 2 side profile!)
  const canopyStations: CanopyStation[] = [
    { z: -1.78, yBase: 0.92, wBase: 0.62, yMid: 0.96, wMid: 0.52, yTop: 0.98, wTop: 0.36, yCenter: 0.99 },
    { z: -0.95, yBase: 0.89, wBase: 0.76, yMid: 1.04, wMid: 0.64, yTop: 1.11, wTop: 0.48, yCenter: 1.13 },
    { z: -0.18, yBase: 0.83, wBase: 0.82, yMid: 1.03, wMid: 0.70, yTop: 1.15, wTop: 0.55, yCenter: 1.18 },
    { z: 0.48, yBase: 0.81, wBase: 0.81, yMid: 0.98, wMid: 0.70, yTop: 1.09, wTop: 0.54, yCenter: 1.12 },
    { z: 1.18, yBase: 0.76, wBase: 0.72, yMid: 0.80, wMid: 0.64, yTop: 0.82, wTop: 0.46, yCenter: 0.82 },
  ];
  const canopyMesh = new THREE.Mesh(buildLoftedCanopy(canopyStations), mats.glassMat);
  canopyMesh.renderOrder = 2;
  bodyTilt.add(canopyMesh);

  // Visible interior with twin bucket seats & light bolster piping (Photo 1!)
  bodyTilt.add(buildCabinInterior(1.36, 0.52, 0.1, 0x17181d, 0xdbe0e8));

  // Painted roof spine cap & flush point-to-point A-pillar frames
  const roofGeos: THREE.BufferGeometry[] = [];
  const roofCap = new THREE.BoxGeometry(0.96, 0.04, 0.88);
  roofCap.translate(0, 1.16, -0.18);
  roofGeos.push(roofCap);
  [-1, 1].forEach((side) => {
    // Exact flush A-pillar hugging the windshield corner (zero protruding tips!)
    roofGeos.push(
      createStrutBetween(
        new THREE.Vector3(side * 0.70, 0.79, 1.14),
        new THREE.Vector3(side * 0.54, 1.11, 0.46),
        0.026,
        0.032
      )
    );

    // Sculpted subtle V-crease hood lines (exact Photo 1!)
    roofGeos.push(
      createStrutBetween(
        new THREE.Vector3(side * 0.56, 0.75, 1.32),
        new THREE.Vector3(side * 0.34, 0.535, 2.14),
        0.014,
        0.018
      )
    );

    // Y-shaped angled white front intake splitter fangs (exact Photo 1!)
    const fang = new THREE.BoxGeometry(0.055, 0.22, 0.12);
    fang.rotateZ(side * 0.40);
    fang.rotateY(side * -0.22);
    fang.translate(side * 0.58, 0.27, 2.27);
    roofGeos.push(fang);

    // Side scoop outer body-color sharp lip
    const scoopLip = new THREE.BoxGeometry(0.075, 0.44, 0.22);
    scoopLip.rotateX(-0.38);
    scoopLip.translate(side * 1.03, 0.55, -0.68);
    roofGeos.push(scoopLip);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(roofGeos), paintMat));

  // Gloss-black carbon aero: front triple intake bumper, side scoops, skirts, louvers, swan-neck GT wing, diffuser
  const blackGeos: THREE.BufferGeometry[] = [];
  // Front triple intake mouth & lower splitter (Photo 1!)
  const frontIntake = new THREE.BoxGeometry(1.48, 0.24, 0.18);
  frontIntake.translate(0, 0.25, 2.26);
  blackGeos.push(frontIntake);
  const frontSplitter = new THREE.BoxGeometry(1.76, 0.045, 0.32);
  frontSplitter.translate(0, 0.145, 2.24);
  blackGeos.push(frontSplitter);
  // Horizontal center radiator slats
  for (let i = 0; i < 3; i++) {
    const slat = new THREE.BoxGeometry(0.68, 0.018, 0.06);
    slat.translate(0, 0.20 + i * 0.055, 2.35);
    blackGeos.push(slat);
  }

  // Massive gloss-black trapezoidal mid-engine side intakes & rocker skirts (Photo 2!)
  [-1, 1].forEach((side) => {
    const sideIntake = new THREE.BoxGeometry(0.12, 0.42, 0.62);
    sideIntake.rotateX(-0.36);
    sideIntake.translate(side * 0.99, 0.53, -0.58);
    blackGeos.push(sideIntake);

    const skirt = new THREE.BoxGeometry(0.15, 0.075, 2.18);
    skirt.translate(side * 0.98, 0.17, 0.02);
    blackGeos.push(skirt);

    // Razor-sleek flush dark angular Huracán headlight housings (exact Photo 1!)
    const hlHousing = new THREE.BoxGeometry(0.38, 0.036, 0.26);
    hlHousing.rotateX(0.36);
    hlHousing.rotateY(side * -0.26);
    hlHousing.translate(side * 0.66, 0.555, 2.02);
    blackGeos.push(hlHousing);
  });

  // Stepped rear engine bay slats (Photo 2!)
  for (let i = 0; i < 5; i++) {
    const louver = new THREE.BoxGeometry(0.96 - i * 0.06, 0.032, 0.16);
    louver.rotateX(-0.18);
    louver.translate(0, 1.03 - i * 0.03, -0.82 - i * 0.22);
    blackGeos.push(louver);
  }

  // High-mounted carbon swan-neck GT rear wing (Photo 2!)
  const wingBlade = new THREE.BoxGeometry(1.94, 0.055, 0.34);
  wingBlade.rotateX(0.08);
  wingBlade.translate(0, 1.18, -2.14);
  blackGeos.push(wingBlade);
  [-1, 1].forEach((side) => {
    const endplate = new THREE.BoxGeometry(0.04, 0.22, 0.44);
    endplate.translate(side * 0.97, 1.15, -2.14);
    blackGeos.push(endplate);
    const strut = new THREE.BoxGeometry(0.045, 0.34, 0.18);
    strut.rotateX(-0.22);
    strut.translate(side * 0.42, 1.02, -2.06);
    blackGeos.push(strut);
  });

  // Aggressive 4-fin rear diffuser + rear grille mesh panel
  const rearPanel = new THREE.BoxGeometry(1.82, 0.42, 0.12);
  rearPanel.translate(0, 0.58, -2.31);
  blackGeos.push(rearPanel);
  [-0.58, -0.24, 0.24, 0.58].forEach((fx) => {
    const fin = new THREE.BoxGeometry(0.04, 0.20, 0.26);
    fin.translate(fx, 0.29, -2.28);
    blackGeos.push(fin);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(blackGeos), mats.carbonMat));

  // Signature Double-Y glowing white LED DRL headlights flush on the wedge nose (exact Photo 1!)
  const hlGeos: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    [0, 0.12].forEach((dx) => {
      const upperBlade = new THREE.BoxGeometry(0.11, 0.018, 0.036);
      upperBlade.rotateZ(side * -0.36);
      upperBlade.rotateX(0.32);
      upperBlade.translate(side * (0.58 + dx), 0.582 - dx * 0.04, 2.08 - dx * 0.32);
      hlGeos.push(upperBlade);

      const lowerBlade = new THREE.BoxGeometry(0.11, 0.018, 0.036);
      lowerBlade.rotateZ(side * 0.36);
      lowerBlade.rotateX(0.32);
      lowerBlade.translate(side * (0.58 + dx), 0.548 - dx * 0.04, 2.11 - dx * 0.32);
      hlGeos.push(lowerBlade);
    });
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(hlGeos), mats.headlightMat));

  // Rear Y-shaped crimson LED taillights
  const tailGeos: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    const bar = new THREE.BoxGeometry(0.56, 0.055, 0.05);
    bar.translate(side * 0.58, 0.76, -2.36);
    tailGeos.push(bar);
    const tick = new THREE.BoxGeometry(0.14, 0.04, 0.05);
    tick.rotateZ(side * 0.6);
    tick.translate(side * 0.84, 0.79, -2.36);
    tailGeos.push(tick);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(tailGeos), mats.taillightMat));

  // Nose Lamborghini shield crest (black shield + gold bull badge) & amber side markers
  const crestBase = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, 0.025), mats.matteBlackMat);
  crestBase.position.set(0, 0.50, 2.25);
  crestBase.rotation.x = -0.45;
  const crestGold = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.03), mats.goldTrimMat);
  crestGold.position.set(0, 0.505, 2.255);
  crestGold.rotation.x = -0.45;
  bodyTilt.add(crestBase, crestGold);

  // Subtle orange side marker strips (Photo 2!)
  const markerGeos: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    const m = new THREE.BoxGeometry(0.025, 0.028, 0.14);
    m.translate(side * 0.99, 0.42, 1.88);
    markerGeos.push(m);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(markerGeos), mats.amberLightMat));

  addTeardropMirrors(bodyTilt, 1.03, 0.82, 0.62, paintMat, mats.carbonMat);
  addWheelArchDetails(bodyTilt, 0.94, 0.39, 1.42, -1.38, paintMat, mats.matteBlackMat, 0.38);
  attachDualExhausts(bodyTilt, nitroFlames, [-0.36, 0.36], 0.46, -2.35, 0.075, mats.chromeMat, mats.flameMat);
  attachFourWheels(
    root,
    wheels,
    frontWheelPivots,
    0.94,
    0.39,
    0.34,
    1.42,
    -1.38,
    'lambo_deepdish',
    0x181a1f, // Gloss-black forged spokes + mirror chrome outer lip!
    0xdc2626, // Crimson-red Brembo calipers (Photo 2!)
    0x181a1f
  );

  return new THREE.Vector3(0, 0.72, 0.05);
}

// ============================================================================
// 2. ROSSO CORSA FERRARI F8 TRIBUTO / 488 SPIDER (Exact Photo 5!)
// ============================================================================
function buildFerrariRed(
  root: THREE.Group,
  bodyTilt: THREE.Group,
  wheels: THREE.Object3D[],
  frontWheelPivots: THREE.Object3D[],
  nitroFlames: THREE.Mesh[],
  mats: SharedMaterials
): THREE.Vector3 {
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xdc1418, // Vibrant Rosso Corsa Clearcoat Red (Photo 5!)
    metalness: 0.34,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  // Voluptuous curved Ferrari body loft with prominent undulating wheel-arch haunches!
  const stations: CarSectionStation[] = [
    { z: -2.32, yBot: 0.32, wBot: 0.78, yRocker: 0.38, wMid: 0.96, yMid: 0.68, wBelt: 0.92, yBelt: 0.90, wCrown: 0.72, yCrown: 0.93, yCenter: 0.90 },
    { z: -1.96, yBot: 0.20, wBot: 0.90, yRocker: 0.24, wMid: 1.05, yMid: 0.65, wBelt: 0.99, yBelt: 0.96, wCrown: 0.76, yCrown: 0.98, yCenter: 0.92 },
    { z: -1.36, yBot: 0.17, wBot: 0.95, yRocker: 0.21, wMid: 1.08, yMid: 0.63, wBelt: 1.02, yBelt: 0.98, wCrown: 0.78, yCrown: 0.99, yCenter: 0.93 },
    { z: -0.68, yBot: 0.17, wBot: 0.94, yRocker: 0.20, wMid: 1.02, yMid: 0.56, wBelt: 0.96, yBelt: 0.87, wCrown: 0.74, yCrown: 0.89, yCenter: 0.86 },
    { z: 0.05, yBot: 0.17, wBot: 0.92, yRocker: 0.20, wMid: 0.96, yMid: 0.50, wBelt: 0.91, yBelt: 0.79, wCrown: 0.72, yCrown: 0.81, yCenter: 0.79 },
    { z: 0.78, yBot: 0.17, wBot: 0.93, yRocker: 0.20, wMid: 1.00, yMid: 0.52, wBelt: 0.95, yBelt: 0.81, wCrown: 0.72, yCrown: 0.82, yCenter: 0.77 },
    { z: 1.38, yBot: 0.17, wBot: 0.94, yRocker: 0.21, wMid: 1.04, yMid: 0.54, wBelt: 0.96, yBelt: 0.83, wCrown: 0.68, yCrown: 0.80, yCenter: 0.72 },
    { z: 1.88, yBot: 0.16, wBot: 0.88, yRocker: 0.20, wMid: 0.96, yMid: 0.46, wBelt: 0.88, yBelt: 0.66, wCrown: 0.58, yCrown: 0.63, yCenter: 0.59 },
    { z: 2.20, yBot: 0.15, wBot: 0.74, yRocker: 0.18, wMid: 0.82, yMid: 0.36, wBelt: 0.72, yBelt: 0.50, wCrown: 0.44, yCrown: 0.49, yCenter: 0.48 },
    { z: 2.32, yBot: 0.16, wBot: 0.52, yRocker: 0.19, wMid: 0.60, yMid: 0.30, wBelt: 0.52, yBelt: 0.41, wCrown: 0.30, yCrown: 0.42, yCenter: 0.42 },
  ];

  const shellMesh = new THREE.Mesh(buildLoftedShell(stations), paintMat);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  bodyTilt.add(shellMesh);

  // Curved teardrop Ferrari glass cabin canopy
  const canopyStations: CanopyStation[] = [
    { z: -0.78, yBase: 0.86, wBase: 0.72, yMid: 1.04, wMid: 0.62, yTop: 1.15, wTop: 0.48, yCenter: 1.17 },
    { z: -0.15, yBase: 0.80, wBase: 0.80, yMid: 1.03, wMid: 0.69, yTop: 1.16, wTop: 0.54, yCenter: 1.19 },
    { z: 0.45, yBase: 0.79, wBase: 0.79, yMid: 0.98, wMid: 0.68, yTop: 1.10, wTop: 0.52, yCenter: 1.13 },
    { z: 1.10, yBase: 0.76, wBase: 0.70, yMid: 0.80, wMid: 0.60, yTop: 0.82, wTop: 0.44, yCenter: 0.82 },
  ];
  const canopyMesh = new THREE.Mesh(buildLoftedCanopy(canopyStations), mats.glassMat);
  canopyMesh.renderOrder = 2;
  bodyTilt.add(canopyMesh);

  // Visible Ferrari interior with racing bucket seats & steering wheel (Photo 5!)
  bodyTilt.add(buildCabinInterior(1.32, 0.50, 0.06, 0x1a191c, 0xdc2626));

  // Painted Rosso Corsa roof panel + flush A-pillars + sculpted twin flying buttresses (exact Photo 5!)
  const redDetailGeos: THREE.BufferGeometry[] = [];
  const roofCap = new THREE.BoxGeometry(0.98, 0.048, 0.84);
  roofCap.translate(0, 1.175, -0.16);
  redDetailGeos.push(roofCap);

  [-1, 1].forEach((side) => {
    // Sculpted tapered flying buttresses flowing cleanly from roof into rear haunches (Photo 5!)
    redDetailGeos.push(
      createStrutBetween(
        new THREE.Vector3(side * 0.52, 1.13, -0.58),
        new THREE.Vector3(side * 0.62, 0.96, -1.36),
        0.10,
        0.13
      )
    );

    // Exact flush A-pillar hugging the curved Ferrari windshield corner (zero protruding tips!)
    redDetailGeos.push(
      createStrutBetween(
        new THREE.Vector3(side * 0.68, 0.78, 1.07),
        new THREE.Vector3(side * 0.52, 1.12, 0.44),
        0.024,
        0.030
      )
    );
  });

  // Sculpted integrated rear Ferrari ducktail lip
  const rearLip = new THREE.BoxGeometry(1.74, 0.055, 0.20);
  rearLip.rotateX(-0.18);
  rearLip.translate(0, 0.95, -2.22);
  redDetailGeos.push(rearLip);
  bodyTilt.add(new THREE.Mesh(mergeParts(redDetailGeos), paintMat));

  // Gloss-black carbon vents: flush S-duct hood vent, side triangular scoops, rear deck louvers, diffuser (exact Photo 5!)
  const blackGeos: THREE.BufferGeometry[] = [];
  // Central hood S-duct vent lying cleanly flush with curved nose (Photo 5!)
  const sDuct = new THREE.BoxGeometry(0.38, 0.018, 0.28);
  sDuct.rotateX(0.32);
  sDuct.translate(0, 0.655, 1.72);
  blackGeos.push(sDuct);

  // Recessed black rear window between flying buttresses
  const rearWindow = new THREE.BoxGeometry(0.80, 0.14, 0.48);
  rearWindow.rotateX(-0.30);
  rearWindow.translate(0, 1.01, -0.88);
  blackGeos.push(rearWindow);

  // Front radiator mouth & carbon splitter
  const frontMouth = new THREE.BoxGeometry(1.38, 0.20, 0.18);
  frontMouth.translate(0, 0.25, 2.24);
  blackGeos.push(frontMouth);
  const splitter = new THREE.BoxGeometry(1.72, 0.04, 0.28);
  splitter.translate(0, 0.15, 2.22);
  blackGeos.push(splitter);

  [-1, 1].forEach((side) => {
    // Dramatic black triangular mid-engine side intake scoop (exact Photo 5!)
    const scoop = new THREE.BoxGeometry(0.12, 0.19, 0.56);
    scoop.rotateZ(side * 0.18);
    scoop.rotateY(side * 0.16);
    scoop.translate(side * 0.99, 0.68, -0.58);
    blackGeos.push(scoop);

    // Side carbon lower rocker sill
    const sill = new THREE.BoxGeometry(0.14, 0.075, 2.04);
    sill.translate(side * 0.96, 0.18, 0.02);
    blackGeos.push(sill);

    // Slatted black rear deck engine louvers on both haunches (exact Photo 5!)
    for (let i = 0; i < 4; i++) {
      const vent = new THREE.BoxGeometry(0.28, 0.022, 0.075);
      vent.translate(side * 0.62, 0.985, -1.42 - i * 0.13);
      blackGeos.push(vent);
    }

    // Razor-sleek flush dark teardrop headlight housings hugging front fender slope!
    const hlRecess = new THREE.BoxGeometry(0.17, 0.026, 0.46);
    hlRecess.rotateX(0.36);
    hlRecess.rotateY(side * -0.15);
    hlRecess.translate(side * 0.72, 0.665, 1.84);
    blackGeos.push(hlRecess);
  });

  // Rear grille fascia + 4-fin carbon diffuser
  const rearFascia = new THREE.BoxGeometry(1.76, 0.34, 0.12);
  rearFascia.translate(0, 0.64, -2.29);
  blackGeos.push(rearFascia);
  [-0.56, -0.22, 0.22, 0.56].forEach((fx) => {
    const fin = new THREE.BoxGeometry(0.04, 0.20, 0.26);
    fin.translate(fx, 0.28, -2.26);
    blackGeos.push(fin);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(blackGeos), mats.carbonMat));

  // Swept razor-thin teardrop LED headlight blades flush on front fenders (exact Photo 5!)
  const hlGeos: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    const led = new THREE.BoxGeometry(0.085, 0.022, 0.40);
    led.rotateX(0.36);
    led.rotateY(side * -0.15);
    led.translate(side * 0.72, 0.678, 1.86);
    hlGeos.push(led);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(hlGeos), mats.headlightMat));

  // Iconic QUAD ROUND Ferrari crimson LED taillights!
  const tailGeos: THREE.BufferGeometry[] = [];
  [-0.70, -0.44, 0.44, 0.70].forEach((tx) => {
    const ring = new THREE.TorusGeometry(0.082, 0.024, 8, 16);
    ring.translate(tx, 0.76, -2.35);
    tailGeos.push(ring);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(tailGeos), mats.taillightMat));

  // Iconic YELLOW Ferrari fender shields behind front wheel arches (exact Photo 5!)
  const shieldMat = new THREE.MeshPhysicalMaterial({
    color: 0xfacc15,
    metalness: 0.25,
    roughness: 0.2,
    clearcoat: 1.0,
  });
  const shieldGeos: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    const sh = new THREE.BoxGeometry(0.024, 0.11, 0.09);
    sh.translate(side * 1.01, 0.66, 0.86);
    shieldGeos.push(sh);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(shieldGeos), shieldMat));

  addTeardropMirrors(bodyTilt, 1.00, 0.82, 0.56, paintMat, paintMat);
  addWheelArchDetails(bodyTilt, 0.93, 0.39, 1.38, -1.36, paintMat, mats.matteBlackMat, 0.38);
  attachDualExhausts(bodyTilt, nitroFlames, [-0.38, 0.38], 0.42, -2.34, 0.072, mats.chromeMat, mats.flameMat);
  attachFourWheels(
    root,
    wheels,
    frontWheelPivots,
    0.93,
    0.39,
    0.34,
    1.38,
    -1.36,
    'ferrari_star',
    0x7c828d, // Gunmetal-silver 5-twin-spoke star alloy (Photo 5!)
    0xeab308, // Bright gold/yellow Brembo calipers (Photo 5!)
    0xfacc15  // Yellow Ferrari center caps!
  );

  return new THREE.Vector3(0, 0.74, 0.04);
}

// ============================================================================
// 3. GUNMETAL ELEANOR SHELBY GT500 FASTBACK (Exact Photo 3!)
// ============================================================================
function buildEleanorGT500(
  root: THREE.Group,
  bodyTilt: THREE.Group,
  wheels: THREE.Object3D[],
  frontWheelPivots: THREE.Object3D[],
  nitroFlames: THREE.Mesh[],
  mats: SharedMaterials
): THREE.Vector3 {
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0x525861, // Metallic Pepper-Grey Gunmetal (Photo 3!)
    metalness: 0.78,
    roughness: 0.19,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  });
  const stripeBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0c0f, // Gloss Jet-Black Le Mans racing stripes (Photo 3!)
    metalness: 0.35,
    roughness: 0.14,
    clearcoat: 1.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Muscular 1967 fastback body shell with domed power-bulge hood
  const stations: CarSectionStation[] = [
    { z: -2.37, yBot: 0.28, wBot: 0.84, yRocker: 0.32, wMid: 0.94, yMid: 0.62, wBelt: 0.90, yBelt: 0.90, wCrown: 0.72, yCrown: 0.94, yCenter: 0.95 },
    { z: -1.96, yBot: 0.22, wBot: 0.91, yRocker: 0.25, wMid: 0.99, yMid: 0.62, wBelt: 0.94, yBelt: 0.92, wCrown: 0.76, yCrown: 0.95, yCenter: 0.96 },
    { z: -1.36, yBot: 0.21, wBot: 0.93, yRocker: 0.24, wMid: 1.00, yMid: 0.62, wBelt: 0.95, yBelt: 0.93, wCrown: 0.77, yCrown: 0.96, yCenter: 0.97 },
    { z: -0.52, yBot: 0.21, wBot: 0.92, yRocker: 0.24, wMid: 0.97, yMid: 0.58, wBelt: 0.93, yBelt: 0.91, wCrown: 0.78, yCrown: 0.92, yCenter: 0.93 },
    { z: 0.56, yBot: 0.21, wBot: 0.92, yRocker: 0.24, wMid: 0.98, yMid: 0.58, wBelt: 0.94, yBelt: 0.91, wCrown: 0.76, yCrown: 0.93, yCenter: 0.97 },
    { z: 1.42, yBot: 0.21, wBot: 0.93, yRocker: 0.24, wMid: 1.00, yMid: 0.58, wBelt: 0.95, yBelt: 0.90, wCrown: 0.72, yCrown: 0.91, yCenter: 0.97 },
    { z: 2.08, yBot: 0.19, wBot: 0.90, yRocker: 0.22, wMid: 0.97, yMid: 0.54, wBelt: 0.92, yBelt: 0.84, wCrown: 0.68, yCrown: 0.85, yCenter: 0.88 },
    { z: 2.37, yBot: 0.18, wBot: 0.84, yRocker: 0.21, wMid: 0.91, yMid: 0.50, wBelt: 0.86, yBelt: 0.77, wCrown: 0.62, yCrown: 0.78, yCenter: 0.79 },
  ];

  const shellMesh = new THREE.Mesh(buildLoftedShell(stations), paintMat);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  bodyTilt.add(shellMesh);

  // Iconic sweeping 1967 fastback roofline greenhouse
  const canopyStations: CanopyStation[] = [
    { z: -2.06, yBase: 0.93, wBase: 0.74, yMid: 0.96, wMid: 0.68, yTop: 0.98, wTop: 0.54, yCenter: 0.99 },
    { z: -1.10, yBase: 0.92, wBase: 0.78, yMid: 1.12, wMid: 0.68, yTop: 1.24, wTop: 0.56, yCenter: 1.26 },
    { z: -0.35, yBase: 0.90, wBase: 0.80, yMid: 1.12, wMid: 0.70, yTop: 1.31, wTop: 0.60, yCenter: 1.34 },
    { z: 0.22, yBase: 0.90, wBase: 0.80, yMid: 1.11, wMid: 0.70, yTop: 1.29, wTop: 0.59, yCenter: 1.32 },
    { z: 0.76, yBase: 0.90, wBase: 0.78, yMid: 0.96, wMid: 0.70, yTop: 0.98, wTop: 0.56, yCenter: 0.99 },
  ];
  const canopyMesh = new THREE.Mesh(buildLoftedCanopy(canopyStations), mats.glassMat);
  canopyMesh.renderOrder = 2;
  bodyTilt.add(canopyMesh);

  bodyTilt.add(buildCabinInterior(1.36, 0.58, -0.14, 0x16171a, 0x717680));

  // Painted roof + sculpted fastback C-pillars + Eleanor chin spoiler + power-bulge hood scoop
  const bodyAccGeos: THREE.BufferGeometry[] = [];
  const roofCap = new THREE.BoxGeometry(1.16, 0.055, 0.76);
  roofCap.translate(0, 1.32, -0.12);
  bodyAccGeos.push(roofCap);

  // Eleanor extended sculpted lower front chin valance (Photo 3!)
  const chinValance = new THREE.BoxGeometry(1.78, 0.16, 0.22);
  chinValance.translate(0, 0.25, 2.34);
  bodyAccGeos.push(chinValance);

  // Raised central Eleanor power-bulge hood dome (Photo 3!)
  const hoodDome = new THREE.BoxGeometry(0.68, 0.065, 1.18);
  hoodDome.rotateX(0.06);
  hoodDome.translate(0, 0.96, 1.46);
  bodyAccGeos.push(hoodDome);

  // Fastback sloping C-pillar sails + integrated ducktail rear lip
  [-1, 1].forEach((side) => {
    const sail = new THREE.BoxGeometry(0.14, 0.24, 1.18);
    sail.rotateX(-0.28);
    sail.translate(side * 0.64, 1.14, -1.16);
    bodyAccGeos.push(sail);
  });
  const ducktail = new THREE.BoxGeometry(1.74, 0.12, 0.18);
  ducktail.rotateX(-0.35);
  ducktail.translate(0, 0.98, -2.30);
  bodyAccGeos.push(ducktail);
  bodyTilt.add(new THREE.Mesh(mergeParts(bodyAccGeos), paintMat));

  // Twin Gloss-Black Le Mans Racing Stripes across hood, roof & rear fastback (exact Photo 3!)
  const hoodStripePts: Array<[number, number]> = [
    [0.78, 0.96],
    [1.46, 0.99],
    [2.05, 0.90],
    [2.34, 0.80],
  ];
  const roofStripePts: Array<[number, number]> = [
    [-2.28, 0.98],
    [-1.60, 1.07],
    [-0.78, 1.28],
    [-0.30, 1.35],
    [0.24, 1.33],
  ];
  const stripeGeos: THREE.BufferGeometry[] = [];
  [-0.18, 0.18].forEach((sx) => {
    stripeGeos.push(buildContouredStripe(hoodStripePts, 0.25, sx, 0.01));
    stripeGeos.push(buildContouredStripe(roofStripePts, 0.25, sx, 0.01));
    // Lower chin stripe continuation
    const chinStripe = new THREE.BoxGeometry(0.25, 0.16, 0.03);
    chinStripe.translate(sx, 0.26, 2.455);
    stripeGeos.push(chinStripe);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(stripeGeos), stripeBlackMat));

  // Recessed black upper & lower grille housings + headlight pods
  const blackGeos: THREE.BufferGeometry[] = [];
  const upperGrilleBack = new THREE.BoxGeometry(1.12, 0.20, 0.10);
  upperGrilleBack.translate(0, 0.65, 2.34);
  blackGeos.push(upperGrilleBack);
  const lowerGrilleBack = new THREE.BoxGeometry(0.92, 0.17, 0.10);
  lowerGrilleBack.translate(0, 0.39, 2.35);
  blackGeos.push(lowerGrilleBack);
  [-1, 1].forEach((side) => {
    const pod = new THREE.BoxGeometry(0.36, 0.22, 0.12);
    pod.translate(side * 0.72, 0.65, 2.33);
    blackGeos.push(pod);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(blackGeos), mats.matteBlackMat));

  // Horizontal chrome billet grille slats + chrome bezels + hood pins + chrome rally fog rings (exact Photo 3!)
  const chromeGeos: THREE.BufferGeometry[] = [];
  // 7 crisp horizontal billet slats across upper grille (Photo 3!)
  for (let i = 0; i < 7; i++) {
    const slat = new THREE.BoxGeometry(1.08, 0.014, 0.045);
    slat.translate(0, 0.57 + i * 0.026, 2.385);
    chromeGeos.push(slat);
  }
  // 4 horizontal slats in lower grille
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.BoxGeometry(0.86, 0.014, 0.04);
    slat.translate(0, 0.33 + i * 0.032, 2.39);
    chromeGeos.push(slat);
  }
  // Chrome rings for outer headlights, inner park lamps, center rally fogs, outer valance fogs, hood pins!
  [-1, 1].forEach((side) => {
    // Large outer round headlight chrome bezel
    const outerRing = new THREE.TorusGeometry(0.095, 0.018, 8, 18);
    outerRing.translate(side * 0.78, 0.65, 2.385);
    chromeGeos.push(outerRing);
    // Inner smaller round lamp chrome bezel
    const innerRing = new THREE.TorusGeometry(0.048, 0.012, 8, 14);
    innerRing.translate(side * 0.61, 0.65, 2.385);
    chromeGeos.push(innerRing);
    // Prominent center lower rally fog lamp chrome bezel (iconic Eleanor signature in Photo 3!)
    const rallyRing = new THREE.TorusGeometry(0.082, 0.018, 8, 18);
    rallyRing.translate(side * 0.14, 0.40, 2.42);
    chromeGeos.push(rallyRing);
    // Small outer lower bumper fog bezel
    const outerFog = new THREE.TorusGeometry(0.038, 0.01, 8, 12);
    outerFog.translate(side * 0.64, 0.39, 2.42);
    chromeGeos.push(outerFog);
    // Brushed chrome hood lock pins on front hood corners (Photo 3!)
    const pinDisc = new THREE.CylinderGeometry(0.036, 0.036, 0.014, 12);
    pinDisc.translate(side * 0.56, 0.87, 2.02);
    chromeGeos.push(pinDisc);
    // Round classic chrome side mirrors
    const mStalk = new THREE.CylinderGeometry(0.014, 0.018, 0.10, 8);
    mStalk.translate(side * 0.93, 0.94, 0.52);
    chromeGeos.push(mStalk);
    const mHead = new THREE.SphereGeometry(0.06, 10, 10);
    mHead.translate(side * 0.98, 0.99, 0.52);
    chromeGeos.push(mHead);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(chromeGeos), mats.chromeMat));

  // Glowing round headlights + twin center rally fog lamps!
  const hlGeos: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    const mainHl = new THREE.CylinderGeometry(0.086, 0.086, 0.03, 16);
    mainHl.rotateX(Math.PI / 2);
    mainHl.translate(side * 0.78, 0.65, 2.38);
    hlGeos.push(mainHl);

    const innerHl = new THREE.CylinderGeometry(0.04, 0.04, 0.03, 12);
    innerHl.rotateX(Math.PI / 2);
    innerHl.translate(side * 0.61, 0.65, 2.38);
    hlGeos.push(innerHl);

    const rallyFog = new THREE.CylinderGeometry(0.072, 0.072, 0.03, 16);
    rallyFog.rotateX(Math.PI / 2);
    rallyFog.translate(side * 0.14, 0.40, 2.415);
    hlGeos.push(rallyFog);

    const cornerFog = new THREE.CylinderGeometry(0.032, 0.032, 0.025, 12);
    cornerFog.rotateX(Math.PI / 2);
    cornerFog.translate(side * 0.64, 0.39, 2.415);
    hlGeos.push(cornerFog);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(hlGeos), mats.headlightMat));

  // Classic Mustang triple-bar vertical crimson taillights
  const tailGeos: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    for (let b = 0; b < 3; b++) {
      const bar = new THREE.BoxGeometry(0.085, 0.22, 0.05);
      bar.translate(side * (0.48 + b * 0.135), 0.72, -2.38);
      tailGeos.push(bar);
    }
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(tailGeos), mats.taillightMat));

  addWheelArchDetails(bodyTilt, 0.89, 0.39, 1.42, -1.36, paintMat, mats.matteBlackMat, 0.36);
  attachDualExhausts(bodyTilt, nitroFlames, [-0.52, 0.52], 0.28, -2.38, 0.068, mats.chromeMat, mats.flameMat);
  attachFourWheels(
    root,
    wheels,
    frontWheelPivots,
    0.89,
    0.39,
    0.34,
    1.42,
    -1.36,
    'muscle_classic',
    0x3a404a, // Gunmetal 5-spoke Torq-Thrust deep-dish wheels + chrome lip!
    0xdc2626,
    0xdbe0e8
  );

  return new THREE.Vector3(0, 0.82, -0.14);
}

// ============================================================================
// 4. OBSIDIAN ROLLS-ROYCE GHOST (sedan) & CULLINAN SUV (cullinan) (Exact Photo 4!)
// ============================================================================
function buildRollsRoyce(
  isSuv: boolean,
  root: THREE.Group,
  bodyTilt: THREE.Group,
  wheels: THREE.Object3D[],
  frontWheelPivots: THREE.Object3D[],
  nitroFlames: THREE.Mesh[],
  strobeBars: THREE.Mesh[],
  mats: SharedMaterials
): THREE.Vector3 {
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: isSuv ? 0x0c0e12 : 0x181a20, // Satin Obsidian Black Ghost (Photo 4!) / Deep Gloss Cullinan
    metalness: isSuv ? 0.62 : 0.48,
    roughness: isSuv ? 0.14 : 0.30,
    clearcoat: isSuv ? 1.0 : 0.48,
    clearcoatRoughness: isSuv ? 0.06 : 0.24,
  });

  const hScale = isSuv ? 1.22 : 1.0;
  const wScale = isSuv ? 1.04 : 1.0;
  const wheelR = isSuv ? 0.47 : 0.42;

  // Stately long-hood Rolls-Royce lofted body (-2.66 rear -> +2.66 tall Pantheon prow!)
  const stations: CarSectionStation[] = [
    { z: -2.66, yBot: 0.30 * hScale, wBot: 0.88 * wScale, yRocker: 0.34 * hScale, wMid: 0.99 * wScale, yMid: 0.66 * hScale, wBelt: 0.94 * wScale, yBelt: 1.02 * hScale, wCrown: 0.78 * wScale, yCrown: 1.06 * hScale, yCenter: 1.06 * hScale },
    { z: -2.28, yBot: 0.23 * hScale, wBot: 0.96 * wScale, yRocker: 0.26 * hScale, wMid: 1.03 * wScale, yMid: 0.66 * hScale, wBelt: 0.98 * wScale, yBelt: 1.05 * hScale, wCrown: 0.82 * wScale, yCrown: 1.08 * hScale, yCenter: 1.08 * hScale },
    { z: -1.62, yBot: 0.22 * hScale, wBot: 0.98 * wScale, yRocker: 0.25 * hScale, wMid: 1.04 * wScale, yMid: 0.65 * hScale, wBelt: 0.99 * wScale, yBelt: 1.05 * hScale, wCrown: 0.84 * wScale, yCrown: 1.08 * hScale, yCenter: 1.09 * hScale },
    { z: -0.45, yBot: 0.22 * hScale, wBot: 0.98 * wScale, yRocker: 0.25 * hScale, wMid: 1.03 * wScale, yMid: 0.64 * hScale, wBelt: 0.98 * wScale, yBelt: 1.04 * hScale, wCrown: 0.84 * wScale, yCrown: 1.06 * hScale, yCenter: 1.07 * hScale },
    { z: 0.72, yBot: 0.22 * hScale, wBot: 0.98 * wScale, yRocker: 0.25 * hScale, wMid: 1.03 * wScale, yMid: 0.64 * hScale, wBelt: 0.98 * wScale, yBelt: 1.04 * hScale, wCrown: 0.82 * wScale, yCrown: 1.06 * hScale, yCenter: 1.08 * hScale },
    { z: 1.64, yBot: 0.22 * hScale, wBot: 0.98 * wScale, yRocker: 0.25 * hScale, wMid: 1.04 * wScale, yMid: 0.64 * hScale, wBelt: 0.98 * wScale, yBelt: 1.02 * hScale, wCrown: 0.78 * wScale, yCrown: 1.04 * hScale, yCenter: 1.06 * hScale },
    { z: 2.38, yBot: 0.22 * hScale, wBot: 0.94 * wScale, yRocker: 0.25 * hScale, wMid: 1.00 * wScale, yMid: 0.62 * hScale, wBelt: 0.94 * wScale, yBelt: 0.97 * hScale, wCrown: 0.74 * wScale, yCrown: 0.99 * hScale, yCenter: 1.02 * hScale },
    { z: 2.66, yBot: 0.22 * hScale, wBot: 0.86 * wScale, yRocker: 0.25 * hScale, wMid: 0.92 * wScale, yMid: 0.58 * hScale, wBelt: 0.86 * wScale, yBelt: 0.93 * hScale, wCrown: 0.66 * wScale, yCrown: 0.95 * hScale, yCenter: 0.98 * hScale },
  ];

  const shellMesh = new THREE.Mesh(buildLoftedShell(stations), paintMat);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  bodyTilt.add(shellMesh);

  // Executive Ghost notchback or Cullinan tall SUV greenhouse
  const roofH = isSuv ? 1.82 : 1.49;
  const beltY = 1.03 * hScale;
  const canopyStations: CanopyStation[] = isSuv
    ? [
        { z: -2.42, yBase: beltY, wBase: 0.88, yMid: beltY + 0.30, wMid: 0.82, yTop: roofH - 0.04, wTop: 0.74, yCenter: roofH },
        { z: -1.40, yBase: beltY, wBase: 0.90, yMid: beltY + 0.32, wMid: 0.84, yTop: roofH - 0.02, wTop: 0.76, yCenter: roofH + 0.02 },
        { z: 0.30, yBase: beltY, wBase: 0.90, yMid: beltY + 0.32, wMid: 0.83, yTop: roofH - 0.03, wTop: 0.74, yCenter: roofH },
        { z: 0.96, yBase: beltY, wBase: 0.86, yMid: beltY + 0.08, wMid: 0.78, yTop: beltY + 0.12, wTop: 0.68, yCenter: beltY + 0.14 },
      ]
    : [
        { z: -1.86, yBase: beltY, wBase: 0.82, yMid: beltY + 0.12, wMid: 0.74, yTop: beltY + 0.16, wTop: 0.62, yCenter: beltY + 0.18 },
        { z: -1.16, yBase: beltY, wBase: 0.86, yMid: beltY + 0.28, wMid: 0.78, yTop: roofH - 0.02, wTop: 0.67, yCenter: roofH + 0.01 },
        { z: 0.24, yBase: beltY, wBase: 0.86, yMid: beltY + 0.28, wMid: 0.77, yTop: roofH - 0.02, wTop: 0.66, yCenter: roofH },
        { z: 0.94, yBase: beltY, wBase: 0.82, yMid: beltY + 0.08, wMid: 0.74, yTop: beltY + 0.12, wTop: 0.62, yCenter: beltY + 0.14 },
      ];
  const canopyMesh = new THREE.Mesh(buildLoftedCanopy(canopyStations), mats.glassMat);
  canopyMesh.renderOrder = 2;
  bodyTilt.add(canopyMesh);

  bodyTilt.add(buildCabinInterior(1.52, beltY - 0.36, -0.22, 0x191716, 0xc8b590));

  // Painted roof panel + solid C-pillar sails
  const roofGeos: THREE.BufferGeometry[] = [];
  const roofCap = new THREE.BoxGeometry(isSuv ? 1.48 : 1.32, 0.06, isSuv ? 2.55 : 1.46);
  roofCap.translate(0, roofH, isSuv ? -1.04 : -0.46);
  roofGeos.push(roofCap);
  bodyTilt.add(new THREE.Mesh(mergeParts(roofGeos), paintMat));

  // ICONIC ROLLS-ROYCE PANTHEON VERTICAL CHROME GRILLE + SPIRIT OF ECSTASY + CHROME TRIM (Exact Photo 4!)
  const grilleY = 0.66 * hScale;
  const grilleH = 0.56 * hScale;
  const grilleW = 0.86 * wScale;
  const frontZ = 2.66;

  // Deep black grille backing & lower bumper honeycomb intake
  const blackGeos: THREE.BufferGeometry[] = [];
  const grilleBack = new THREE.BoxGeometry(grilleW - 0.04, grilleH - 0.04, 0.10);
  grilleBack.translate(0, grilleY, frontZ - 0.01);
  blackGeos.push(grilleBack);
  const lowerDam = new THREE.BoxGeometry(1.78 * wScale, 0.18 * hScale, 0.10);
  lowerDam.translate(0, 0.31 * hScale, frontZ - 0.02);
  blackGeos.push(lowerDam);
  [-1, 1].forEach((side) => {
    const hlBox = new THREE.BoxGeometry(0.46, 0.18 * hScale, 0.12);
    hlBox.translate(side * 0.69 * wScale, 0.78 * hScale, frontZ - 0.02);
    blackGeos.push(hlBox);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(blackGeos), mats.matteBlackMat));

  // Brushed Chrome Pantheon Frame + 14 individual vertical vanes + Spirit of Ecstasy + window & door trim!
  const chromeGeos: THREE.BufferGeometry[] = [];
  // Outer Pantheon rectangular frame (top header, bottom sill, left & right pillars)
  const gTop = new THREE.BoxGeometry(grilleW + 0.06, 0.075, 0.09);
  gTop.translate(0, grilleY + grilleH * 0.5, frontZ + 0.02);
  chromeGeos.push(gTop);
  const gBot = new THREE.BoxGeometry(grilleW + 0.04, 0.036, 0.08);
  gBot.translate(0, grilleY - grilleH * 0.5, frontZ + 0.02);
  chromeGeos.push(gBot);
  [-1, 1].forEach((side) => {
    const gSide = new THREE.BoxGeometry(0.04, grilleH, 0.08);
    gSide.translate(side * (grilleW * 0.5), grilleY, frontZ + 0.02);
    chromeGeos.push(gSide);
  });

  // 14 crisp vertical chrome Pantheon vanes!
  const vaneCount = 14;
  for (let i = 0; i < vaneCount; i++) {
    const vx = -grilleW * 0.44 + (i / (vaneCount - 1)) * (grilleW * 0.88);
    const vane = new THREE.BoxGeometry(0.016, grilleH - 0.06, 0.055);
    vane.translate(vx, grilleY, frontZ + 0.03);
    chromeGeos.push(vane);
  }

  // Spirit of Ecstasy sculpted winged chrome hood ornament perched above Pantheon header!
  const plinth = new THREE.BoxGeometry(0.075, 0.03, 0.075);
  plinth.translate(0, grilleY + grilleH * 0.5 + 0.05, frontZ - 0.02);
  chromeGeos.push(plinth);
  const figure = new THREE.CylinderGeometry(0.014, 0.022, 0.13, 8);
  figure.rotateX(0.22);
  figure.translate(0, grilleY + grilleH * 0.5 + 0.12, frontZ - 0.01);
  chromeGeos.push(figure);
  [-1, 1].forEach((side) => {
    const wing = new THREE.BoxGeometry(0.014, 0.065, 0.09);
    wing.rotateY(side * -0.35);
    wing.rotateX(-0.45);
    wing.translate(side * 0.032, grilleY + grilleH * 0.5 + 0.14, frontZ - 0.05);
    chromeGeos.push(wing);
  });

  // Lower bumper horizontal chrome accents + chrome greenhouse window frame + twin suicide-door handles (Photo 4!)
  const lowBar = new THREE.BoxGeometry(1.74 * wScale, 0.018, 0.04);
  lowBar.translate(0, 0.23 * hScale, frontZ + 0.02);
  chromeGeos.push(lowBar);

  [-1, 1].forEach((side) => {
    // Chrome greenhouse top & beltline window surround
    const beltTrim = new THREE.BoxGeometry(0.025, 0.025, isSuv ? 3.15 : 2.55);
    beltTrim.translate(side * 0.93 * wScale, beltY + 0.01, isSuv ? -0.78 : -0.45);
    chromeGeos.push(beltTrim);

    const roofTrim = new THREE.BoxGeometry(0.028, 0.028, isSuv ? 2.55 : 1.48);
    roofTrim.translate(side * (isSuv ? 0.76 : 0.67), roofH - 0.02, isSuv ? -1.04 : -0.46);
    chromeGeos.push(roofTrim);

    // Signature twin chrome suicide-door handles meeting at B-pillar!
    const handleF = new THREE.BoxGeometry(0.036, 0.032, 0.16);
    handleF.translate(side * 1.01 * wScale, beltY - 0.10, -0.18);
    chromeGeos.push(handleF);
    const handleR = new THREE.BoxGeometry(0.036, 0.032, 0.16);
    handleR.translate(side * 1.01 * wScale, beltY - 0.10, -0.42);
    chromeGeos.push(handleR);

    // Vertical chrome front fender emblem plaque (Photo 4!)
    const fenderPlaque = new THREE.BoxGeometry(0.025, 0.11, 0.045);
    fenderPlaque.translate(side * 1.02 * wScale, 0.74 * hScale, 0.94);
    chromeGeos.push(fenderPlaque);

    // Rear taillight chrome bezels
    const tailBezel = new THREE.BoxGeometry(0.32, 0.24, 0.04);
    tailBezel.translate(side * 0.74 * wScale, 0.80 * hScale, -2.66);
    chromeGeos.push(tailBezel);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(chromeGeos), mats.chromeMat));

  // Rectangular Laser-LED Headlights with crisp glowing C-shaped / L-shaped DRL brackets (Exact Photo 4!)
  const hlGeos: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    const hx = side * 0.69 * wScale;
    const hy = 0.78 * hScale;
    const hz = frontZ + 0.04;
    // Lower L-DRL bar
    const botBar = new THREE.BoxGeometry(0.42, 0.028, 0.026);
    botBar.translate(hx, hy - 0.065, hz);
    hlGeos.push(botBar);
    // Upper DRL bar
    const topBar = new THREE.BoxGeometry(0.42, 0.024, 0.026);
    topBar.translate(hx, hy + 0.065, hz);
    hlGeos.push(topBar);
    // Inner vertical C-connector
    const innerEdge = new THREE.BoxGeometry(0.028, 0.15, 0.026);
    innerEdge.translate(hx - side * 0.195, hy, hz);
    hlGeos.push(innerEdge);
    // Twin bright projector optics inside housing
    const proj1 = new THREE.BoxGeometry(0.11, 0.06, 0.024);
    proj1.translate(hx - side * 0.06, hy, hz - 0.01);
    hlGeos.push(proj1);
    const proj2 = new THREE.BoxGeometry(0.10, 0.06, 0.024);
    proj2.translate(hx + side * 0.09, hy, hz - 0.01);
    hlGeos.push(proj2);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(hlGeos), mats.headlightMat));

  // Jewel-like rectangular Rolls-Royce red LED taillights
  const tailGeos: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    const tl = new THREE.BoxGeometry(0.26, 0.19, 0.045);
    tl.translate(side * 0.74 * wScale, 0.80 * hScale, -2.675);
    tailGeos.push(tl);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(tailGeos), mats.taillightMat));

  // Subtle VIP Convoy Red/Blue Grille Strobes on executive sedan
  if (!isSuv) {
    const redStrobe = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.045, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xff2233 })
    );
    redStrobe.position.set(-0.20, grilleY + 0.12, frontZ + 0.05);
    const blueStrobe = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.045, 0.05),
      new THREE.MeshBasicMaterial({ color: 0x3b82f6 })
    );
    blueStrobe.position.set(0.20, grilleY + 0.12, frontZ + 0.05);
    bodyTilt.add(redStrobe, blueStrobe);
    strobeBars.push(redStrobe, blueStrobe);
  }

  addTeardropMirrors(bodyTilt, 1.00 * wScale, beltY + 0.08, 0.56, paintMat, mats.matteBlackMat);
  addWheelArchDetails(
    bodyTilt,
    0.94 * wScale,
    wheelR,
    1.64,
    -1.62,
    paintMat,
    mats.matteBlackMat,
    0.38
  );
  attachDualExhausts(
    bodyTilt,
    nitroFlames,
    [-0.56, 0.56],
    0.30 * hScale,
    -2.66,
    0.072,
    mats.chromeMat,
    mats.flameMat
  );
  attachFourWheels(
    root,
    wheels,
    frontWheelPivots,
    0.94 * wScale,
    wheelR,
    0.34,
    1.64,
    -1.62,
    'rr_turbine',
    0x2a2e38, // Dark multi-spoke luxury turbine alloy + chrome outer rim (Photo 4!)
    isSuv ? 0xf5c64c : 0x6b7280,
    0xe5e7eb  // Floating silver RR center medallion!
  );

  return new THREE.Vector3(0, isSuv ? 1.15 : 0.92, -0.22);
}

// ============================================================================
// 5. MIDNIGHT-BLUE MUSTANG GT WITH TWIN WHITE STRIPES (Exact Photo 6!)
// ============================================================================
function buildMustangGTBlue(
  root: THREE.Group,
  bodyTilt: THREE.Group,
  wheels: THREE.Object3D[],
  frontWheelPivots: THREE.Object3D[],
  nitroFlames: THREE.Mesh[],
  mats: SharedMaterials
): THREE.Vector3 {
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f2b62, // Deep Metallic Midnight/Kona Blue (Photo 6!)
    metalness: 0.72,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const whiteStripeMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc, // Crisp Snow-White Le Mans racing stripes (Photo 6!)
    metalness: 0.1,
    roughness: 0.16,
    clearcoat: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Muscular S197 Mustang GT shark-nose coupe loft (-2.39 rear -> +2.39 nose)
  const stations: CarSectionStation[] = [
    { z: -2.39, yBot: 0.28, wBot: 0.85, yRocker: 0.32, wMid: 0.95, yMid: 0.65, wBelt: 0.91, yBelt: 0.95, wCrown: 0.74, yCrown: 0.98, yCenter: 0.98 },
    { z: -1.96, yBot: 0.21, wBot: 0.91, yRocker: 0.24, wMid: 0.99, yMid: 0.64, wBelt: 0.94, yBelt: 0.96, wCrown: 0.77, yCrown: 0.98, yCenter: 0.98 },
    { z: -1.36, yBot: 0.20, wBot: 0.93, yRocker: 0.23, wMid: 1.00, yMid: 0.62, wBelt: 0.95, yBelt: 0.95, wCrown: 0.78, yCrown: 0.97, yCenter: 0.97 },
    { z: -0.42, yBot: 0.20, wBot: 0.92, yRocker: 0.23, wMid: 0.97, yMid: 0.58, wBelt: 0.93, yBelt: 0.93, wCrown: 0.78, yCrown: 0.94, yCenter: 0.95 },
    { z: 0.66, yBot: 0.20, wBot: 0.92, yRocker: 0.23, wMid: 0.98, yMid: 0.58, wBelt: 0.94, yBelt: 0.93, wCrown: 0.76, yCrown: 0.94, yCenter: 0.99 },
    { z: 1.46, yBot: 0.20, wBot: 0.93, yRocker: 0.23, wMid: 1.00, yMid: 0.58, wBelt: 0.95, yBelt: 0.91, wCrown: 0.73, yCrown: 0.92, yCenter: 0.97 },
    { z: 2.12, yBot: 0.19, wBot: 0.90, yRocker: 0.22, wMid: 0.96, yMid: 0.54, wBelt: 0.91, yBelt: 0.85, wCrown: 0.68, yCrown: 0.86, yCenter: 0.88 },
    { z: 2.39, yBot: 0.19, wBot: 0.83, yRocker: 0.22, wMid: 0.89, yMid: 0.50, wBelt: 0.86, yBelt: 0.80, wCrown: 0.62, yCrown: 0.81, yCenter: 0.82 },
  ];

  const shellMesh = new THREE.Mesh(buildLoftedShell(stations), paintMat);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  bodyTilt.add(shellMesh);

  // Muscular Mustang GT coupe greenhouse
  const canopyStations: CanopyStation[] = [
    { z: -1.86, yBase: 0.96, wBase: 0.76, yMid: 1.04, wMid: 0.68, yTop: 1.08, wTop: 0.56, yCenter: 1.10 },
    { z: -0.98, yBase: 0.94, wBase: 0.79, yMid: 1.18, wMid: 0.69, yTop: 1.32, wTop: 0.58, yCenter: 1.35 },
    { z: -0.18, yBase: 0.93, wBase: 0.80, yMid: 1.16, wMid: 0.70, yTop: 1.34, wTop: 0.60, yCenter: 1.37 },
    { z: 0.34, yBase: 0.93, wBase: 0.79, yMid: 1.13, wMid: 0.69, yTop: 1.29, wTop: 0.58, yCenter: 1.32 },
    { z: 0.88, yBase: 0.93, wBase: 0.77, yMid: 0.98, wMid: 0.69, yTop: 1.00, wTop: 0.55, yCenter: 1.01 },
  ];
  const canopyMesh = new THREE.Mesh(buildLoftedCanopy(canopyStations), mats.glassMat);
  canopyMesh.renderOrder = 2;
  bodyTilt.add(canopyMesh);

  bodyTilt.add(buildCabinInterior(1.38, 0.60, -0.10, 0x15171c, 0x94a3b8));

  // Painted roof cap + C-pillars + low GT rear lip spoiler
  const blueAccGeos: THREE.BufferGeometry[] = [];
  const roofCap = new THREE.BoxGeometry(1.18, 0.055, 1.16);
  roofCap.translate(0, 1.35, -0.34);
  blueAccGeos.push(roofCap);
  const rearLip = new THREE.BoxGeometry(1.74, 0.07, 0.22);
  rearLip.translate(0, 1.02, -2.28);
  blueAccGeos.push(rearLip);
  bodyTilt.add(new THREE.Mesh(mergeParts(blueAccGeos), paintMat));

  // Crisp TWIN SNOW-WHITE Le Mans Racing Stripes across chin, bumper, hood, roof & trunk (exact Photo 6!)
  const hoodStripePts: Array<[number, number]> = [
    [0.86, 0.98],
    [1.48, 0.98],
    [2.10, 0.88],
    [2.38, 0.82],
  ];
  const roofStripePts: Array<[number, number]> = [
    [-2.34, 0.99],
    [-1.84, 1.08],
    [-0.96, 1.36],
    [-0.18, 1.38],
    [0.34, 1.34],
  ];
  const stripeGeos: THREE.BufferGeometry[] = [];
  [-0.175, 0.175].forEach((sx) => {
    stripeGeos.push(buildContouredStripe(hoodStripePts, 0.24, sx, 0.01));
    stripeGeos.push(buildContouredStripe(roofStripePts, 0.24, sx, 0.01));
    // Front bumper bar white stripes (above & below plate, exact Photo 6!)
    const midBumper = new THREE.BoxGeometry(0.24, 0.095, 0.035);
    midBumper.translate(sx, 0.51, 2.405);
    stripeGeos.push(midBumper);
    const chinStripe = new THREE.BoxGeometry(0.24, 0.065, 0.035);
    chinStripe.translate(sx, 0.24, 2.405);
    stripeGeos.push(chinStripe);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(stripeGeos), whiteStripeMat));

  // Recessed black hexagonal Mustang grille + lower air dam + rear blackout panel (Photo 6!)
  const blackGeos: THREE.BufferGeometry[] = [];
  const hexGrille = new THREE.BoxGeometry(1.06, 0.22, 0.10);
  hexGrille.translate(0, 0.67, 2.35);
  blackGeos.push(hexGrille);
  const lowerDam = new THREE.BoxGeometry(1.04, 0.16, 0.10);
  lowerDam.translate(0, 0.36, 2.36);
  blackGeos.push(lowerDam);
  const splitter = new THREE.BoxGeometry(1.74, 0.045, 0.24);
  splitter.translate(0, 0.19, 2.30);
  blackGeos.push(splitter);
  // Dark headlight corner recesses + lower fog pods + rear deck blackout panel
  [-1, 1].forEach((side) => {
    const hlPocket = new THREE.BoxGeometry(0.36, 0.21, 0.12);
    hlPocket.translate(side * 0.72, 0.67, 2.34);
    blackGeos.push(hlPocket);
    const fogPod = new THREE.BoxGeometry(0.22, 0.11, 0.10);
    fogPod.translate(side * 0.68, 0.36, 2.36);
    blackGeos.push(fogPod);
  });
  const rearDeckPanel = new THREE.BoxGeometry(1.66, 0.28, 0.06);
  rearDeckPanel.translate(0, 0.76, -2.38);
  blackGeos.push(rearDeckPanel);
  bodyTilt.add(new THREE.Mesh(mergeParts(blackGeos), mats.matteBlackMat));

  // Central Chrome Mustang Corral Frame + Silver Galloping Pony Silhouette + horizontal grille bar (Photo 6!)
  const chromeGeos: THREE.BufferGeometry[] = [];
  // Horizontal thin chrome split bar
  const centerBar = new THREE.BoxGeometry(1.00, 0.018, 0.04);
  centerBar.translate(0, 0.67, 2.40);
  chromeGeos.push(centerBar);
  // Rectangular chrome corral frame
  const corralTop = new THREE.BoxGeometry(0.26, 0.02, 0.045);
  corralTop.translate(0, 0.725, 2.41);
  chromeGeos.push(corralTop);
  const corralBot = new THREE.BoxGeometry(0.26, 0.02, 0.045);
  corralBot.translate(0, 0.615, 2.41);
  chromeGeos.push(corralBot);
  [-1, 1].forEach((side) => {
    const corralSide = new THREE.BoxGeometry(0.02, 0.12, 0.045);
    corralSide.translate(side * 0.12, 0.67, 2.41);
    chromeGeos.push(corralSide);
  });
  // Stylized silver galloping pony badge inside corral
  const ponyBody = new THREE.BoxGeometry(0.14, 0.045, 0.03);
  ponyBody.rotateZ(0.12);
  ponyBody.translate(0, 0.67, 2.42);
  chromeGeos.push(ponyBody);
  const ponyHead = new THREE.BoxGeometry(0.055, 0.035, 0.03);
  ponyHead.rotateZ(0.45);
  ponyHead.translate(-0.07, 0.695, 2.42);
  chromeGeos.push(ponyHead);
  bodyTilt.add(new THREE.Mesh(mergeParts(chromeGeos), mats.chromeMat));

  // Front European-style plate (exact Photo 6 detail!)
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.10, 0.025), whiteStripeMat);
  plate.position.set(0, 0.45, 2.415);
  bodyTilt.add(plate);

  // Fierce recessed round outer headlights + inner twin horizontal signal bars + corner fog lights (Photo 6!)
  const hlGeos: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    const mainHl = new THREE.CylinderGeometry(0.088, 0.088, 0.035, 16);
    mainHl.rotateX(Math.PI / 2);
    mainHl.translate(side * 0.77, 0.67, 2.385);
    hlGeos.push(mainHl);

    // Twin inner horizontal signal bars inside headlight pod
    const sig1 = new THREE.BoxGeometry(0.12, 0.024, 0.03);
    sig1.translate(side * 0.62, 0.70, 2.385);
    hlGeos.push(sig1);
    const sig2 = new THREE.BoxGeometry(0.12, 0.024, 0.03);
    sig2.translate(side * 0.62, 0.64, 2.385);
    hlGeos.push(sig2);

    // Corner lower round fog lamp
    const fog = new THREE.CylinderGeometry(0.042, 0.042, 0.03, 12);
    fog.rotateX(Math.PI / 2);
    fog.translate(side * 0.69, 0.36, 2.405);
    hlGeos.push(fog);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(hlGeos), mats.headlightMat));

  // Amber front bumper side markers (Photo 6!)
  const ambGeos: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    const mk = new THREE.BoxGeometry(0.024, 0.03, 0.14);
    mk.translate(side * 0.96, 0.38, 1.98);
    ambGeos.push(mk);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(ambGeos), mats.amberLightMat));

  // Iconic Mustang triple-bar vertical red LED taillights
  const tailGeos: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    for (let b = 0; b < 3; b++) {
      const bar = new THREE.BoxGeometry(0.088, 0.23, 0.045);
      bar.translate(side * (0.48 + b * 0.135), 0.76, -2.405);
      tailGeos.push(bar);
    }
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(tailGeos), mats.taillightMat));

  addTeardropMirrors(bodyTilt, 0.96, 0.96, 0.54, mats.matteBlackMat, mats.matteBlackMat);
  addWheelArchDetails(bodyTilt, 0.89, 0.40, 1.42, -1.36, paintMat, mats.matteBlackMat, 0.36);
  attachDualExhausts(bodyTilt, nitroFlames, [-0.52, 0.52], 0.29, -2.40, 0.07, mats.chromeMat, mats.flameMat);
  attachFourWheels(
    root,
    wheels,
    frontWheelPivots,
    0.89,
    0.40,
    0.34,
    1.42,
    -1.36,
    'mustang_modern',
    0xd8dde6, // Bright machined silver 5-twin-spoke alloys (Photo 6!)
    0x4b5563,
    0x1e293b
  );

  return new THREE.Vector3(0, 0.84, -0.10);
}

// ============================================================================
// 6. CLASSIC CHERRY-RED 1965 MUSTANG FASTBACK (Exact Photo 7!)
// ============================================================================
function buildClassicMustang65(
  root: THREE.Group,
  bodyTilt: THREE.Group,
  wheels: THREE.Object3D[],
  frontWheelPivots: THREE.Object3D[],
  nitroFlames: THREE.Mesh[],
  mats: SharedMaterials
): THREE.Vector3 {
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xd81b14, // Ultra-Gloss Cherry-Crimson Red (Photo 7!)
    metalness: 0.30,
    roughness: 0.10,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  // Classic 1965 sculpted Mustang proportions (-2.31 rear -> +2.31 nose)
  const stations: CarSectionStation[] = [
    { z: -2.31, yBot: 0.29, wBot: 0.82, yRocker: 0.32, wMid: 0.90, yMid: 0.62, wBelt: 0.87, yBelt: 0.89, wCrown: 0.72, yCrown: 0.92, yCenter: 0.92 },
    { z: -1.92, yBot: 0.23, wBot: 0.88, yRocker: 0.26, wMid: 0.94, yMid: 0.61, wBelt: 0.90, yBelt: 0.91, wCrown: 0.74, yCrown: 0.93, yCenter: 0.94 },
    { z: -1.34, yBot: 0.22, wBot: 0.89, yRocker: 0.25, wMid: 0.95, yMid: 0.60, wBelt: 0.91, yBelt: 0.91, wCrown: 0.75, yCrown: 0.93, yCenter: 0.94 },
    { z: -0.45, yBot: 0.22, wBot: 0.88, yRocker: 0.25, wMid: 0.93, yMid: 0.58, wBelt: 0.89, yBelt: 0.89, wCrown: 0.74, yCrown: 0.91, yCenter: 0.92 },
    { z: 0.62, yBot: 0.22, wBot: 0.88, yRocker: 0.25, wMid: 0.94, yMid: 0.58, wBelt: 0.90, yBelt: 0.90, wCrown: 0.72, yCrown: 0.91, yCenter: 0.93 },
    { z: 1.38, yBot: 0.22, wBot: 0.89, yRocker: 0.25, wMid: 0.95, yMid: 0.58, wBelt: 0.91, yBelt: 0.89, wCrown: 0.70, yCrown: 0.90, yCenter: 0.91 },
    { z: 2.02, yBot: 0.21, wBot: 0.87, yRocker: 0.24, wMid: 0.93, yMid: 0.56, wBelt: 0.89, yBelt: 0.85, wCrown: 0.66, yCrown: 0.86, yCenter: 0.87 },
    { z: 2.31, yBot: 0.21, wBot: 0.82, yRocker: 0.24, wMid: 0.89, yMid: 0.53, wBelt: 0.85, yBelt: 0.80, wCrown: 0.62, yCrown: 0.81, yCenter: 0.81 },
  ];

  const shellMesh = new THREE.Mesh(buildLoftedShell(stations), paintMat);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  bodyTilt.add(shellMesh);

  // Vintage 1965 coupe/fastback greenhouse
  const canopyStations: CanopyStation[] = [
    { z: -1.78, yBase: 0.92, wBase: 0.74, yMid: 1.00, wMid: 0.67, yTop: 1.04, wTop: 0.56, yCenter: 1.05 },
    { z: -0.98, yBase: 0.90, wBase: 0.77, yMid: 1.15, wMid: 0.68, yTop: 1.29, wTop: 0.58, yCenter: 1.32 },
    { z: -0.22, yBase: 0.89, wBase: 0.78, yMid: 1.14, wMid: 0.69, yTop: 1.31, wTop: 0.59, yCenter: 1.34 },
    { z: 0.30, yBase: 0.89, wBase: 0.77, yMid: 1.12, wMid: 0.68, yTop: 1.28, wTop: 0.58, yCenter: 1.31 },
    { z: 0.78, yBase: 0.89, wBase: 0.75, yMid: 0.95, wMid: 0.68, yTop: 0.97, wTop: 0.56, yCenter: 0.98 },
  ];
  const canopyMesh = new THREE.Mesh(buildLoftedCanopy(canopyStations), mats.glassMat);
  canopyMesh.renderOrder = 2;
  bodyTilt.add(canopyMesh);

  bodyTilt.add(buildCabinInterior(1.32, 0.58, -0.14, 0x1b1615, 0xd4c8b4));

  // Painted cherry-red roof cap + hooded round outer fender headlight brows (exact Photo 7!)
  const redAccGeos: THREE.BufferGeometry[] = [];
  const roofCap = new THREE.BoxGeometry(1.16, 0.055, 1.14);
  roofCap.translate(0, 1.32, -0.34);
  redAccGeos.push(roofCap);
  [-1, 1].forEach((side) => {
    const brow = new THREE.TorusGeometry(0.115, 0.032, 8, 16, Math.PI * 1.1);
    brow.translate(side * 0.74, 0.66, 2.31);
    redAccGeos.push(brow);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(redAccGeos), paintMat));

  // Recessed matte-black classic 1965 rectangular grille + headlight buckets
  const blackGeos: THREE.BufferGeometry[] = [];
  const grilleRecess = new THREE.BoxGeometry(1.10, 0.22, 0.10);
  grilleRecess.translate(0, 0.65, 2.28);
  blackGeos.push(grilleRecess);
  [-1, 1].forEach((side) => {
    const bucket = new THREE.CylinderGeometry(0.105, 0.105, 0.10, 16);
    bucket.rotateX(Math.PI / 2);
    bucket.translate(side * 0.74, 0.65, 2.28);
    blackGeos.push(bucket);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(blackGeos), mats.matteBlackMat));

  // GLEAMING CHROME 1965 DETAILS: Grille bezel, horizontal bar, pony corral, twin inner fog rings,
  // outer headlight rings, wraparound front & rear chrome bumpers + bumperettes, windshield frame & wipers (Exact Photo 7!)
  const chromeGeos: THREE.BufferGeometry[] = [];
  // Grille perimeter chrome bezel
  const gTop = new THREE.BoxGeometry(1.14, 0.028, 0.05);
  gTop.translate(0, 0.76, 2.325);
  chromeGeos.push(gTop);
  const gBot = new THREE.BoxGeometry(1.14, 0.028, 0.05);
  gBot.translate(0, 0.54, 2.325);
  chromeGeos.push(gBot);
  const gCenterBar = new THREE.BoxGeometry(1.10, 0.022, 0.045);
  gCenterBar.translate(0, 0.65, 2.33);
  chromeGeos.push(gCenterBar);

  // Central chrome Mustang corral box + silver galloping pony
  const cTop = new THREE.BoxGeometry(0.28, 0.022, 0.055);
  cTop.translate(0, 0.705, 2.345);
  chromeGeos.push(cTop);
  const cBot = new THREE.BoxGeometry(0.28, 0.022, 0.055);
  cBot.translate(0, 0.595, 2.345);
  chromeGeos.push(cBot);
  const pony = new THREE.BoxGeometry(0.15, 0.055, 0.035);
  pony.translate(0, 0.65, 2.355);
  chromeGeos.push(pony);

  // Gleaming wraparound front solid-chrome bumper + twin vertical bumperettes (Exact Photo 7!)
  const frontBumper = new THREE.BoxGeometry(1.88, 0.095, 0.14);
  frontBumper.translate(0, 0.43, 2.36);
  chromeGeos.push(frontBumper);
  // Wraparound rear solid-chrome bumper
  const rearBumper = new THREE.BoxGeometry(1.84, 0.095, 0.14);
  rearBumper.translate(0, 0.43, -2.35);
  chromeGeos.push(rearBumper);

  // Chrome windshield surround + twin wipers
  const wsTop = new THREE.BoxGeometry(1.18, 0.028, 0.035);
  wsTop.translate(0, 1.30, 0.34);
  chromeGeos.push(wsTop);
  const wsBot = new THREE.BoxGeometry(1.48, 0.024, 0.035);
  wsBot.translate(0, 0.92, 0.78);
  chromeGeos.push(wsBot);

  [-1, 1].forEach((side) => {
    // Grille side bezel
    const gSide = new THREE.BoxGeometry(0.028, 0.24, 0.05);
    gSide.translate(side * 0.56, 0.65, 2.325);
    chromeGeos.push(gSide);
    // Corral sides
    const cSide = new THREE.BoxGeometry(0.022, 0.12, 0.055);
    cSide.translate(side * 0.13, 0.65, 2.345);
    chromeGeos.push(cSide);
    // Outer headlight chrome bezel ring
    const outerRing = new THREE.TorusGeometry(0.098, 0.018, 8, 18);
    outerRing.translate(side * 0.74, 0.65, 2.33);
    chromeGeos.push(outerRing);
    // Twin INNER grille fog lamp chrome rings (exact Photo 7!)
    const innerFogRing = new THREE.TorusGeometry(0.072, 0.016, 8, 16);
    innerFogRing.translate(side * 0.42, 0.65, 2.34);
    chromeGeos.push(innerFogRing);
    // Front chrome bumperettes (vertical bumper guards)
    const guard = new THREE.BoxGeometry(0.048, 0.18, 0.09);
    guard.translate(side * 0.36, 0.43, 2.41);
    chromeGeos.push(guard);
    // Bumper wraparound corner caps
    const fWrap = new THREE.BoxGeometry(0.08, 0.09, 0.32);
    fWrap.translate(side * 0.92, 0.43, 2.24);
    chromeGeos.push(fWrap);
    // Chrome windshield A-pillar trim
    const aTrim = new THREE.BoxGeometry(0.028, 0.44, 0.03);
    aTrim.rotateX(0.75);
    aTrim.rotateZ(side * 0.18);
    aTrim.translate(side * 0.66, 1.11, 0.56);
    chromeGeos.push(aTrim);
    // Vintage chrome wipers
    const wiper = new THREE.BoxGeometry(0.32, 0.014, 0.018);
    wiper.rotateZ(0.12);
    wiper.translate(side * 0.24, 0.95, 0.77);
    chromeGeos.push(wiper);
    // Vintage chrome side mirrors
    const mirror = new THREE.CylinderGeometry(0.052, 0.052, 0.03, 12);
    mirror.rotateX(Math.PI / 2);
    mirror.translate(side * 0.94, 0.95, 0.46);
    chromeGeos.push(mirror);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(chromeGeos), mats.chromeMat));

  // Vintage white front license plate below chrome bumper (Photo 7!)
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.025), plateMat);
  plate.position.set(0, 0.31, 2.36);
  bodyTilt.add(plate);

  // Glowing outer round headlights + inner round grille fog lights (Exact Photo 7!)
  const hlGeos: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    const outerHl = new THREE.CylinderGeometry(0.09, 0.09, 0.032, 16);
    outerHl.rotateX(Math.PI / 2);
    outerHl.translate(side * 0.74, 0.65, 2.32);
    hlGeos.push(outerHl);

    const innerFog = new THREE.CylinderGeometry(0.064, 0.064, 0.032, 16);
    innerFog.rotateX(Math.PI / 2);
    innerFog.translate(side * 0.42, 0.65, 2.335);
    hlGeos.push(innerFog);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(hlGeos), mats.headlightMat));

  // Lower valance round amber turn signals (Photo 7!)
  const ambGeos: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    const sig = new THREE.CylinderGeometry(0.038, 0.038, 0.028, 12);
    sig.rotateX(Math.PI / 2);
    sig.translate(side * 0.72, 0.32, 2.32);
    ambGeos.push(sig);
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(ambGeos), mats.amberLightMat));

  // Classic 1965 triple vertical red taillights
  const tailGeos: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    for (let b = 0; b < 3; b++) {
      const bar = new THREE.BoxGeometry(0.08, 0.21, 0.045);
      bar.translate(side * (0.44 + b * 0.125), 0.70, -2.32);
      tailGeos.push(bar);
    }
  });
  bodyTilt.add(new THREE.Mesh(mergeParts(tailGeos), mats.taillightMat));

  addWheelArchDetails(bodyTilt, 0.85, 0.37, 1.38, -1.34, paintMat, mats.matteBlackMat, 0.34);
  attachDualExhausts(bodyTilt, nitroFlames, [-0.46, 0.46], 0.28, -2.33, 0.06, mats.chromeMat, mats.flameMat);
  attachFourWheels(
    root,
    wheels,
    frontWheelPivots,
    0.85,
    0.37,
    0.31,
    1.38,
    -1.34,
    'muscle_classic',
    0xd8dde6, // Vintage polished silver/chrome 5-spoke Magnum muscle wheels!
    0x6b7280,
    0xe5e7eb
  );

  return new THREE.Vector3(0, 0.80, -0.14);
}

// ============================================================================
// MAIN FACTORY: SHERU AIR ONE JET + 7 PHOTO-EXACT SCULPTED REAL CARS
// CRITICAL RULE: ZERO dollar-bill textures on any car, tire, or jet!
// ============================================================================
export function createVehicleRig(
  type: VehicleType,
  contactShadowTexture: THREE.Texture
): VehicleRig {
  const root = new THREE.Group();
  root.name = `Vehicle_${type}`;

  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const wheels: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Object3D[] = [];
  const nitroFlames: THREE.Mesh[] = [];
  const strobeBars: THREE.Mesh[] = [];

  const mats: SharedMaterials = {
    carbonMat: new THREE.MeshStandardMaterial({
      color: 0x16181e,
      roughness: 0.38,
      metalness: 0.36,
    }),
    matteBlackMat: new THREE.MeshStandardMaterial({
      color: 0x0d0f13,
      roughness: 0.68,
      metalness: 0.16,
    }),
    chromeMat: new THREE.MeshPhysicalMaterial({
      color: 0xf4f6fa,
      metalness: 0.98,
      roughness: 0.06,
      clearcoat: 1.0,
    }),
    goldTrimMat: new THREE.MeshPhysicalMaterial({
      color: 0xffcc42,
      metalness: 0.96,
      roughness: 0.14,
      clearcoat: 1.0,
    }),
    glassMat: new THREE.MeshPhysicalMaterial({
      color: 0x0d1520,
      metalness: 0.22,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      transparent: true,
      opacity: 0.74,
    }),
    clearLensMat: new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      metalness: 0.1,
      roughness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.5,
    }),
    headlightMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xeef6ff,
      emissiveIntensity: 2.1,
      roughness: 0.08,
    }),
    taillightMat: new THREE.MeshStandardMaterial({
      color: 0xff1e1e,
      emissive: 0xff1111,
      emissiveIntensity: 1.75,
      roughness: 0.14,
    }),
    amberLightMat: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    }),
    flameMat: new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
    }),
  };

  // Contact shadow disc
  const shadowSize = type === 'jet' ? 8.5 : 3.2;
  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowSize * 1.12, shadowSize * 1.92),
    new THREE.MeshBasicMaterial({
      map: contactShadowTexture,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.025;
  root.add(shadowMesh);

  if (type === 'jet') {
    // ============================================================
    // SHERU AIR ONE PRIVATE JET (Sleek White & 24K Gold Aircraft)
    // ============================================================
    const jetWhiteMat = new THREE.MeshPhysicalMaterial({
      color: 0xfafaf8,
      metalness: 0.25,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });

    const fuselage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.92, 11.2, 20),
      jetWhiteMat
    );
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.set(0, 1.95, 0);
    fuselage.castShadow = true;
    bodyTilt.add(fuselage);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.2, 20), jetWhiteMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.9, 7.15);
    nose.castShadow = true;
    bodyTilt.add(nose);

    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(0.92, 3.4, 18), jetWhiteMat);
    tailCone.rotation.x = -Math.PI / 2;
    tailCone.position.set(0, 2.02, -7.2);
    tailCone.castShadow = true;
    bodyTilt.add(tailCone);

    [-1, 1].forEach((side) => {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 11.8), mats.goldTrimMat);
      stripe.position.set(side * 0.94, 1.9, 0.2);
      bodyTilt.add(stripe);

      for (let w = 0; w < 6; w++) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.34), mats.glassMat);
        win.position.set(side * 0.94, 2.22, 3.2 - w * 1.15);
        bodyTilt.add(win);
      }
    });

    const cockpit = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      mats.glassMat
    );
    cockpit.scale.set(0.96, 0.72, 1.45);
    cockpit.position.set(0, 2.18, 5.25);
    bodyTilt.add(cockpit);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(7.4, -2.5);
    wingShape.lineTo(7.4, -3.5);
    wingShape.lineTo(0, -2.2);
    wingShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    wingGeo.rotateX(Math.PI / 2);

    const rightWing = new THREE.Mesh(wingGeo, jetWhiteMat);
    rightWing.position.set(0.4, 1.55, 1.2);
    rightWing.castShadow = true;
    bodyTilt.add(rightWing);

    const leftWing = new THREE.Mesh(wingGeo, jetWhiteMat);
    leftWing.scale.x = -1;
    leftWing.position.set(-0.4, 1.55, 1.2);
    leftWing.castShadow = true;
    bodyTilt.add(leftWing);

    [-1, 1].forEach((side) => {
      const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.9), mats.goldTrimMat);
      winglet.position.set(side * 7.8, 2.0, -1.75);
      winglet.rotation.z = side * -0.25;
      bodyTilt.add(winglet);

      const navLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 8),
        side === 1 ? mats.headlightMat : mats.taillightMat
      );
      navLight.position.set(side * 7.85, 2.45, -1.65);
      bodyTilt.add(navLight);
    });

    const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.1, 2.2), jetWhiteMat);
    vTail.position.set(0, 3.7, -6.4);
    vTail.rotation.x = -0.35;
    vTail.castShadow = true;
    bodyTilt.add(vTail);

    const vTailGold = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.45, 2.15), mats.goldTrimMat);
    vTailGold.position.set(0, 4.95, -6.95);
    bodyTilt.add(vTailGold);

    const hTail = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.16, 1.15), jetWhiteMat);
    hTail.position.set(0, 5.15, -7.1);
    bodyTilt.add(hTail);

    [-1, 1].forEach((side) => {
      const nacelle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.42, 2.6, 16),
        mats.chromeMat
      );
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(side * 1.48, 2.35, -4.4);
      nacelle.castShadow = true;
      bodyTilt.add(nacelle);

      const intakeRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.45, 0.06, 8, 16),
        mats.goldTrimMat
      );
      intakeRing.position.set(side * 1.48, 2.35, -3.1);
      bodyTilt.add(intakeRing);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.36, 2.4, 12), mats.flameMat);
      flame.rotation.x = -Math.PI / 2;
      flame.position.set(side * 1.48, 2.35, -6.9);
      flame.visible = false;
      bodyTilt.add(flame);
      nitroFlames.push(flame);
    });

    const gearCoords: Array<[number, number, number, -1 | 1]> = [
      [0, 0.42, 5.3, 1],
      [-1.55, 0.42, -0.5, -1],
      [1.55, 0.42, -0.5, 1],
    ];
    gearCoords.forEach(([gx, gy, gz, side]) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.15, 8), mats.chromeMat);
      strut.position.set(gx, 1.0, gz);
      bodyTilt.add(strut);
      const w = createBespokeWheel(0.42, 0.24, 'rr_turbine', side, 0xd4d8e0, 0xf5c64c);
      w.position.set(gx, gy, gz);
      bodyTilt.add(w);
      wheels.push(w);
    });

    return {
      type,
      root,
      bodyTilt,
      wheels,
      frontWheelPivots,
      headlightMat: mats.headlightMat,
      taillightMat: mats.taillightMat,
      nitroFlames,
      seatOffset: new THREE.Vector3(0, 2.1, 4.6),
    };
  }

  let seatOffset = new THREE.Vector3(0, 0.82, -0.05);

  switch (type) {
    case 'bugatti':
      seatOffset = buildLamborghiniWhite(
        root,
        bodyTilt,
        wheels,
        frontWheelPivots,
        nitroFlames,
        mats
      );
      break;
    case 'veneno':
      seatOffset = buildFerrariRed(root, bodyTilt, wheels, frontWheelPivots, nitroFlames, mats);
      break;
    case 'supra':
      seatOffset = buildEleanorGT500(root, bodyTilt, wheels, frontWheelPivots, nitroFlames, mats);
      break;
    case 'sedan':
      seatOffset = buildRollsRoyce(
        false,
        root,
        bodyTilt,
        wheels,
        frontWheelPivots,
        nitroFlames,
        strobeBars,
        mats
      );
      break;
    case 'cullinan':
      seatOffset = buildRollsRoyce(
        true,
        root,
        bodyTilt,
        wheels,
        frontWheelPivots,
        nitroFlames,
        strobeBars,
        mats
      );
      break;
    case 'mustang_gt':
      seatOffset = buildMustangGTBlue(
        root,
        bodyTilt,
        wheels,
        frontWheelPivots,
        nitroFlames,
        mats
      );
      break;
    case 'classic_mustang':
      seatOffset = buildClassicMustang65(
        root,
        bodyTilt,
        wheels,
        frontWheelPivots,
        nitroFlames,
        mats
      );
      break;
  }

  return {
    type,
    root,
    bodyTilt,
    wheels,
    frontWheelPivots,
    headlightMat: mats.headlightMat,
    taillightMat: mats.taillightMat,
    nitroFlames,
    seatOffset,
    strobeBars: strobeBars.length > 0 ? strobeBars : undefined,
  };
}
