import * as THREE from 'three';
import { ProceduralTextureSet } from '../textures';
import { ISLAND_RADIUS, SKY_BRIDGE_SAMPLES, SKY_PLATFORM_CENTER } from '../rules';
import { createVehicleRig } from '../models/vehicles';
import { buildMoneyTreeForest, MoneyTreePlacement } from '../models/moneyTrees';
import { buildSheruReserve } from '../models/sheruReserve';
import { buildSkyPrivateJet } from '../models/skyPrivateJet';
import { buildOuterWorld } from './outerWorld';

export interface WorldHandles {
  group: THREE.Group;
  vaultDoorPivot: THREE.Group;
  vaultPedestalRing: THREE.Mesh;
  cargoShipGroup: THREE.Group;
  cargoPlaneGroup: THREE.Group;
  showroomTurntables: THREE.Group[];
  emissiveWindowsMat: THREE.MeshStandardMaterial;
  oceanMesh: THREE.Mesh;
  waterfallBillsMesh: THREE.InstancedMesh;
  waterfallBillData: Array<{
    x: number;
    y: number;
    z: number;
    vy: number;
    phase: number;
    rotSpeed: number;
  }>;
  moneyTrees: MoneyTreePlacement[];
  updateWorld: (dt: number, elapsed: number, vaultDoorOpen: number, palaceDoorOpen?: number) => void;
}

const _dummy = new THREE.Object3D();

/**
 * Builds the entire 600m x 600m Surreal Money Island with all 7 interconnected iconic zones,
 * using InstancedMesh for Dollar Trees, cash stacks, vault pallets, and the roaring Money Waterfall.
 */
export function buildMoneyWorld(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): WorldHandles {
  const group = new THREE.Group();
  group.name = 'SheruMoneyWorld';

  // ==========================
  // SHARED PBR MATERIALS
  // ==========================
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xffcc42,
    metalness: 0.94,
    roughness: 0.18,
    clearcoat: 0.8,
  });
  const brushedGoldMat = new THREE.MeshStandardMaterial({
    color: 0xe6b234,
    metalness: 0.88,
    roughness: 0.28,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.whiteGoldMarble,
    bumpMap: textures.marbleBump,
    bumpScale: 0.03,
    roughness: 0.28,
    metalness: 0.08,
  });
  const vaultMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.darkVaultMarble,
    bumpMap: textures.marbleBump,
    bumpScale: 0.02,
    roughness: 0.16,
    metalness: 0.22,
  });
  const dollarStackMat = [
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.dollarStackSide, bumpMap: textures.dollarBump, bumpScale: 0.04, roughness: 0.72 }),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.dollarStackSide, bumpMap: textures.dollarBump, bumpScale: 0.04, roughness: 0.72 }),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.dollarStackTop, bumpMap: textures.dollarBump, bumpScale: 0.03, roughness: 0.68 }),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.dollarStackTop, roughness: 0.75 }),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.dollarStackSide, bumpMap: textures.dollarBump, bumpScale: 0.04, roughness: 0.72 }),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.dollarStackSide, bumpMap: textures.dollarBump, bumpScale: 0.04, roughness: 0.72 }),
  ];
  const dollarSingleSideMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.dollarStackSide,
    bumpMap: textures.dollarBump,
    bumpScale: 0.04,
    roughness: 0.72,
  });
  const dollarBillMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.dollarBill,
    side: THREE.DoubleSide,
    roughness: 0.62,
  });
  const steelRackMat = new THREE.MeshStandardMaterial({
    color: 0x3b4048,
    metalness: 0.8,
    roughness: 0.35,
  });
  const glassWallMat = new THREE.MeshPhysicalMaterial({
    color: 0xdcf4ff,
    metalness: 0.12,
    roughness: 0.08,
    transparent: true,
    opacity: isSoftwareGl ? 0.32 : 0.36,
    depthWrite: false,
  });
  const emissiveWindowsMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c2,
    emissive: 0xffc857,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  // ==========================
  // ISLAND TERRAIN & SPARKLING GOLD-COIN OCEAN
  // ==========================
  // Surrounding shimmering Gold-Coin Ocean (Board 3 reference!)
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.goldCoinSea,
    metalness: 0.78,
    roughness: 0.24,
  });
  const oceanMesh = new THREE.Mesh(new THREE.CircleGeometry(3400, 72), oceanMat);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = -1.2;
  group.add(oceanMesh);

  // Main Money-Covered Mega-Empire Island Ground (1,400m diameter tiled $100 bills terrain!)
  const islandTex = textures.dollarStackTop.clone();
  islandTex.needsUpdate = true;
  islandTex.repeat.set(165, 165);
  const islandGround = new THREE.Mesh(
    new THREE.CylinderGeometry(ISLAND_RADIUS, ISLAND_RADIUS + 36, 2.4, 96),
    new THREE.MeshStandardMaterial({
      color: 0xdce8d5,
      map: islandTex,
      roughness: 0.82,
      metalness: 0.04,
    })
  );
  islandGround.position.y = -1.2;
  islandGround.receiveShadow = true;
  group.add(islandGround);

  // Golden Island Seawall Rim
  const seawallRim = new THREE.Mesh(
    new THREE.TorusGeometry(ISLAND_RADIUS, 1.35, 10, 88),
    brushedGoldMat
  );
  seawallRim.rotation.x = Math.PI / 2;
  seawallRim.position.y = 0.08;
  group.add(seawallRim);

  // ==========================
  // DOLLAR-PAVED ROAD NETWORK CONNECTING ALL 7 ZONES
  // ==========================
  function addDollarRoad(x: number, z: number, width: number, length: number, rotY = 0) {
    const roadTex = textures.dollarRoad.clone();
    roadTex.needsUpdate = true;
    roadTex.repeat.set(1, Math.max(1, Math.round(length / 16)));
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(width, length),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: roadTex,
        roughness: 0.62,
        metalness: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = rotY;
    road.position.set(x, 0.05, z);
    road.receiveShadow = true;
    group.add(road);
  }

  // Grand North-South Boulevard (Palace Forecourt -> Golden Harbor Pier)
  addDollarRoad(0, 96, 16, 155, 0);
  // East-West Cross Highway (Showroom -> Palace Plaza -> Dollar Canyon -> Jet Runway)
  addDollarRoad(20, 78, 16, 200, Math.PI / 2);
  // West Road to Money Waterfall & Dollar Forest
  addDollarRoad(-48, 8, 13, 108, Math.PI * 0.36);
  // East Road to Floating Dollar Sky-Bridge entry
  addDollarRoad(36, 18, 13, 74, Math.PI * 0.56);

  // Palace Grand Forecourt Luxury Cobblestone Plaza & Gold-Inlaid VIP Driveway (matching Board 1 & 3!)
  const cobblePlazaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.royalCobblestone,
    bumpMap: textures.marbleBump,
    bumpScale: 0.04,
    roughness: 0.72,
    metalness: 0.08,
  });
  const plazaDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(34, 35, 0.14, 48),
    cobblePlazaMat
  );
  plazaDisc.position.set(0, 0.03, 18);
  plazaDisc.receiveShadow = true;
  group.add(plazaDisc);

  const plazaGoldRing = new THREE.Mesh(
    new THREE.RingGeometry(32.5, 34.4, 48),
    goldMat
  );
  plazaGoldRing.rotation.x = -Math.PI / 2;
  plazaGoldRing.position.set(0, 0.11, 18);
  group.add(plazaGoldRing);

  // =========================================================================
  // ZONE 1: THE GRAND GOLD & CASH PALACE (EXTERIOR + ENTERABLE MARBLE FOYER)
  // =========================================================================
  const palaceGroup = new THREE.Group();
  palaceGroup.position.set(0, 0, 0);
  group.add(palaceGroup);

  // Raised Palace Marble Foundation Floor (Y = 1.2m)
  const palaceFloor = new THREE.Mesh(new THREE.BoxGeometry(56, 1.2, 46), marbleMat);
  palaceFloor.position.set(0, 0.6, -35);
  palaceFloor.receiveShadow = true;
  palaceGroup.add(palaceFloor);

  // Grand Front Staircase (walkable/smoothly elevated from z=-4 to z=-14) with 24K Gold Carpet Rods
  for (let s = 0; s < 6; s++) {
    const stepY = 0.11 + s * 0.2;
    const stepZ = -5.2 - s * 1.55;
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(19 - s * 0.6, 0.22, 1.8),
      marbleMat
    );
    step.position.set(0, stepY, stepZ);
    step.receiveShadow = true;
    palaceGroup.add(step);

    // Subtle 24K gold stair carpet trim rod on each riser
    const stairRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 6.7, 8),
      goldMat
    );
    stairRod.rotation.z = Math.PI / 2;
    stairRod.position.set(0, stepY + 0.12, stepZ + 0.78);
    palaceGroup.add(stairRod);
  }
  // Golden-Trimmed Crimson Royal Carpet running up the stairs into the Palace foyer
  const palaceCarpet = new THREE.Mesh(
    new THREE.BoxGeometry(6.5, 0.04, 46),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.72 })
  );
  palaceCarpet.position.set(0, 1.23, -34);
  palaceGroup.add(palaceCarpet);
  [-3.28, 3.28].forEach((bx) => {
    const carpetGoldEdge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 46), brushedGoldMat);
    carpetGoldEdge.position.set(bx, 1.232, -34);
    palaceGroup.add(carpetGoldEdge);
  });

  // Baroque White Marble Facade Walls (Wide open central entrance x in [-6.8, 6.8]!)
  const frontLeftWall = new THREE.Mesh(new THREE.BoxGeometry(21, 18, 2.2), marbleMat);
  frontLeftWall.position.set(-17.3, 10.2, -14.8);
  frontLeftWall.castShadow = true;
  const frontRightWall = frontLeftWall.clone();
  frontRightWall.position.x = 17.3;

  // Grand Arch Header above entrance portal
  const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(14.5, 8.2, 2.4), marbleMat);
  frontHeader.position.set(0, 15.1, -14.8);
  frontHeader.castShadow = true;

  // Sculpted Marble Facade Columns with Gold Plinth Bases & Corinthian Gold Capitals
  [-7.4, 7.4, -16, 16, -24, 24].forEach((cx) => {
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.9, 2.3), goldMat);
    basePlinth.position.set(cx, 1.65, -13.1);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.94, 16.2, 16), marbleMat);
    col.position.set(cx, 10.1, -13.1);
    col.castShadow = true;
    const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.12, 8, 18), goldMat);
    neckRing.rotation.x = Math.PI / 2;
    neckRing.position.set(cx, 17.85, -13.1);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.85, 2.35), goldMat);
    cap.position.set(cx, 18.4, -13.1);
    palaceGroup.add(basePlinth, col, neckRing, cap);
  });

  // =========================================================================
  // GRAND LUXURY PALACE ENTRANCE PORTAL & ANIMATED DOUBLE DOORS (Board 1 & 2!)
  // =========================================================================
  const ebonyDoorMat = new THREE.MeshPhysicalMaterial({
    color: 0x261a14,
    roughness: 0.3,
    metalness: 0.08,
    clearcoat: 0.58,
    clearcoatRoughness: 0.22,
  });
  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x1e1916,
    metalness: 0.78,
    roughness: 0.3,
  });
  const portalGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffefc8,
    emissive: 0xffb84d,
    emissiveIntensity: 0.58,
    roughness: 0.16,
    metalness: 0.18,
  });

  const portalGroup = new THREE.Group();
  palaceGroup.add(portalGroup);

  // Polished 24K Gold Threshold Sill Plate across entrance landing
  const thresholdPlate = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.08, 1.6), brushedGoldMat);
  thresholdPlate.position.set(0, 1.24, -14.3);
  portalGroup.add(thresholdPlate);

  // Heavy Dark-Bronze & 24K Gold Portal Jambs, Inner Mullion Pillars & Transom Beam
  [-6.65, 6.65].forEach((jx) => {
    const outerJamb = new THREE.Mesh(new THREE.BoxGeometry(0.52, 9.95, 1.45), darkBronzeMat);
    outerJamb.position.set(jx, 6.18, -14.3);
    const jambGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 9.95, 1.56), goldMat);
    jambGoldTrim.position.set(jx + (jx < 0 ? 0.28 : -0.28), 6.18, -14.26);
    portalGroup.add(outerJamb, jambGoldTrim);
  });

  // Inner Door Frame Pillars separating central 9.0m Double Doors from flanking Glass Sidelights
  [-4.54, 4.54].forEach((px) => {
    const innerPost = new THREE.Mesh(new THREE.BoxGeometry(0.32, 9.9, 0.72), darkBronzeMat);
    innerPost.position.set(px, 6.15, -14.32);
    const innerGoldEdge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 9.9, 0.78), brushedGoldMat);
    innerGoldEdge.position.set(px, 6.15, -14.32);
    portalGroup.add(innerPost, innerGoldEdge);
  });

  // Main Horizontal Transom Header Beam (separating doors at y=7.48 from illuminated glass transom above)
  const transomBeam = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.42, 0.95), darkBronzeMat);
  transomBeam.position.set(0, 7.55, -14.3);
  const transomGoldBand = new THREE.Mesh(new THREE.BoxGeometry(13.9, 0.14, 1.04), goldMat);
  transomGoldBand.position.set(0, 7.55, -14.28);
  portalGroup.add(transomBeam, transomGoldBand);

  // Top Portal Entablature Cornice Beam & Baroque 24K Gold Royal Crown Pediment
  const portalCornice = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.65, 1.85), marbleMat);
  portalCornice.position.set(0, 11.25, -14.0);
  const corniceGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.28, 1.98), goldMat);
  corniceGoldTrim.position.set(0, 11.62, -13.95);
  const corniceLowerTrim = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.16, 1.72), brushedGoldMat);
  corniceLowerTrim.position.set(0, 10.92, -14.02);
  portalGroup.add(portalCornice, corniceGoldTrim, corniceLowerTrim);

  // Ornate Semicircular Baroque Sunburst Arch & Central Royal Shield Crest on Facade Header!
  const pedimentArch = new THREE.Mesh(
    new THREE.TorusGeometry(4.2, 0.24, 10, 28, Math.PI),
    goldMat
  );
  pedimentArch.position.set(0, 11.72, -13.52);
  portalGroup.add(pedimentArch);

  const pedimentInnerArch = new THREE.Mesh(
    new THREE.TorusGeometry(3.55, 0.12, 8, 24, Math.PI),
    brushedGoldMat
  );
  pedimentInnerArch.position.set(0, 11.72, -13.54);
  portalGroup.add(pedimentInnerArch);

  // Central Royal Golden Medallion Crest with Sunburst Rays
  const crestShield = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.28, 20), goldMat);
  crestShield.rotation.x = Math.PI / 2;
  crestShield.position.set(0, 13.05, -13.52);
  const crestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), brushedGoldMat);
  crestGem.scale.set(1, 1.25, 0.55);
  crestGem.position.set(0, 13.05, -13.32);
  portalGroup.add(crestShield, crestGem);

  for (let ri = 0; ri < 7; ri++) {
    const ang = (ri / 6) * Math.PI;
    const ray = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.85, 0.14), brushedGoldMat);
    ray.position.set(Math.cos(ang) * 2.25, 11.82 + Math.sin(ang) * 2.25, -13.56);
    ray.rotation.z = ang - Math.PI / 2;
    portalGroup.add(ray);
  }

  // Tall Illuminated Multi-Pane Architectural Glass Transom Wall above Double Doors (y = 7.75 .. 10.85)
  const transomGlass = new THREE.Mesh(new THREE.BoxGeometry(12.9, 3.1, 0.14), portalGlassMat);
  transomGlass.position.set(0, 9.3, -14.34);
  portalGroup.add(transomGlass);

  // Crisp Dark-Bronze Vertical & Horizontal Transom Mullion Grid (exact modern-palace luxury glass look!)
  [-2.25, 0, 2.25].forEach((mx) => {
    const vMullion = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.15, 0.26), darkBronzeMat);
    vMullion.position.set(mx, 9.3, -14.32);
    portalGroup.add(vMullion);
  });
  const hTransomBar = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.14, 0.26), darkBronzeMat);
  hTransomBar.position.set(0, 9.3, -14.32);
  portalGroup.add(hTransomBar);

  // Flanking Floor-to-Ceiling Illuminated Glass Sidelights (x in [-6.45, -4.65] & [4.65, 6.45])
  [-5.58, 5.58].forEach((sx) => {
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.78, 6.1, 0.14), portalGlassMat);
    sideGlass.position.set(sx, 4.35, -14.34);
    portalGroup.add(sideGlass);
    [2.75, 4.35, 5.95].forEach((by) => {
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.12, 0.24), darkBronzeMat);
      hBar.position.set(sx, by, -14.32);
      portalGroup.add(hBar);
    });
    // Bottom mahogany kick-panel under each sidelight
    const sideBase = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.95, 0.28), ebonyDoorMat);
    sideBase.position.set(sx, 1.72, -14.32);
    portalGroup.add(sideBase);
  });

  // Pair of Glowing Luxury Architectural Wall Lantern Sconces flanking the Portal!
  [-6.25, 6.25].forEach((lx) => {
    const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, 0.14), brushedGoldMat);
    backplate.position.set(lx, 5.0, -13.52);
    const lanternFrame = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.05, 0.54), darkBronzeMat);
    lanternFrame.position.set(lx, 5.05, -13.15);
    const lanternGlass = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.86, 0.42), portalGlassMat);
    lanternGlass.position.set(lx, 5.05, -13.15);
    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.42, 4), goldMat);
    lanternCap.rotation.y = Math.PI / 4;
    lanternCap.position.set(lx, 5.78, -13.15);
    const lanternFinial = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), goldMat);
    lanternFinial.position.set(lx, 6.04, -13.15);
    portalGroup.add(backplate, lanternFrame, lanternGlass, lanternCap, lanternFinial);
  });

  // =========================================================================
  // MONUMENTAL ANIMATED DOUBLE-LEAF SMOKED-EBONY & 24K GOLD MANSION DOORS!
  // (Closed heroically from courtyard/Title Screen; smoothly swing wide inward as Sheru walks up!)
  // =========================================================================
  function buildPalaceDoorLeaf(side: -1 | 1): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(side * 4.44, 1.24, -14.32);

    const leafW = 4.4;
    const leafH = 6.14;
    const leafD = 0.26;
    // Door extends inward from pivot toward center x=0 (left leaf: +X, right leaf: -X)
    const dir = -side;
    const cx = dir * (leafW * 0.5);

    // Main Smoked-Ebony / Espresso-Mahogany Sculpted Door Slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, leafD), ebonyDoorMat);
    slab.position.set(cx, leafH * 0.5, 0);
    slab.castShadow = true;
    slab.receiveShadow = true;
    pivot.add(slab);

    // Brushed 24K Gold Perimeter Frame Molding & Bottom Brass Kickplate (both front & back!)
    const kickplate = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.14, 0.42, leafD + 0.04), brushedGoldMat);
    kickplate.position.set(cx, 0.24, 0);
    pivot.add(kickplate);

    // Vertical Gold Meeting-Edge Astragal Trim
    const centerStrip = new THREE.Mesh(new THREE.BoxGeometry(0.11, leafH, leafD + 0.05), goldMat);
    centerStrip.position.set(dir * (leafW - 0.05), leafH * 0.5, 0);
    pivot.add(centerStrip);

    // Heavy Sculpted Gold Barrel Hinges along outer pivot edge
    [1.1, 3.1, 5.1].forEach((hy) => {
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.34, 8), goldMat);
      hinge.position.set(dir * 0.04, hy, leafD * 0.52);
      pivot.add(hinge);
    });

    // Architectural Coffered Panels, Gold Inlay Moldings, Frosted-Amber Window & Tall Luxury Pull Handles on BOTH faces!
    [-1, 1].forEach((faceZ) => {
      const zOut = faceZ * (leafD * 0.5 + 0.02);

      // Lower Coffered Raised Panel + 24K Gold Border Frame
      const lowerGoldRim = new THREE.Mesh(new THREE.BoxGeometry(2.95, 1.75, 0.04), goldMat);
      lowerGoldRim.position.set(cx, 1.55, zOut);
      const lowerPanel = new THREE.Mesh(new THREE.BoxGeometry(2.68, 1.48, 0.065), ebonyDoorMat);
      lowerPanel.position.set(cx, 1.55, zOut + faceZ * 0.015);
      pivot.add(lowerGoldRim, lowerPanel);

      // Middle Ornate Medallion Coffered Panel + Gold Trim
      const midGoldRim = new THREE.Mesh(new THREE.BoxGeometry(2.95, 1.12, 0.04), brushedGoldMat);
      midGoldRim.position.set(cx, 3.22, zOut);
      const midPanel = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.88, 0.065), ebonyDoorMat);
      midPanel.position.set(cx, 3.22, zOut + faceZ * 0.015);
      pivot.add(midGoldRim, midPanel);

      // Upper Glowing Frosted-Amber Glass Insert with 24K Gold Mullion Grille!
      const upperGoldRim = new THREE.Mesh(new THREE.BoxGeometry(2.98, 1.82, 0.045), goldMat);
      upperGoldRim.position.set(cx, 4.92, zOut);
      const upperGlass = new THREE.Mesh(new THREE.BoxGeometry(2.68, 1.54, 0.055), portalGlassMat);
      upperGlass.position.set(cx, 4.92, zOut + faceZ * 0.012);
      const vGrille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.56, 0.08), goldMat);
      vGrille.position.set(cx, 4.92, zOut + faceZ * 0.028);
      const hGrille = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.08, 0.08), goldMat);
      hGrille.position.set(cx, 4.92, zOut + faceZ * 0.028);
      pivot.add(upperGoldRim, upperGlass, vGrille, hGrille);

      // Signature Extra-Tall Vertical Brushed 24K Gold Luxury Pull Handle (exact sheru_bhai_2 & 4 mansion door style!)
      const handleX = dir * (leafW - 0.56);
      const handleBackplate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.45, 0.03), brushedGoldMat);
      handleBackplate.position.set(handleX, 2.75, zOut);
      const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 2.15, 10), goldMat);
      handleBar.position.set(handleX, 2.75, zOut + faceZ * 0.16);
      const topPost = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.18, 8), goldMat);
      topPost.rotation.x = Math.PI / 2;
      topPost.position.set(handleX, 3.62, zOut + faceZ * 0.08);
      const botPost = topPost.clone();
      botPost.position.y = 1.88;
      pivot.add(handleBackplate, handleBar, topPost, botPost);
    });

    return pivot;
  }

  const palaceLeftDoorPivot = buildPalaceDoorLeaf(-1);
  const palaceRightDoorPivot = buildPalaceDoorLeaf(1);
  palaceGroup.add(palaceLeftDoorPivot, palaceRightDoorPivot);

  // Glowing Arched Baroque Windows on Palace Facade
  [-19, -12, 12, 19].forEach((wx) => {
    [6.5, 13.5].forEach((wy) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.4, 0.4), emissiveWindowsMat);
      win.position.set(wx, wy, -13.6);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.7, 4.9, 0.25), goldMat);
      frame.position.set(wx, wy, -13.7);
      palaceGroup.add(win, frame);
    });
  });

  // Palace Side Walls, Rear Wall (leaving central opening for Gold Vault Door), & Roof
  const sideLeftWall = new THREE.Mesh(new THREE.BoxGeometry(2.2, 18, 43), marbleMat);
  sideLeftWall.position.set(-27, 10.2, -35.5);
  const sideRightWall = sideLeftWall.clone();
  sideRightWall.position.x = 27;

  const rearLeftWall = new THREE.Mesh(new THREE.BoxGeometry(21.5, 18, 2.4), marbleMat);
  rearLeftWall.position.set(-16.5, 10.2, -56);
  const rearRightWall = rearLeftWall.clone();
  rearRightWall.position.x = 16.5;
  const rearHeader = new THREE.Mesh(new THREE.BoxGeometry(12.5, 8.5, 2.6), marbleMat);
  rearHeader.position.set(0, 15.0, -56);

  const palaceRoof = new THREE.Mesh(new THREE.BoxGeometry(58, 1.4, 46), marbleMat);
  palaceRoof.position.set(0, 19.6, -35);

  // Gleaming 24K Gold Baroque Domes on Palace Roof (Board 2 Cash-Covered Gold Palace!)
  const mainDome = new THREE.Mesh(
    new THREE.SphereGeometry(10.5, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.55),
    goldMat
  );
  mainDome.position.set(0, 20.2, -32);
  const mainSpire = new THREE.Mesh(new THREE.ConeGeometry(0.9, 6.5, 12), goldMat);
  mainSpire.position.set(0, 32.5, -32);

  [-20, 20].forEach((dx) => {
    const sideDome = new THREE.Mesh(
      new THREE.SphereGeometry(6.2, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      goldMat
    );
    sideDome.position.set(dx, 20.2, -22);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.55, 4.2, 10), goldMat);
    spire.position.set(dx, 27.6, -22);
    palaceGroup.add(sideDome, spire);
  });

  // Ornate Golden Roof Balustrade Trim
  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(59, 0.9, 1.2), goldMat);
  roofTrim.position.set(0, 20.4, -12.6);

  palaceGroup.add(
    frontLeftWall,
    frontRightWall,
    frontHeader,
    sideLeftWall,
    sideRightWall,
    rearLeftWall,
    rearRightWall,
    rearHeader,
    palaceRoof,
    mainDome,
    mainSpire,
    roofTrim
  );

  // Palace Interior: Crystal Chandeliers + Grand Double Staircase
  [-26, -42].forEach((cz) => {
    const chandGroup = new THREE.Group();
    chandGroup.position.set(0, 15.5, cz);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 4, 8), goldMat);
    stem.position.y = 2;
    const tier1 = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.16, 8, 24), goldMat);
    tier1.rotation.x = Math.PI / 2;
    const tier2 = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.14, 8, 20), goldMat);
    tier2.rotation.x = Math.PI / 2;
    tier2.position.y = -1.2;
    const crystalCore = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 1), emissiveWindowsMat);
    crystalCore.position.y = -0.7;
    chandGroup.add(stem, tier1, tier2, crystalCore);
    palaceGroup.add(chandGroup);
  });

  // =========================================================================
  // ZONE 2: COLOSSAL SHERU BHAI TRILLION-DOLLAR RESERVE (116m x 136m x 44m, 8-STORY CASH CATHEDRAL!)
  // =========================================================================
  const sheruReserve = buildSheruReserve(textures, {
    goldMat,
    brushedGoldMat,
    vaultMarbleMat,
    steelRackMat,
    dollarStackMat,
    dollarSingleSideMat,
    dollarBillMat,
    emissiveWindowsMat,
  });
  group.add(sheruReserve.group);
  const { vaultDoorPivot, vaultPedestalRing } = sheruReserve;

  // =========================================================================
  // INSTANCED CASH STACKS: PALACE EXTERIOR MOUNDS + FOYER FLOOD + VAULT PALLETS + CANYON WALLS
  // =========================================================================
  const cashStackPositions: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }> = [];

  // A. Palace Exterior Cascading Cash Piles flanking grand stairs (Board 2 Cash-Covered Gold Palace!)
  for (let side of [-1, 1]) {
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5; col++) {
        const h = 1.4 + (4 - row) * 0.85 + ((col * 7 + row * 3) % 3) * 0.55;
        cashStackPositions.push({
          x: side * (10.5 + col * 3.1),
          y: h * 0.5,
          z: -11.5 + row * 2.5,
          sx: 2.8,
          sy: h,
          sz: 2.1,
          ry: ((row + col) % 2) * 0.08 * side,
        });
      }
    }
  }

  // B. Mansion Interior Foyer Flooded Wall-to-Wall with Knee-High $100 Stacks (leaving central & side walkways!)
  for (let z = -19; z >= -51; z -= 3.2) {
    for (let x = -23; x <= 23; x += 3.2) {
      // Clear 8m central marble carpet walkway & side aisles
      if (Math.abs(x) < 4.6) continue;
      if (Math.abs(z + 35) < 2.6) continue;
      const h = 1.05 + ((Math.abs(x * 3 + z * 5) % 4) * 0.25);
      cashStackPositions.push({
        x,
        y: 1.2 + h * 0.5,
        z,
        sx: 2.75,
        sy: h,
        sz: 2.35,
        ry: 0,
      });
    }
  }

  // (Vault cash pallets are now built inside the dedicated Colossal Sheru Bhai Reserve module!)

  // D. Dollar Canyon Highway Towering Cash Pallet Cliffs (Board 2 Dollar Canyon!)
  for (let x = 62; x <= 118; x += 7.5) {
    for (let side of [-1, 1]) {
      const zBase = side === -1 ? 56 : 108;
      const h = 16 + ((x * 13) % 10);
      cashStackPositions.push({
        x,
        y: h * 0.5,
        z: zBase,
        sx: 7.2,
        sy: h,
        sz: 12,
        ry: 0,
      });
      // Stepped inner cash ledges
      cashStackPositions.push({
        x,
        y: 4.2,
        z: zBase - side * 7.2,
        sx: 6.4,
        sy: 8.4,
        sz: 4.5,
        ry: 0,
      });
    }
  }

  // E. Mega Supercar Warehouse towering cash walls (Zone 5 south wing)
  for (let z = 104; z <= 136; z += 4.8) {
    cashStackPositions.push({
      x: -105.5,
      y: 5.5,
      z,
      sx: 5.2,
      sy: 11,
      sz: 4.3,
      ry: 0,
    });
  }

  const stackGeo = new THREE.BoxGeometry(1, 1, 1);
  const instancedStacks = new THREE.InstancedMesh(stackGeo, dollarStackMat, cashStackPositions.length);
  instancedStacks.receiveShadow = true;
  instancedStacks.castShadow = false;
  cashStackPositions.forEach((item, idx) => {
    _dummy.position.set(item.x, item.y, item.z);
    _dummy.rotation.set(0, item.ry, 0);
    _dummy.scale.set(item.sx, item.sy, item.sz);
    _dummy.updateMatrix();
    instancedStacks.setMatrixAt(idx, _dummy.matrix);
  });
  instancedStacks.instanceMatrix.needsUpdate = true;
  instancedStacks.computeBoundingSphere();
  group.add(instancedStacks);

  // =========================================================================
  // ZONE 3: ROARING MONEY WATERFALL ("MONEY KA JHARNA") & DOLLAR FOREST (85+ TREES)
  // =========================================================================
  const waterfallGroup = new THREE.Group();
  group.add(waterfallGroup);

  // Sculpted Cliff & Gold-Rimmed Upper Waterfall Ledge
  const cliffCore = new THREE.Mesh(new THREE.BoxGeometry(28, 32, 30), dollarStackMat);
  cliffCore.position.set(-134, 16, -54);
  cliffCore.castShadow = true;
  waterfallGroup.add(cliffCore);

  const upperGoldLip = new THREE.Mesh(new THREE.BoxGeometry(18, 1.8, 12), goldMat);
  upperGoldLip.position.set(-121, 29.5, -48);
  waterfallGroup.add(upperGoldLip);

  // Shimmering Turquoise-and-Gold Splash Pool
  const splashPool = new THREE.Mesh(
    new THREE.CylinderGeometry(20, 21, 0.35, 36),
    new THREE.MeshPhysicalMaterial({
      color: 0x22d3ee,
      emissive: 0x0e7490,
      emissiveIntensity: 0.35,
      roughness: 0.1,
      metalness: 0.3,
      clearcoat: 1.0,
    })
  );
  splashPool.position.set(-112, 0.14, -36);
  waterfallGroup.add(splashPool);

  const poolGoldRim = new THREE.Mesh(new THREE.TorusGeometry(20.4, 0.65, 10, 40), goldMat);
  poolGoldRim.rotation.x = Math.PI / 2;
  poolGoldRim.position.set(-112, 0.38, -36);
  waterfallGroup.add(poolGoldRim);

  // 340 Instanced Cascading $100 Bills pouring down the Money Waterfall!
  const waterfallCount = 340;
  const wfBillGeo = new THREE.PlaneGeometry(1.45, 0.72);
  const waterfallBillsMesh = new THREE.InstancedMesh(wfBillGeo, dollarBillMat, waterfallCount);
  waterfallBillsMesh.frustumCulled = false;
  const waterfallBillData: WorldHandles['waterfallBillData'] = [];
  for (let i = 0; i < waterfallCount; i++) {
    const spread = ((i * 37) % 100) / 100;
    waterfallBillData.push({
      x: -120 + (spread - 0.5) * 14 + Math.sin(i) * 2.2,
      y: 1 + ((i * 19.7) % 28.5),
      z: -44 + (spread * 8) + Math.cos(i) * 2.5,
      vy: 7.5 + (i % 5) * 1.4,
      phase: i * 0.41,
      rotSpeed: 1.6 + (i % 4) * 0.7,
    });
  }
  waterfallGroup.add(waterfallBillsMesh);

  // UPGRADED TREE OF MONEY FOREST & CONTINUOUS FALLING $100 DOLLAR BILLS (Exact Board 2 reference!)
  const moneyTreeForest = buildMoneyTreeForest(textures, goldMat);
  group.add(moneyTreeForest.group);

  // =========================================================================
  // ZONE 4: FLOATING DOLLAR SKY-BRIDGE & FLOATING GOLDEN SKY-PLATFORM (Board 2!)
  // =========================================================================
  const skyBridgeGroup = new THREE.Group();
  group.add(skyBridgeGroup);

  const slabGeo = new THREE.BoxGeometry(12.6, 1.8, 4.6);
  const railGeo = new THREE.BoxGeometry(0.42, 1.1, 4.6);

  SKY_BRIDGE_SAMPLES.forEach((s, idx) => {
    const yaw = Math.atan2(s.tx, s.tz);
    const next = SKY_BRIDGE_SAMPLES[Math.min(SKY_BRIDGE_SAMPLES.length - 1, idx + 1)];
    const horiz = Math.hypot(next.x - s.x, next.z - s.z) || 1;
    const pitch = -Math.atan2(next.y - s.y, horiz);

    const slabGroup = new THREE.Group();
    slabGroup.position.set(s.x, s.y - 0.9, s.z);
    slabGroup.rotation.order = 'YXZ';
    slabGroup.rotation.y = yaw;
    slabGroup.rotation.x = pitch;

    const slab = new THREE.Mesh(slabGeo, dollarStackMat);
    slab.receiveShadow = true;
    slabGroup.add(slab);

    // Golden Guardrails along both edges
    [-6.1, 6.1].forEach((rx) => {
      const rail = new THREE.Mesh(railGeo, goldMat);
      rail.position.set(rx, 1.35, 0);
      slabGroup.add(rail);
    });

    // Stunt Boost Pad glowing gold chevron every 8 slabs
    if (idx > 4 && idx % 8 === 0) {
      const boostPad = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 2.2),
        new THREE.MeshBasicMaterial({ color: 0xffd54f, side: THREE.DoubleSide })
      );
      boostPad.rotation.x = -Math.PI / 2;
      boostPad.position.set(0, 0.95, 0);
      slabGroup.add(boostPad);
    }

    skyBridgeGroup.add(slabGroup);
  });

  // Floating Golden Sky-Platform at Y = 36m
  const skyPlat = new THREE.Mesh(
    new THREE.CylinderGeometry(SKY_PLATFORM_CENTER.radius, SKY_PLATFORM_CENTER.radius * 0.72, 3.2, 32),
    goldMat
  );
  skyPlat.position.set(SKY_PLATFORM_CENTER.x, SKY_PLATFORM_CENTER.y - 1.6, SKY_PLATFORM_CENTER.z);
  skyPlat.receiveShadow = true;
  skyBridgeGroup.add(skyPlat);

  const skyPlatTop = new THREE.Mesh(
    new THREE.CylinderGeometry(SKY_PLATFORM_CENTER.radius - 1.4, SKY_PLATFORM_CENTER.radius - 1.4, 0.2, 32),
    marbleMat
  );
  skyPlatTop.position.set(SKY_PLATFORM_CENTER.x, SKY_PLATFORM_CENTER.y - 0.05, SKY_PLATFORM_CENTER.z);
  skyBridgeGroup.add(skyPlatTop);

  // Monumental Golden Lion Archway Crown on Sky-Platform
  const skyArch = new THREE.Mesh(new THREE.TorusGeometry(10, 0.75, 10, 32, Math.PI), goldMat);
  skyArch.position.set(SKY_PLATFORM_CENTER.x, SKY_PLATFORM_CENTER.y, SKY_PLATFORM_CENTER.z - 8);
  skyBridgeGroup.add(skyArch);

  // =========================================================================
  // ZONE 5: ULTRA-LUXURY SUPERCAR SHOWROOM & MEGA CASH WAREHOUSE (Board 3!)
  // =========================================================================
  const showroomGroup = new THREE.Group();
  group.add(showroomGroup);

  const showFloor = new THREE.Mesh(new THREE.BoxGeometry(46, 0.3, 86), marbleMat);
  showFloor.position.set(-87, 0.15, 99);
  showFloor.receiveShadow = true;
  showroomGroup.add(showFloor);

  // Glass-and-Gold Showroom Pavilion Roof & Columns
  const showRoof = new THREE.Mesh(new THREE.BoxGeometry(48, 1.2, 42), marbleMat);
  showRoof.position.set(-87, 13.5, 77);
  const showRoofTrim = new THREE.Mesh(new THREE.BoxGeometry(49, 0.8, 43), goldMat);
  showRoofTrim.position.set(-87, 14.3, 77);
  showroomGroup.add(showRoof, showRoofTrim);

  // Glass facade panels (leaving wide open entrance facing +X at z in [68, 88])
  const glassBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 12.5, 40), glassWallMat);
  glassBack.position.set(-109.5, 6.7, 77);
  const glassNorth = new THREE.Mesh(new THREE.BoxGeometry(44, 12.5, 0.4), glassWallMat);
  glassNorth.position.set(-87, 6.7, 56.5);
  showroomGroup.add(glassBack, glassNorth);

  // Connected Mega Supercar & Cash Warehouse Roof (south wing)
  const warehouseRoof = new THREE.Mesh(new THREE.BoxGeometry(48, 1.2, 44), steelRackMat);
  warehouseRoof.position.set(-87, 13.5, 120);
  const warehouseBack = new THREE.Mesh(new THREE.BoxGeometry(46, 13, 1.2), steelRackMat);
  warehouseBack.position.set(-87, 6.8, 141.5);
  showroomGroup.add(warehouseRoof, warehouseBack);

  // 3 Rotating Spotlight Turntables inside the Supercar Showroom displaying glossy real supercars!
  const showroomTurntables: THREE.Group[] = [];
  const displayCars: Array<{ type: 'bugatti' | 'supra' | 'veneno'; x: number; z: number }> = [
    { type: 'bugatti', x: -84, z: 68 },
    { type: 'veneno', x: -94, z: 79 },
    { type: 'supra', x: -84, z: 90 },
  ];
  displayCars.forEach((dc) => {
    const ttGroup = new THREE.Group();
    ttGroup.position.set(dc.x, 0.32, dc.z);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 0.25, 24), vaultMarbleMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.12, 8, 28), goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.14;
    const car = createVehicleRig(dc.type, textures.contactShadow);
    car.root.position.y = 0.14;
    ttGroup.add(disc, ring, car.root);
    showroomGroup.add(ttGroup);
    showroomTurntables.push(ttGroup);
  });

  // Parked Warehouse Display Supercars alongside towering cash pallet walls
  const warehouseTypes: Array<'cullinan' | 'mustang_gt' | 'classic_mustang'> = [
    'cullinan',
    'mustang_gt',
    'classic_mustang',
  ];
  warehouseTypes.forEach((wt, i) => {
    const c = createVehicleRig(wt, textures.contactShadow);
    c.root.position.set(-84, 0.3, 108 + i * 11);
    c.root.rotation.y = Math.PI * 0.5;
    showroomGroup.add(c.root);
  });

  // =========================================================================
  // ZONE 6: PRIVATE JET RUNWAY TARMAC, RED CARPET & ANIMATED NPC CARGO PLANE
  // =========================================================================
  const runwayGroup = new THREE.Group();
  group.add(runwayGroup);

  const tarmacTex = textures.runwayTarmac.clone();
  tarmacTex.needsUpdate = true;
  tarmacTex.repeat.set(1, 7);
  const tarmac = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 155),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tarmacTex,
      roughness: 0.78,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  tarmac.rotation.x = -Math.PI / 2;
  tarmac.position.set(168, 0.07, 88);
  tarmac.receiveShadow = true;
  runwayGroup.add(tarmac);

  // Illuminated Runway Edge Beacon Lights
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffd54f });
  for (let z = 18; z <= 156; z += 14) {
    [-18, 18].forEach((ox) => {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.32, 0.7, 8), beaconMat);
      lamp.position.set(168 + ox, 0.35, z);
      runwayGroup.add(lamp);
    });
  }

  // VIP Red Carpet Boarding Strip next to Sheru's Private Jet
  const redCarpet = new THREE.Mesh(
    new THREE.BoxGeometry(12, 0.06, 3.6),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.75 })
  );
  redCarpet.position.set(159, 0.1, 95);
  runwayGroup.add(redCarpet);

  // Upgraded Ultra-Luxury Sky-Circling "SHERU AIR ONE" Gulfstream G700 Private Jet + Contrails!
  const skyJet = buildSkyPrivateJet(textures, goldMat, brushedGoldMat);
  group.add(skyJet.root);
  const cargoPlaneGroup = skyJet.jetGroup;

  // =========================================================================
  // ZONE 7: GOLDEN COIN HARBOR PIER & COLOSSAL SOLID-GOLD CARGO SHIP (Board 3!)
  // =========================================================================
  const harborGroup = new THREE.Group();
  group.add(harborGroup);

  const pierTex = textures.dollarRoad.clone();
  pierTex.needsUpdate = true;
  pierTex.repeat.set(1, 5);
  const pierDeck = new THREE.Mesh(
    new THREE.BoxGeometry(22, 1.6, 86),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: pierTex, roughness: 0.6 })
  );
  pierDeck.position.set(0, -0.2, 182);
  pierDeck.receiveShadow = true;
  harborGroup.add(pierDeck);

  // Gold Harbor Bollards lining the pier
  for (let z = 148; z <= 220; z += 12) {
    [-10, 10].forEach((bx) => {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.35, 10), goldMat);
      bollard.position.set(bx, 1.25, z);
      harborGroup.add(bollard);
    });
  }

  // Colossal Solid-Gold Cargo Ship stacked with gleaming golden bullion containers!
  const cargoShipGroup = new THREE.Group();
  cargoShipGroup.position.set(34, 0.8, 214);
  harborGroup.add(cargoShipGroup);

  const hullMain = new THREE.Mesh(new THREE.BoxGeometry(19, 9.5, 56), goldMat);
  hullMain.position.y = 2.6;
  hullMain.castShadow = true;
  cargoShipGroup.add(hullMain);

  const hullBow = new THREE.Mesh(new THREE.ConeGeometry(13.5, 18, 4), goldMat);
  hullBow.rotation.x = Math.PI / 2;
  hullBow.rotation.y = Math.PI / 4;
  hullBow.scale.set(1, 0.5, 1);
  hullBow.position.set(0, 3.2, 36);
  cargoShipGroup.add(hullBow);

  // Ship Bridge Superstructure
  const bridgeTower = new THREE.Mesh(new THREE.BoxGeometry(15, 14, 10), brushedGoldMat);
  bridgeTower.position.set(0, 14, -19);
  const bridgeWindows = new THREE.Mesh(new THREE.BoxGeometry(15.4, 2.2, 2.5), emissiveWindowsMat);
  bridgeWindows.position.set(0, 18.5, -14.5);
  cargoShipGroup.add(bridgeTower, bridgeWindows);

  // Stacked Golden Bullion Shipping Containers on Cargo Deck
  const containerMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.goldBullion,
    metalness: 0.92,
    roughness: 0.22,
    clearcoat: 0.65,
  });
  for (let row = 0; row < 5; row++) {
    for (let col = -1; col <= 1; col++) {
      const stackH = 2 + ((row + Math.abs(col)) % 2);
      for (let t = 0; t < stackH; t++) {
        const cont = new THREE.Mesh(new THREE.BoxGeometry(5.1, 3.2, 8.2), containerMat);
        cont.position.set(col * 5.5, 9.0 + t * 3.35, -7 + row * 9.0);
        cargoShipGroup.add(cont);
      }
    }
  }

  // =========================================================================
  // SCENIC BACKDROP: FLOATING DOLLAR CITY GOLDEN SKYSCRAPERS (North Horizon)
  // =========================================================================
  const skylineCoords: Array<[number, number, number, number]> = [
    [-85, -155, 18, 68],
    [-45, -172, 22, 92],
    [48, -170, 20, 84],
    [88, -155, 16, 62],
    [155, -145, 18, 76],
    [-145, -125, 16, 56],
  ];
  skylineCoords.forEach(([sx, sz, w, h]) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), dollarStackMat);
    tower.position.set(sx, h * 0.5, sz);
    const goldCap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.72, 16, 4), goldMat);
    goldCap.rotation.y = Math.PI / 4;
    goldCap.position.set(sx, h + 8, sz);
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 2.2, w + 0.6), emissiveWindowsMat);
    beacon.position.set(sx, h * 0.72, sz);
    group.add(tower, goldCap, beacon);
  });

  // =========================================================================
  // CURVED PALACE VIP DRIVEWAY PARKED MERCEDES CONVOY DISPLAY (Board 3 rich.jpg!)
  // =========================================================================
  [-22, -16, 16, 22].forEach((sx, i) => {
    const parkedSedan = createVehicleRig('sedan', textures.contactShadow);
    parkedSedan.root.position.set(sx, 0.1, 2 + Math.abs(sx) * 0.35);
    parkedSedan.root.rotation.y = sx < 0 ? 0.35 : -0.35;
    if (i % 2 === 0 && parkedSedan.strobeBars) {
      parkedSedan.strobeBars.forEach((b) => {
        b.visible = false;
      });
    }
    group.add(parkedSedan.root);
  });

  // =========================================================================
  // MASSIVE OUTER MEGA-EMPIRE WORLD (6 NEW DISTRICTS + 3.2KM RING EXPRESSWAY!)
  // =========================================================================
  const outerWorld = buildOuterWorld(textures, {
    goldMat,
    brushedGoldMat,
    marbleMat,
    vaultMarbleMat,
    dollarStackMat,
    steelRackMat,
    emissiveWindowsMat,
  });
  group.add(outerWorld.group);

  // Update loop for dynamic world props (Vault door swing, Money Waterfall cascade, Ship bob, Cargo plane, Showroom turntables)
  return {
    group,
    vaultDoorPivot,
    vaultPedestalRing,
    cargoShipGroup,
    cargoPlaneGroup,
    showroomTurntables,
    emissiveWindowsMat,
    oceanMesh,
    waterfallBillsMesh,
    waterfallBillData,
    moneyTrees: moneyTreeForest.trees,
    updateWorld(dt: number, elapsed: number, vaultDoorOpen: number, palaceDoorOpen = 0) {
      // Animate Colossal Sheru Bhai Reserve (24K Vault Door, Aura Pedestal Ring & 240 Falling Skylight $100 Bills!)
      sheruReserve.updateReserve(dt, elapsed, vaultDoorOpen);

      // Smoothly swing monumental smoked-ebony & 24K gold Palace Double Doors gracefully inward!
      const doorSwing = palaceDoorOpen * (Math.PI * 0.56);
      palaceLeftDoorPivot.rotation.y = doorSwing;
      palaceRightDoorPivot.rotation.y = -doorSwing;

      // Gently bob colossal Solid-Gold Cargo Ship on shimmering coin ocean
      cargoShipGroup.position.y = 0.8 + Math.sin(elapsed * 0.9) * 0.45;
      cargoShipGroup.rotation.z = Math.sin(elapsed * 0.7) * 0.025;
      cargoShipGroup.rotation.x = Math.cos(elapsed * 0.6) * 0.015;

      // Subtle golden ocean shimmer scroll
      textures.goldCoinSea.offset.x = elapsed * 0.012;
      textures.goldCoinSea.offset.y = elapsed * 0.008;

      // Rotate Supercar Showroom spotlight turntables
      for (let i = 0; i < showroomTurntables.length; i++) {
        showroomTurntables[i].rotation.y = elapsed * 0.38 + i * 2.1;
      }

      // Animate Upgraded Ultra-Luxury Sky Private Jet ("Sheru Air One") + Dual Engine Contrails & Strobes!
      skyJet.updateSkyJet(dt, elapsed);

      // Animate 340 fluttering $100 bills cascading down the Roaring Money Waterfall!
      for (let i = 0; i < waterfallBillData.length; i++) {
        const b = waterfallBillData[i];
        b.y -= b.vy * dt;
        if (b.y < 0.6) {
          b.y = 29.5;
        }
        const progress = (29.5 - b.y) / 29;
        const arcZ = b.z + progress * 9.5 + Math.sin(elapsed * 2.4 + b.phase) * 1.1;
        const swayX = b.x + Math.cos(elapsed * 2.1 + b.phase) * 1.2;

        _dummy.position.set(swayX, b.y, arcZ);
        _dummy.rotation.set(
          elapsed * b.rotSpeed + b.phase,
          elapsed * b.rotSpeed * 0.7,
          Math.sin(elapsed * 3 + b.phase) * 0.8
        );
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        waterfallBillsMesh.setMatrixAt(i, _dummy.matrix);
      }
      waterfallBillsMesh.instanceMatrix.needsUpdate = true;

      // Continuously flutter & rain $100 dollar bills down from every Tree of Money!
      moneyTreeForest.updateFallingBills(dt, elapsed);

      // Animate Outer Mega-Empire World (74m Ferris Wheel, Dancing Fountain, Superyachts, F1 Lights, Lighthouse!)
      outerWorld.updateOuterWorld(dt, elapsed);
    },
  };
}
