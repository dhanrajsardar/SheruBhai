import * as THREE from 'three';
import { ProceduralTextureSet } from '../textures';
import { evaluateSkyJetOrbit } from '../rules';
import { mergeParts } from './carGeometry';

export interface SkyPrivateJetHandles {
  root: THREE.Group;
  jetGroup: THREE.Group;
  updateSkyJet: (dt: number, elapsed: number) => void;
}

const _dummy = new THREE.Object3D();
const _worldPos = new THREE.Vector3();
const _engineLocalLeft = new THREE.Vector3(2.35, 0.72, -8.8);
const _engineLocalRight = new THREE.Vector3(-2.35, 0.72, -8.8);
const _dropOriginLocal = new THREE.Vector3(0, -1.25, -4.5);

interface ContrailPuff {
  x: number;
  y: number;
  z: number;
  age: number;
  maxAge: number;
  driftX: number;
  driftY: number;
  driftZ: number;
  baseScale: number;
}

interface SkyTrailBill {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  phase: number;
}

/**
 * Generates a high-resolution Gulfstream G700 luxury side-fuselage livery texture
 * featuring crisp Pearl White metallic paint, sweeping 24K Gold Billionaire ribbon,
 * emerald pinstripe, and bold "SHERU AIR ONE" tail/fuselage branding.
 */
function createJetLiveryTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f8f9fc';
  ctx.fillRect(0, 0, 512, 128);
  // Sweeping 24K Gold cheatline & deep emerald-obsidian executive accent ribbon
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 68, 512, 14);
  const goldGrad = ctx.createLinearGradient(0, 56, 0, 72);
  goldGrad.addColorStop(0, '#ffe484');
  goldGrad.addColorStop(0.5, '#d4a024');
  goldGrad.addColorStop(1, '#fff0ad');
  ctx.fillStyle = goldGrad;
  ctx.fillRect(0, 58, 512, 12);
  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 82, 512, 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the ultra-luxury sky-circling "SHERU AIR ONE" Gulfstream G700 / Global 8000
 * Billionaire Private Jet soaring overhead across Sheru Bhai's island!
 *
 * Features:
 * - Sculpted aerodynamic LatheGeometry fuselage (ogive nosecone -> pressurized cabin -> tapered tailcone + APU)
 * - Pearl-white clearcoat shell + sweeping 24K Gold cheatline + sculpted titanium belly wing-box fairing
 * - 6-pane tinted Gulfstream wraparound cockpit windshield + 16 glowing oval panoramic cabin windows
 * - True swept-back supercritical airfoil wings with upward-canted 24K gold winglets & underwing flap fairings
 * - High-mounted swept T-tail with 24K gold billionaire crest
 * - Twin rear-mounted Rolls-Royce Pearl turbofan engines with gold intake rings, fan cones & pulsing thrust glow
 * - Flashing aviation nav lights (Red port, Green starboard, White wingtip strobes, pulsing belly beacon, landing beams)
 * - Live dual billowing engine contrails + occasional trailing VIP $100 bills fluttering in the jet stream!
 */
export function buildSkyPrivateJet(
  textures: ProceduralTextureSet,
  goldMat: THREE.Material,
  brushedGoldMat: THREE.Material
): SkyPrivateJetHandles {
  const root = new THREE.Group();
  root.name = 'SheruAirOneSkyJetSystem';

  const jetGroup = new THREE.Group();
  jetGroup.name = 'SheruAirOneSkyJet';
  jetGroup.rotation.order = 'YXZ';
  root.add(jetGroup);

  // Materials
  const pearlWhiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    metalness: 0.22,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const bellyTitaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0xd0d8e4,
    metalness: 0.62,
    roughness: 0.22,
    clearcoat: 0.75,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    metalness: 0.78,
    roughness: 0.28,
  });
  const cockpitGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x091322,
    emissive: 0x1e3a5f,
    emissiveIntensity: 0.42,
    metalness: 0.92,
    roughness: 0.06,
    clearcoat: 1.0,
  });
  const cabinWindowMat = new THREE.MeshBasicMaterial({
    color: 0xfff3c4,
  });
  const liveryTex = createJetLiveryTexture();
  const cheatlineMat = new THREE.MeshPhysicalMaterial({
    map: liveryTex,
    metalness: 0.55,
    roughness: 0.2,
    clearcoat: 0.9,
  });
  const thrustGlowMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const thrustCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // -------------------------------------------------------------------------
  // 1. SCULPTED AERODYNAMIC FUSELAGE (LatheGeometry along +Z nose to -Z tail!)
  //    Scale: ~27m long x ~26m wingspan — unmistakably grand & crisp from the ground!
  // -------------------------------------------------------------------------
  const fuseProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -12.6), // Tail APU exhaust tip
    new THREE.Vector2(0.32, -12.3), // APU nozzle rim
    new THREE.Vector2(0.72, -10.4), // Rear tailcone taper
    new THREE.Vector2(1.22, -7.8), // Rear engine-mount section
    new THREE.Vector2(1.48, -5.2), // Aft pressurized cabin
    new THREE.Vector2(1.52, -1.5), // Mid cabin full width
    new THREE.Vector2(1.52, 4.6), // Forward cabin
    new THREE.Vector2(1.45, 7.2), // Cockpit shoulder
    new THREE.Vector2(1.18, 9.2), // Nose windscreen taper
    new THREE.Vector2(0.76, 10.9), // Sleek ogive radome nose
    new THREE.Vector2(0.32, 12.1), // Radome tip curve
    new THREE.Vector2(0.01, 12.6), // Nose apex
  ];
  const fuselageGeo = new THREE.LatheGeometry(fuseProfile, 24);
  fuselageGeo.rotateX(Math.PI / 2); // Align Lathe +Y axis -> +Z forward nose!
  const fuselage = new THREE.Mesh(fuselageGeo, pearlWhiteMat);
  fuselage.scale.set(0.96, 1.04, 1.0); // Authentic oval executive jet fuselage cross-section!
  jetGroup.add(fuselage);

  // Sweeping 24K Gold & Obsidian Billionaire Livery Ribbon hugging both fuselage flanks
  const liveryBandGeo = new THREE.CylinderGeometry(1.515, 1.515, 13.4, 24, 1, true);
  liveryBandGeo.rotateX(Math.PI / 2);
  const liveryBand = new THREE.Mesh(liveryBandGeo, cheatlineMat);
  liveryBand.position.set(0, -0.05, 0.2);
  liveryBand.scale.set(0.968, 1.046, 1.0);
  jetGroup.add(liveryBand);

  // Sculpted Metallic Titanium Belly Wing-Box Fairing ("belly canoe" — super crisp when seen from below!)
  const bellyGeo = new THREE.CapsuleGeometry(1.22, 6.8, 8, 16);
  bellyGeo.rotateX(Math.PI / 2);
  const bellyFairing = new THREE.Mesh(bellyGeo, bellyTitaniumMat);
  bellyFairing.scale.set(1.18, 0.56, 1.0);
  bellyFairing.position.set(0, -1.06, -0.2);
  jetGroup.add(bellyFairing);

  // Gleaming 24K Gold Belly Centerline Spine & Forward Nose Ring Accent
  const goldNoseRing = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.055, 8, 20), goldMat);
  goldNoseRing.position.set(0, 0, 10.9);
  const goldBellyKeel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 14.5), goldMat);
  goldBellyKeel.position.set(0, -1.62, -0.2);
  jetGroup.add(goldNoseRing, goldBellyKeel);

  // -------------------------------------------------------------------------
  // 2. WRAPAROUND GULFSTREAM COCKPIT WINDSHIELD + 16 ILLUMINATED OVAL CABIN WINDOWS
  // -------------------------------------------------------------------------
  const cockpitShield = new THREE.Mesh(
    new THREE.SphereGeometry(1.28, 18, 12, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.24, Math.PI * 0.28),
    cockpitGlassMat
  );
  cockpitShield.rotation.y = Math.PI * 0.5;
  cockpitShield.position.set(0, 0.34, 7.75);
  cockpitShield.scale.set(1.03, 0.84, 1.12);
  jetGroup.add(cockpitShield);

  // 16 Glowing Panoramic Gulfstream Oval Cabin Windows (8 per flank) merged cleanly!
  const windowGeos: THREE.BufferGeometry[] = [];
  const windowFrameGeos: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    for (let w = 0; w < 8; w++) {
      const wz = 5.4 - w * 1.42;
      const win = new THREE.CylinderGeometry(0.24, 0.24, 0.08, 12);
      win.rotateZ(Math.PI / 2);
      win.scale(1, 0.82, 1.38);
      win.translate(side * 1.45, 0.36, wz);
      windowGeos.push(win);

      const frame = new THREE.TorusGeometry(0.26, 0.032, 6, 14);
      frame.rotateY(Math.PI / 2);
      frame.scale(1, 0.82, 1.38);
      frame.translate(side * 1.47, 0.36, wz);
      windowFrameGeos.push(frame);
    }
  }
  jetGroup.add(
    new THREE.Mesh(mergeParts(windowGeos), cabinWindowMat),
    new THREE.Mesh(mergeParts(windowFrameGeos), goldMat)
  );

  // -------------------------------------------------------------------------
  // 3. SWEPT-BACK SUPERCRITICAL AIRFOIL WINGS + 24K GOLD WINGLETS + FLAP FAIRINGS
  //    Note: rotateX(+Math.PI/2) maps 2D shape (x, y) -> 3D (x, -z_extrude, +y)
  //    so +y in Shape points FORWARD (+Z nose) and -y sweeps BACKWARD (-Z tail)!
  // -------------------------------------------------------------------------
  const createSweptWingGeo = (side: 1 | -1) => {
    const s = new THREE.Shape();
    if (side === 1) {
      s.moveTo(0, 3.0); // Leading-edge wing root
      s.lineTo(12.2, -3.2); // Swept-back outer wingtip leading edge
      s.lineTo(12.2, -4.65); // Tapered wingtip trailing edge
      s.lineTo(3.8, -3.2); // Authentic Yehudi mid-wing trailing kink
      s.lineTo(0, -2.6); // Wing root trailing edge
    } else {
      s.moveTo(0, 3.0);
      s.lineTo(0, -2.6);
      s.lineTo(-3.8, -3.2);
      s.lineTo(-12.2, -4.65);
      s.lineTo(-12.2, -3.2);
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.09,
      bevelSegments: 2,
    });
    g.rotateX(Math.PI / 2); // +y -> +Z forward, -y -> -Z swept back!
    return g;
  };

  const leftWing = new THREE.Mesh(createSweptWingGeo(1), pearlWhiteMat);
  leftWing.position.set(1.05, -0.58, -0.4);
  leftWing.rotation.z = 0.055; // Subtle positive aerodynamic dihedral
  jetGroup.add(leftWing);

  const rightWing = new THREE.Mesh(createSweptWingGeo(-1), pearlWhiteMat);
  rightWing.position.set(-1.05, -0.58, -0.4);
  rightWing.rotation.z = -0.055;
  jetGroup.add(rightWing);

  // Upward-canted Blended 24K Gold Winglets, Precision Leading-Edge Gold Trim & Underwing Flap Fairings!
  const wingGoldGeos: THREE.BufferGeometry[] = [];
  const flapFairingGeos: THREE.BufferGeometry[] = [];
  const _yAxis = new THREE.Vector3(0, 1, 0);
  for (const side of [-1, 1] as const) {
    // Swept-back 24K Gold Blended Winglet (rotateY(+Math.PI/2) maps +x -> -Z backward!)
    const wlShape = new THREE.Shape();
    wlShape.moveTo(0, 0); // Base leading edge (z = -3.60)
    wlShape.lineTo(1.05, 2.15); // Swept-back top leading edge
    wlShape.lineTo(1.85, 2.15); // Top trailing edge
    wlShape.lineTo(1.45, 0); // Base trailing edge (z = -5.05)
    wlShape.closePath();
    const wlGeo = new THREE.ExtrudeGeometry(wlShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 1,
    });
    wlGeo.translate(0, 0, -0.07);
    wlGeo.rotateY(Math.PI / 2);
    wlGeo.rotateZ(-side * 0.24); // Authentic outward Gulfstream cant!
    wlGeo.translate(side * 13.22, -0.1, -3.6);
    wingGoldGeos.push(wlGeo);

    // 24K Gold Leading-Edge De-Icing Accent Strip mathematically welded from root LE to tip LE!
    const rootLE = new THREE.Vector3(side * 1.15, -0.74, 2.58);
    const tipLE = new THREE.Vector3(side * 13.22, -0.08, -3.58);
    const leVec = tipLE.clone().sub(rootLE);
    const leLen = leVec.length();
    const leadStrip = new THREE.CapsuleGeometry(0.11, Math.max(0.1, leLen - 0.22), 4, 8);
    const leQuat = new THREE.Quaternion().setFromUnitVectors(_yAxis, leVec.normalize());
    leadStrip.applyQuaternion(leQuat);
    const leMid = rootLE.clone().add(tipLE).multiplyScalar(0.5);
    leadStrip.translate(leMid.x, leMid.y, leMid.z);
    wingGoldGeos.push(leadStrip);

    // 3 Sculpted Underwing Flap-Track Canoe Fairings per wing (flush against swept-back wing underside!)
    const fairings: Array<[number, number, number, number]> = [
      [4.4, -0.82, -2.85, 1.45],
      [7.6, -0.64, -3.45, 1.25],
      [10.6, -0.48, -4.05, 1.05],
    ];
    for (const [fx, fy, fz, flen] of fairings) {
      const canoe = new THREE.CapsuleGeometry(0.17, flen, 4, 8);
      canoe.rotateX(Math.PI / 2);
      canoe.translate(side * fx, fy, fz);
      flapFairingGeos.push(canoe);
    }
  }
  jetGroup.add(
    new THREE.Mesh(mergeParts(wingGoldGeos), goldMat),
    new THREE.Mesh(mergeParts(flapFairingGeos), bellyTitaniumMat)
  );

  // -------------------------------------------------------------------------
  // 4. HIGH-MOUNTED SWEPT-BACK T-TAIL EMPENNAGE WITH 24K GOLD ROYAL CREST
  //    rotateY(+Math.PI/2) maps +x -> -Z backward so positive shape X sweeps aft!
  // -------------------------------------------------------------------------
  const vTailShape = new THREE.Shape();
  vTailShape.moveTo(0, 0); // Root leading edge (z = -7.2)
  vTailShape.lineTo(3.2, 5.4); // Swept-back top leading edge (z = -10.4)
  vTailShape.lineTo(5.2, 5.4); // Top trailing edge (z = -12.4)
  vTailShape.lineTo(4.1, 0); // Root trailing edge (z = -11.3)
  vTailShape.closePath();
  const vTailGeo = new THREE.ExtrudeGeometry(vTailShape, {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  vTailGeo.translate(0, 0, -0.13);
  vTailGeo.rotateY(Math.PI / 2);
  vTailGeo.translate(0, 0.85, -7.2);
  const vTail = new THREE.Mesh(vTailGeo, pearlWhiteMat);
  jetGroup.add(vTail);

  // Sweeping 24K Gold Sovereign Chevron Ribbon & Crest on Vertical Tail Fin
  const tailStripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.85, 2.35), goldMat);
  tailStripe.position.set(0, 4.75, -10.65);
  tailStripe.rotation.x = -0.53;
  const tailCrown = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), goldMat);
  tailCrown.position.set(0, 6.42, -11.4);
  tailCrown.scale.set(0.45, 0.9, 1.4);
  jetGroup.add(tailStripe, tailCrown);

  // Swept-Back High-Mounted T-Tail Horizontal Stabilizers (symmetric geometry, no negative scale!)
  const createHTailGeo = (side: 1 | -1) => {
    const hs = new THREE.Shape();
    if (side === 1) {
      hs.moveTo(0, 1.15); // Root leading edge
      hs.lineTo(4.8, -1.05); // Swept-back outer tip LE
      hs.lineTo(4.8, -1.85); // Outer tip TE
      hs.lineTo(0, -1.0); // Root TE
    } else {
      hs.moveTo(0, 1.15);
      hs.lineTo(0, -1.0);
      hs.lineTo(-4.8, -1.85);
      hs.lineTo(-4.8, -1.05);
    }
    hs.closePath();
    const g = new THREE.ExtrudeGeometry(hs, {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    g.rotateX(Math.PI / 2); // +y -> +Z forward, -y -> -Z swept back!
    return g;
  };
  const hTailLeft = new THREE.Mesh(createHTailGeo(1), pearlWhiteMat);
  hTailLeft.position.set(0, 6.32, -11.4);
  const hTailRight = new THREE.Mesh(createHTailGeo(-1), pearlWhiteMat);
  hTailRight.position.set(0, 6.32, -11.4);
  jetGroup.add(hTailLeft, hTailRight);

  // -------------------------------------------------------------------------
  // 5. TWIN REAR-MOUNTED ROLLS-ROYCE PEARL TURBOFAN JET ENGINES + THRUST GLOW
  // -------------------------------------------------------------------------
  const thrustPlumes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const engGroup = new THREE.Group();
    engGroup.position.set(side * 2.35, 0.72, -6.5);

    // Aerodynamic Engine Pylon Strut connecting nacelle cleanly to rear fuselage
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.36, 2.8), bellyTitaniumMat);
    pylon.position.set(-side * 0.72, -0.06, 0.1);
    engGroup.add(pylon);

    // Sculpted Tapered Turbofan Nacelle Cowl
    const cowlProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.56, -2.35),
      new THREE.Vector2(0.76, -1.4),
      new THREE.Vector2(0.84, 0.4),
      new THREE.Vector2(0.78, 1.95),
      new THREE.Vector2(0.68, 2.15),
    ];
    const cowlGeo = new THREE.LatheGeometry(cowlProfile, 18);
    cowlGeo.rotateX(Math.PI / 2);
    const cowl = new THREE.Mesh(cowlGeo, pearlWhiteMat);
    engGroup.add(cowl);

    // Gleaming 24K Gold Intake Lip Ring & Mid Accent Band
    const intakeGold = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.095, 8, 20), goldMat);
    intakeGold.position.z = 2.08;
    const midBand = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.045, 8, 20), brushedGoldMat);
    midBand.position.z = 0.25;
    engGroup.add(intakeGold, midBand);

    // Dark Titanium Fan Spinner & Exhaust Nozzle Cone
    const fanBack = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.25, 16), darkMetalMat);
    fanBack.rotation.x = Math.PI / 2;
    fanBack.position.z = 1.65;
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 12), goldMat);
    spinner.rotation.x = Math.PI / 2;
    spinner.position.z = 1.95;
    const exhaustCone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.1, 14), darkMetalMat);
    exhaustCone.rotation.x = -Math.PI / 2;
    exhaustCone.position.z = -2.55;
    engGroup.add(fanBack, spinner, exhaustCone);

    // Pulsing Cyan-Gold Turbofan Exhaust Thrust Cone
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.52, 3.6, 12), thrustGlowMat);
    plume.rotation.x = -Math.PI / 2;
    plume.position.z = -4.25;
    const innerCore = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.2, 10), thrustCoreMat);
    innerCore.rotation.x = -Math.PI / 2;
    innerCore.position.z = -3.4;
    engGroup.add(plume, innerCore);
    thrustPlumes.push(plume);

    jetGroup.add(engGroup);
  }

  // -------------------------------------------------------------------------
  // 6. FLASHING AVIATION NAVIGATION LIGHTS, WINGTIP STROBES, BELLY BEACON & LANDING LIGHTS
  // -------------------------------------------------------------------------
  const portNavMat = new THREE.MeshBasicMaterial({ color: 0xff2233 }); // Red port (+X)
  const stbdNavMat = new THREE.MeshBasicMaterial({ color: 0x22ff66 }); // Green starboard (-X)
  const strobeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff1e2d });
  const landingLightMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });

  const portNav = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), portNavMat);
  portNav.position.set(13.26, -0.06, -3.58);
  const stbdNav = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), stbdNavMat);
  stbdNav.position.set(-13.26, -0.06, -3.58);

  const strobeLeft = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 8), strobeMat);
  strobeLeft.position.set(13.75, 1.96, -5.35);
  const strobeRight = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 8), strobeMat);
  strobeRight.position.set(-13.75, 1.96, -5.35);

  const bellyBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 8), beaconMat);
  bellyBeacon.position.set(0, -1.72, -1.2);
  const tailStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), strobeMat);
  tailStrobe.position.set(0, 6.32, -12.55);

  // Twin Bright Forward Wing-Root Landing Lights (glowing brilliantly from the ground!)
  [-1.85, 1.85].forEach((lx) => {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), landingLightMat);
    lamp.position.set(lx, -0.74, 2.25);
    jetGroup.add(lamp);
  });

  jetGroup.add(portNav, stbdNav, strobeLeft, strobeRight, bellyBeacon, tailStrobe);

  // -------------------------------------------------------------------------
  // 7. SILKY CONTINUOUS DUAL ENGINE JET CONTRAILS + TRAILING VIP $100 SKY BILLS (2 InstancedMeshes!)
  // -------------------------------------------------------------------------
  const contrailCount = 96;
  // Sleek elongated capsule vapor segments aligned along local +Z heading so they overlap into silky uninterrupted ribbons!
  const contrailGeo = new THREE.CapsuleGeometry(0.42, 2.8, 4, 8);
  contrailGeo.rotateX(Math.PI / 2);
  const contrailMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const contrailMesh = new THREE.InstancedMesh(contrailGeo, contrailMat, contrailCount);
  contrailMesh.frustumCulled = false;
  root.add(contrailMesh);

  const contrails: Array<ContrailPuff & { yaw: number; pitch: number }> = [];
  for (let i = 0; i < contrailCount; i++) {
    contrails.push({
      x: 0,
      y: -999,
      z: 0,
      age: 99,
      maxAge: 2.3,
      driftX: 0,
      driftY: 0,
      driftZ: 0,
      baseScale: 0.72,
      yaw: 0,
      pitch: 0,
    });
  }
  let contrailCursor = 0;
  let contrailSpawnAcc = 0;

  // 28 Trailing VIP $100 bills fluttering majestically behind the billionaire sky jet!
  const skyBillCount = 28;
  const skyBillGeo = new THREE.PlaneGeometry(1.25, 0.62);
  const skyBillMat = new THREE.MeshStandardMaterial({
    color: 0xf2fff2,
    map: textures.dollarBill,
    emissive: 0x266335,
    emissiveIntensity: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.45,
  });
  const skyBillsMesh = new THREE.InstancedMesh(skyBillGeo, skyBillMat, skyBillCount);
  skyBillsMesh.frustumCulled = false;
  root.add(skyBillsMesh);

  const skyBills: SkyTrailBill[] = [];
  for (let i = 0; i < skyBillCount; i++) {
    skyBills.push({
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: -2.2,
      vz: 0,
      age: 99,
      maxAge: 6.5,
      phase: i * 1.41,
    });
  }
  let skyBillCursor = 0;
  let skyBillSpawnAcc = 0;

  const spawnContrailPair = (yaw: number, pitch: number) => {
    jetGroup.updateMatrixWorld(true);
    [_engineLocalLeft, _engineLocalRight].forEach((localEng) => {
      _worldPos.copy(localEng).applyMatrix4(jetGroup.matrixWorld);
      const puff = contrails[contrailCursor % contrailCount];
      contrailCursor++;
      puff.x = _worldPos.x;
      puff.y = _worldPos.y;
      puff.z = _worldPos.z;
      puff.age = 0;
      puff.maxAge = 2.15;
      puff.driftX = (Math.random() - 0.5) * 0.22;
      puff.driftY = 0.08 + Math.random() * 0.14;
      puff.driftZ = (Math.random() - 0.5) * 0.22;
      puff.baseScale = 0.78 + Math.random() * 0.14;
      puff.yaw = yaw;
      puff.pitch = pitch;
    });
  };

  const spawnTrailBill = () => {
    jetGroup.updateMatrixWorld(true);
    _worldPos.copy(_dropOriginLocal).applyMatrix4(jetGroup.matrixWorld);
    const b = skyBills[skyBillCursor % skyBillCount];
    skyBillCursor++;
    b.x = _worldPos.x + (Math.random() - 0.5) * 2.5;
    b.y = _worldPos.y;
    b.z = _worldPos.z + (Math.random() - 0.5) * 2.5;
    b.vx = (Math.random() - 0.5) * 2.2;
    b.vy = -(2.4 + Math.random() * 1.6);
    b.vz = (Math.random() - 0.5) * 2.2;
    b.age = 0;
    b.maxAge = 6.2;
  };

  // Pre-seed silky initial contrail ribbon behind the jet so it looks alive on Frame 1!
  const seedInitialTrail = () => {
    for (let s = 42; s >= 1; s--) {
      const tBack = -s * 0.048;
      const p = evaluateSkyJetOrbit(tBack);
      jetGroup.position.set(p.x, p.y, p.z);
      jetGroup.rotation.set(p.pitch, p.yaw, p.roll);
      spawnContrailPair(p.yaw, p.pitch);
      const idxA = (contrailCursor - 2 + contrailCount) % contrailCount;
      const idxB = (contrailCursor - 1 + contrailCount) % contrailCount;
      contrails[idxA].age = s * 0.048;
      contrails[idxB].age = s * 0.048;
      if (s % 4 === 0) {
        spawnTrailBill();
        const bIdx = (skyBillCursor - 1 + skyBillCount) % skyBillCount;
        skyBills[bIdx].age = s * 0.12;
        skyBills[bIdx].y -= s * 0.35;
      }
    }
  };
  seedInitialTrail();

  const updateSkyJet = (dt: number, elapsed: number) => {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    const pose = evaluateSkyJetOrbit(elapsed);
    jetGroup.position.set(pose.x, pose.y, pose.z);
    jetGroup.rotation.set(pose.pitch, pose.yaw, pose.roll);

    // Double-flash white wingtip strobes & pulsing red belly anti-collision beacon!
    const strobeCycle = elapsed % 1.35;
    const strobeOn = strobeCycle < 0.09 || (strobeCycle > 0.18 && strobeCycle < 0.27);
    strobeLeft.visible = strobeOn;
    strobeRight.visible = strobeOn;
    tailStrobe.visible = strobeOn;
    bellyBeacon.visible = elapsed % 1.05 < 0.22;

    // Subtle pulsing turbofan afterburner exhaust cones
    const thrustPulse = 0.88 + Math.sin(elapsed * 28) * 0.16;
    for (let i = 0; i < thrustPlumes.length; i++) {
      thrustPlumes[i].scale.set(1, thrustPulse, 1);
    }

    // Spawn tightly overlapping engine vapor segments smoothly along flight path
    contrailSpawnAcc += safeDt;
    if (contrailSpawnAcc >= 0.045) {
      contrailSpawnAcc = 0;
      spawnContrailPair(pose.yaw, pose.pitch);
    }

    // Update contrail ribbons (elongated along heading, gently billowing & tapering to vanish!)
    for (let i = 0; i < contrailCount; i++) {
      const p = contrails[i];
      if (p.age >= p.maxAge) {
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        contrailMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.age += safeDt;
      p.x += p.driftX * safeDt;
      p.y += p.driftY * safeDt;
      p.z += p.driftZ * safeDt;
      const frac = Math.min(1, p.age / p.maxAge);
      // Smooth aerodynamic plume envelope: narrow right behind nozzle, softly widens, then tapers seamlessly
      const widthEnv = frac < 0.65 ? 0.52 + frac * 2.1 : Math.max(0.01, (1 - frac) / 0.35) * 1.88;
      const lenEnv = frac < 0.78 ? 1.15 + frac * 0.9 : Math.max(0.01, (1 - frac) / 0.22) * 1.85;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.order = 'YXZ';
      _dummy.rotation.set(p.pitch, p.yaw, 0);
      _dummy.scale.set(p.baseScale * widthEnv, p.baseScale * widthEnv, p.baseScale * lenEnv);
      _dummy.updateMatrix();
      contrailMesh.setMatrixAt(i, _dummy.matrix);
    }
    contrailMesh.instanceMatrix.needsUpdate = true;

    // Spawn & flutter trailing VIP $100 bills in the jet stream
    skyBillSpawnAcc += safeDt;
    if (skyBillSpawnAcc >= 0.24) {
      skyBillSpawnAcc = 0;
      spawnTrailBill();
    }
    for (let i = 0; i < skyBillCount; i++) {
      const b = skyBills[i];
      if (b.age >= b.maxAge) {
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        skyBillsMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      b.age += safeDt;
      const t = elapsed * 2.4 + b.phase;
      b.x += (b.vx + Math.sin(t) * 1.4) * safeDt;
      b.y += b.vy * safeDt;
      b.z += (b.vz + Math.cos(t * 0.85) * 1.4) * safeDt;
      const frac = Math.min(1, b.age / b.maxAge);
      const scale = frac > 0.85 ? Math.max(0.05, (1 - frac) / 0.15) : 1.0;
      _dummy.position.set(b.x, b.y, b.z);
      _dummy.rotation.set(Math.sin(t * 1.3) * 0.9, t * 0.8, Math.cos(t) * 0.8);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      skyBillsMesh.setMatrixAt(i, _dummy.matrix);
    }
    skyBillsMesh.instanceMatrix.needsUpdate = true;
  };

  // Pose immediately for Frame 1
  updateSkyJet(0, 0);

  return {
    root,
    jetGroup,
    updateSkyJet,
  };
}
