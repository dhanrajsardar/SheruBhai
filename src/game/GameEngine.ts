import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ActiveMissionState,
  FLEX_QUOTES,
  FlexToast,
  GamePhase,
  HudSnapshot,
  MISSIONS,
  MissionDef,
  MissionId,
  MissionResult,
  TimeOfDayPreset,
  VEHICLE_SPECS,
  VehicleType,
  VlogAngle,
  ZONES,
  ZoneId,
} from './types';
import {
  RESERVE_BOUNDS,
  STARTING_NET_WORTH,
  SKY_BRIDGE_SAMPLES,
  SKY_PLATFORM_CENTER,
  VehiclePhysicsState,
  JetFlightState,
  buildWorldColliders,
  calculateAuraRank,
  clampCameraPitch,
  computePalaceDoorTarget,
  computeThirdPersonCameraPose,
  computeVaultDoorTarget,
  detectCurrentZone,
  getGroundHeightAt,
  resolveCircleAabbCollisions,
  stepJetPhysics,
  stepVehiclePhysics,
} from './rules';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { SoundEngine } from './audio';
import { createSheruBhaiRig, SheruAnimState, SheruBhaiRig } from './models/sheruBhai';
import { createVehicleRig, VehicleRig } from './models/vehicles';
import { createNpcWorldSystem, NpcWorldSystem } from './models/npcs';
import { buildMoneyWorld, WorldHandles } from './world/buildWorld';

interface DrivableEntity {
  id: string;
  type: VehicleType;
  rig: VehicleRig;
  carState?: VehiclePhysicsState;
  jetState?: JetFlightState;
}

interface CashBillParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  life: number;
  maxLife: number;
}

interface SmokeParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  life: number;
  maxLife: number;
}

interface CargoCrate {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  active: boolean;
  isMissionCrate: boolean;
}

interface MissionWaypoint {
  x: number;
  y: number;
  z: number;
  radius: number;
  isRing: boolean;
  collected: boolean;
  mesh: THREE.Group;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onFlexToast: (toast: FlexToast) => void;
  onMissionResult: (result: MissionResult) => void;
  onPhoneToggle: () => void;
  onAuraPop: (text: string) => void;
}

// Reusable scratch math objects (zero GC inside animation loop)
const _dummy = new THREE.Object3D();
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _camCurrentLook = new THREE.Vector3();
const _forwardVec = new THREE.Vector3();
const _rightVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private sound: SoundEngine;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private starField: THREE.Points;

  private world: WorldHandles;
  private sheru: SheruBhaiRig;
  private npcs: NpcWorldSystem;
  private vehicles: DrivableEntity[] = [];

  // Particle pools
  private cashPool: CashBillParticle[] = [];
  private cashInstanced: THREE.InstancedMesh;
  private cashCursor = 0;

  private smokePool: SmokeParticle[] = [];
  private smokeInstanced: THREE.InstancedMesh;
  private smokeCursor = 0;

  // Cargo cash drop crates
  private cargoCrates: CargoCrate[] = [];
  private cargoDropTimer = 10;

  // Active mission 3D waypoints
  private missionGroup: THREE.Group;
  private activeMissionDef: MissionDef | null = null;
  private missionWaypoints: MissionWaypoint[] = [];
  private missionTimeRemaining = 0;
  private missionProgress = 0;
  private completedMissions = new Set<MissionId>();

  // Teleport shimmer ring
  private shimmerRing: THREE.Mesh;
  private shimmerTimer = 0;

  // Core game state
  private phase: GamePhase = 'title';
  private netWorth = STARTING_NET_WORTH;
  private auraXp = 120;
  private timeOfDay: TimeOfDayPreset = 'noon';
  private bodyguardsEnabled = true;
  private sunglassesOn = false;
  private vlogMode = false;
  private vlogAngle: VlogAngle = 'orbit';

  // Player state (on-foot, spawns facing the Grand Gold & Cash Palace + Red Veneno Hypercar!)
  private playerX = 0;
  private playerY = 0;
  private playerZ = 22;
  private playerVy = 0;
  private playerYaw = -0.22;
  private playerGrounded = true;
  private activeVehicle: DrivableEntity | null = null;
  private vaultDoorOpen = 0;
  private palaceDoorOpen = 0;
  private vaultDoorSoundPlayed = false;
  private vaultPedestalCooldown = 0;
  private nearRivalName: string | null = null;

  // Flex / Cash Rain animation timers
  private cashRainTimer = 0;
  private flexPulse = 0;
  private trauma = 0;
  private quoteIdx = 0;
  private toastIdCounter = 1;

  // Camera orbit state (default faces -Z straight at Cash-Covered Gold Palace & Red Veneno)
  private camOrbitYaw = Math.PI;
  private camOrbitPitch = 0.2;
  private camZoomScale = 1.0;
  private pointerDragging = false;
  private activePointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private prevPinchDist: number | null = null;
  private slowFrameAccum = 0;

  // Input state
  private keys = new Set<string>();
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualSprint = false;
  private virtualDrift = false;
  private virtualAscend = false;
  private virtualDescend = false;
  private autoRunActive = false;

  // Loop & throttling state
  private running = true;
  private frameId = 0;
  private lastFrameMs = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, callbacks: EngineCallbacks, autostart: boolean) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.sound = new SoundEngine();

    // 1. WebGLRenderer with ACESFilmicToneMapping & Software-WebGL guard
    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
        failIfMajorPerformanceCaveat: false,
        preserveDrawingBuffer: true,
      });
    } catch {
      // Fail-safe basic WebGL context fallback for budget mobile GPUs
      this.renderer = new THREE.WebGLRenderer({
        antialias: false,
        precision: 'mediump',
        failIfMajorPerformanceCaveat: false,
        preserveDrawingBuffer: true,
      });
      this.isSoftwareGl = true;
    }
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Studio RoomEnvironment PBR reflection map (balanced intensity so whites never blow out)
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    // 3. Camera (framed for live Title showcase: Sheru Bhai heroic full-body right-center + Red Veneno + Gold Palace behind)
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(48, aspect, 0.25, 3600);
    this.camera.position.set(-1.9, 1.62, 27.1);
    _camCurrentLook.set(-0.75, 1.32, 21.5);
    this.camera.lookAt(_camCurrentLook);

    // 4. Three-point lighting rig (warm key + cool hemisphere fill + rim)
    this.hemiLight = new THREE.HemisphereLight(0xcbe8ff, 0x706046, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.sunLight.position.set(65, 95, 55);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 280;
    const d = 88;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x9bc4ff, 0.55);
    this.rimLight.position.set(-70, 42, -65);
    this.scene.add(this.rimLight);

    // Starfield for Luxury Neon Night preset
    const starGeo = new THREE.BufferGeometry();
    const starVerts = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 1850;
      starVerts[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starVerts[i * 3 + 1] = Math.cos(phi) * r + 40;
      starVerts[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starVerts, 3));
    this.starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xfff8dc, size: 3.2, sizeAttenuation: true })
    );
    this.starField.visible = false;
    this.scene.add(this.starField);

    // 5. Procedural Canvas PBR Textures
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // 6. Build 7-Zone Surreal Money World
    this.world = buildMoneyWorld(this.textures, this.isSoftwareGl);
    this.scene.add(this.world.group);

    // 7. Build Sheru Bhai (Rigged GLB Loader + Procedural Fallback)
    this.sheru = createSheruBhaiRig(this.textures.contactShadow, () => {
      this.emitHud();
    });
    this.sheru.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.scene.add(this.sheru.root);

    // 8. Build Drivable Fleet of 6 Realistic Vehicles (ZERO dollar textures!)
    this.spawnInitialFleet();

    // 9. Build Bodyguards, Convoy Sedans, Paparazzi Crowd & Rival Bosses
    this.npcs = createNpcWorldSystem(this.textures.contactShadow);
    this.scene.add(this.npcs.group);

    // 10. Pooled Zero-GC Instanced Particle Systems (Cash Rain + Drift Smoke)
    const cashCount = 150;
    const cashGeo = new THREE.PlaneGeometry(0.68, 0.34);
    const cashMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.dollarBill,
      side: THREE.DoubleSide,
      roughness: 0.55,
    });
    this.cashInstanced = new THREE.InstancedMesh(cashGeo, cashMat, cashCount);
    this.cashInstanced.frustumCulled = false;
    for (let i = 0; i < cashCount; i++) {
      this.cashPool.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        life: 0,
        maxLife: 2,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.cashInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.cashInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(this.cashInstanced);

    const smokeCount = 80;
    const smokeGeo = new THREE.DodecahedronGeometry(0.45, 0);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0xf4f4f6,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.smokeInstanced = new THREE.InstancedMesh(smokeGeo, smokeMat, smokeCount);
    this.smokeInstanced.frustumCulled = false;
    for (let i = 0; i < smokeCount; i++) {
      this.smokePool.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0.01,
        life: 0,
        maxLife: 0.8,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.smokeInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.smokeInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(this.smokeInstanced);

    // Teleport shimmer ring for Garage Spawning
    this.shimmerRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.14, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0 })
    );
    this.shimmerRing.rotation.x = Math.PI / 2;
    this.scene.add(this.shimmerRing);

    // Mission Waypoint container
    this.missionGroup = new THREE.Group();
    this.scene.add(this.missionGroup);

    // Apply initial Royal Noon lighting preset
    this.setTimeOfDay('noon');

    // Pre-warm shaders on GPU devices
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.bindEvents();

    if (autostart) {
      this.startGame();
    } else {
      document.body.dataset.state = 'title';
      this.emitHud();
    }

    // Paint the first frame immediately so Title Screen is never blank on load
    this.lastFrameMs = performance.now();
    this.stepSimulation(0.016);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private spawnInitialFleet(): void {
    const spawns: Array<{ id: string; type: VehicleType; x: number; z: number; yaw: number }> = [
      // Rosso Corsa Ferrari F8 parked heroically beside Sheru on Palace Forecourt (featured on Title Screen!)
      { id: 'car_veneno', type: 'veneno', x: 5.4, z: 18.2, yaw: -0.52 },
      // Pearl-White Lamborghini Huracán SV flanking left Palace Forecourt
      { id: 'car_bugatti', type: 'bugatti', x: -7.8, z: 18.0, yaw: 0.52 },
      // Gunmetal Eleanor Shelby GT500 on left Courtyard wing
      { id: 'car_supra_palace', type: 'supra', x: -11.2, z: 26.8, yaw: 0.68 },
      // Midnight-Blue Twin-White-Stripe Mustang GT on right Courtyard wing
      { id: 'car_mustang_gt', type: 'mustang_gt', x: 11.2, z: 26.8, yaw: -0.68 },
      // Classic Cherry-Red 1965 Mustang on left Grand Boulevard apron
      { id: 'car_classic_mustang', type: 'classic_mustang', x: -11.2, z: 35.8, yaw: 0.52 },
      // Satin Obsidian Rolls-Royce Ghost VIP Saloon on right Grand Boulevard apron
      { id: 'car_sedan', type: 'sedan', x: 11.2, z: 35.8, yaw: -0.52 },
      // Gunmetal Shelby GT500 outside Supercar Showroom
      { id: 'car_supra', type: 'supra', x: -64, z: 78, yaw: Math.PI * 0.5 },
      // Obsidian Rolls-Royce Cullinan SUV beside the Private Jet
      { id: 'car_cullinan', type: 'cullinan', x: 153, z: 86, yaw: 0.42 },
      // Sheru Air One Flyable Private Jet on Runway Tarmac
      { id: 'jet_air_one', type: 'jet', x: 168, z: 96, yaw: 0 },
    ];

    spawns.forEach((sp) => {
      const rig = createVehicleRig(sp.type, this.textures.contactShadow);
      const y = getGroundHeightAt(sp.x, sp.z, 0);
      rig.root.position.set(sp.x, y, sp.z);
      rig.root.rotation.y = sp.yaw;
      this.scene.add(rig.root);

      if (sp.type === 'jet') {
        this.vehicles.push({
          id: sp.id,
          type: sp.type,
          rig,
          jetState: {
            x: sp.x,
            y,
            z: sp.z,
            yaw: sp.yaw,
            pitch: 0,
            roll: 0,
            speed: 0,
            nitroCharge: 100,
            airborne: false,
          },
        });
      } else {
        this.vehicles.push({
          id: sp.id,
          type: sp.type,
          rig,
          carState: {
            x: sp.x,
            y,
            z: sp.z,
            yaw: sp.yaw,
            speed: 0,
            vx: 0,
            vz: 0,
            steerAngle: 0,
            bodyRoll: 0,
            bodyPitch: 0,
            nitroCharge: 100,
            isDrifting: false,
            nitroActive: false,
          },
        });
      }
    });
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    const dom = this.renderer.domElement;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.resizeObserver = new ResizeObserver(() => {
      this.handleResize();
    });
    this.resizeObserver.observe(this.container);
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleContextRestored = (): void => {
    try {
      this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
      this.renderer.compile(this.scene, this.camera);
      this.renderer.render(this.scene, this.camera);
    } catch {
      // Gracefully resume
    }
  };

  private handleWindowBlur = (): void => {
    this.keys.clear();
    this.pointerDragging = false;
    this.activePointerId = null;
    this.activePointers.clear();
    this.prevPinchDist = null;
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.pointerDragging = false;
      this.activePointers.clear();
      this.prevPinchDist = null;
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 1) {
      this.pointerDragging = true;
      this.activePointerId = e.pointerId;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.prevPinchDist = null;
    } else if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      this.prevPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;

    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (this.activePointers.size === 2 && this.prevPinchDist !== null) {
      const pts = Array.from(this.activePointers.values());
      const currentDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const delta = currentDist - this.prevPinchDist;
      this.prevPinchDist = currentDist;
      this.camZoomScale = Math.max(0.65, Math.min(1.85, this.camZoomScale - delta * 0.005));
      return;
    }

    if (!this.pointerDragging || this.activePointerId !== e.pointerId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.camOrbitYaw -= dx * 0.0055;
    this.camOrbitPitch = clampCameraPitch(this.camOrbitPitch + dy * 0.0052);
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    e.preventDefault();
    this.camZoomScale = Math.max(0.65, Math.min(1.85, this.camZoomScale + e.deltaY * 0.0008));
  };

  private handlePointerUp = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.prevPinchDist = null;
    }
    if (this.activePointerId === e.pointerId) {
      this.pointerDragging = false;
      this.activePointerId = null;
      if (this.activePointers.size === 1) {
        const [remainingId, pos] = Array.from(this.activePointers.entries())[0];
        this.pointerDragging = true;
        this.activePointerId = remainingId;
        this.lastPointerX = pos.x;
        this.lastPointerY = pos.y;
      }
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    // Allow typing inside Vlog caption input cleanly
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const code = e.code;
    if (this.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      e.preventDefault();
      this.startGame();
      return;
    }

    if (code === 'Escape') {
      e.preventDefault();
      if (this.phase === 'playing') {
        this.setPaused(true);
      } else if (this.phase === 'paused') {
        this.setPaused(false);
      }
      return;
    }

    if (this.phase !== 'playing') return;
    this.sound.unlock();

    const firstPress = !this.keys.has(code);
    this.keys.add(code);

    if (firstPress) {
      if (code === 'KeyE') {
        this.toggleEnterExitVehicle();
      } else if (code === 'KeyF') {
        this.triggerCashRain();
      } else if (code === 'KeyP') {
        this.callbacks.onPhoneToggle();
      } else if (code === 'KeyG') {
        this.toggleSunglasses();
      } else if (code === 'KeyM') {
        this.toggleAudioMute();
      } else if (code === 'KeyB') {
        this.toggleAnthemMusic();
      } else if (code === 'KeyR' && !this.activeVehicle) {
        this.toggleAutoRun();
      } else if (code === 'Space' && !this.activeVehicle && this.playerGrounded) {
        this.playerVy = 8.4;
        this.playerGrounded = false;
        this.sound.playJump();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  // =========================================================================
  // PUBLIC CONTROLS FOR REACT HUD & GOLD SMARTPHONE
  // =========================================================================
  public startGame(): void {
    this.sound.unlock();
    this.phase = 'playing';
    this.keys.clear();
    this.autoRunActive = false;
    // Face the Grand Gold & Cash Palace & Crimson Veneno smoothly on game start
    this.playerYaw = Math.PI;
    this.camOrbitYaw = Math.PI;
    this.camOrbitPitch = 0.22;
    this.snapCameraToActor();
    document.body.dataset.state = 'playing';
    this.sound.setPaused(false);
    this.sound.playAnthem(true);
    this.sound.playGoldChime(1.1);
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (this.phase === 'title') return;
    this.phase = paused ? 'paused' : 'playing';
    this.keys.clear();
    document.body.dataset.state = this.phase;
    this.sound.setPaused(paused);
    this.emitHud();
  }

  public restartGame(): void {
    this.cancelMission();
    this.activeVehicle = null;
    this.autoRunActive = false;
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 22;
    this.playerYaw = Math.PI;
    this.playerVy = 0;
    this.playerGrounded = true;
    this.camOrbitYaw = Math.PI;
    this.camOrbitPitch = 0.22;
    this.vlogMode = false;
    this.phase = 'playing';
    this.snapCameraToActor();
    document.body.dataset.state = 'playing';
    this.sound.setPaused(false);
    this.sound.playAnthem(true);
    this.sound.playGoldChime(1.0);
    this.emitHud();
  }

  public returnToTitle(): void {
    this.cancelMission();
    this.activeVehicle = null;
    this.autoRunActive = false;
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 22;
    this.playerYaw = -0.22;
    this.vlogMode = false;
    this.phase = 'title';
    this.sheru.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.sheru.root.rotation.y = -0.22;
    this.camera.position.set(-1.9, 1.62, 27.1);
    _camCurrentLook.set(-0.75, 1.32, 21.5);
    this.camera.lookAt(_camCurrentLook);
    document.body.dataset.state = 'title';
    this.sound.stopAnthem();
    this.sound.setPaused(true);
    this.emitHud();
  }

  public setVirtualInput(input: {
    moveX?: number;
    moveY?: number;
    sprint?: boolean;
    drift?: boolean;
    ascend?: boolean;
    descend?: boolean;
  }): void {
    if (input.moveX !== undefined) this.virtualMoveX = input.moveX;
    if (input.moveY !== undefined) this.virtualMoveY = input.moveY;
    if (input.sprint !== undefined) this.virtualSprint = input.sprint;
    if (input.drift !== undefined) this.virtualDrift = input.drift;
    if (input.ascend !== undefined) this.virtualAscend = input.ascend;
    if (input.descend !== undefined) this.virtualDescend = input.descend;
  }

  public triggerJumpOrDriftTap(): void {
    if (this.phase !== 'playing') return;
    if (!this.activeVehicle && this.playerGrounded) {
      this.playerVy = 8.4;
      this.playerGrounded = false;
      this.sound.playJump();
    }
  }

  public toggleSunglasses(): void {
    this.sunglassesOn = !this.sunglassesOn;
    this.sheru.setSunglasses(this.sunglassesOn);
    this.sound.playGoldChime(this.sunglassesOn ? 1.25 : 0.9);
    this.emitHud();
  }

  public setBodyguardsEnabled(enabled: boolean): void {
    this.bodyguardsEnabled = enabled;
    this.sound.playGoldChime(enabled ? 1.15 : 0.85);
    this.emitHud();
  }

  public toggleAudioMute(): void {
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    this.emitHud();
  }

  public toggleAnthemMusic(): void {
    this.sound.unlock();
    const playing = this.sound.toggleAnthem();
    this.callbacks.onFlexToast({
      id: this.toastIdCounter++,
      quote: playing ? 'Sheru Bhai Anthem Playing!' : 'Sheru Bhai Anthem Paused',
      subtext: playing ? 'Legendary Boss Music ON · Press [B] to Pause' : 'Press [B] or tap Play Song anytime',
    });
    this.emitHud();
  }

  public toggleAutoRun(): void {
    if (this.phase !== 'playing' || this.activeVehicle) return;
    this.sound.unlock();
    this.autoRunActive = !this.autoRunActive;
    this.sound.playGoldChime(this.autoRunActive ? 1.2 : 0.85);
    this.emitHud();
  }

  public async loadCustomSheruGlbFile(file: File): Promise<void> {
    try {
      const buffer = await file.arrayBuffer();
      const clips = await this.sheru.loadGlbFromBuffer(buffer, true);
      this.sound.playMissionFanfare();
      this.callbacks.onFlexToast({
        id: this.toastIdCounter++,
        quote: '3D Rigged Sheru Bhai Loaded!',
        subtext:
          clips.length > 0
            ? `Saved permanently · Clips: ${clips.slice(0, 5).join(', ')}`
            : 'Saved permanently in browser storage',
      });
      this.emitHud();
    } catch {
      this.callbacks.onFlexToast({
        id: this.toastIdCounter++,
        quote: 'Could Not Load Model File',
        subtext: 'Please choose a valid binary .glb file (sheru_bhai_rigged.glb)',
      });
    }
  }

  public setVlogMode(enabled: boolean, angle?: VlogAngle): void {
    this.vlogMode = enabled;
    if (angle) this.vlogAngle = angle;
    if (enabled) {
      const focusX = this.activeVehicle?.carState?.x ?? this.activeVehicle?.jetState?.x ?? this.playerX;
      const focusY = this.activeVehicle?.carState?.y ?? this.activeVehicle?.jetState?.y ?? this.playerY;
      const focusZ = this.activeVehicle?.carState?.z ?? this.activeVehicle?.jetState?.z ?? this.playerZ;
      const focusYaw = this.activeVehicle?.carState?.yaw ?? this.activeVehicle?.jetState?.yaw ?? this.playerYaw;
      if (this.vlogAngle === 'selfie') {
        const dist = this.activeVehicle ? 6.5 : 2.35;
        this.camera.position.set(
          focusX + Math.sin(focusYaw) * dist,
          focusY + (this.activeVehicle ? 2.1 : 1.56),
          focusZ + Math.cos(focusYaw) * dist
        );
        _camCurrentLook.set(focusX, focusY + 1.48, focusZ);
        this.camera.lookAt(_camCurrentLook);
      }
    }
    this.sound.playGoldChime(1.1);
    this.emitHud();
  }

  public setVlogAngle(angle: VlogAngle): void {
    this.vlogAngle = angle;
    if (this.vlogMode && angle === 'selfie') {
      const focusX = this.activeVehicle?.carState?.x ?? this.activeVehicle?.jetState?.x ?? this.playerX;
      const focusY = this.activeVehicle?.carState?.y ?? this.activeVehicle?.jetState?.y ?? this.playerY;
      const focusZ = this.activeVehicle?.carState?.z ?? this.activeVehicle?.jetState?.z ?? this.playerZ;
      const focusYaw = this.activeVehicle?.carState?.yaw ?? this.activeVehicle?.jetState?.yaw ?? this.playerYaw;
      const dist = this.activeVehicle ? 6.5 : 2.15;
      this.camera.position.set(
        focusX + Math.sin(focusYaw) * dist,
        focusY + (this.activeVehicle ? 2.1 : 1.54),
        focusZ + Math.cos(focusYaw) * dist
      );
      _camCurrentLook.set(focusX, focusY + 1.46, focusZ);
      this.camera.lookAt(_camCurrentLook);
    }
    this.emitHud();
  }

  public captureVlogPhoto(caption: string): string {
    // Render cleanly right before reading buffer
    this.renderer.render(this.scene, this.camera);
    const srcCanvas = this.renderer.domElement;
    const out = document.createElement('canvas');
    out.width = srcCanvas.width;
    out.height = srcCanvas.height;
    const ctx = out.getContext('2d')!;
    ctx.drawImage(srcCanvas, 0, 0);

    // Subtle luxury golden border & viral caption stamp
    const w = out.width;
    const h = out.height;
    ctx.strokeStyle = 'rgba(245, 198, 76, 0.85)';
    ctx.lineWidth = Math.max(4, Math.floor(w * 0.004));
    ctx.strokeRect(16, 16, w - 32, h - 32);

    if (caption.trim()) {
      ctx.fillStyle = 'rgba(11, 9, 7, 0.78)';
      const barH = Math.max(54, Math.floor(h * 0.095));
      ctx.fillRect(24, h - barH - 28, w - 48, barH);
      ctx.fillStyle = '#f5c64c';
      ctx.font = `700 ${Math.max(20, Math.floor(w * 0.024))}px Cinzel, Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(caption.trim(), w * 0.5, h - barH * 0.5 - 28);
    }

    this.sound.playGoldChime(1.4);
    return out.toDataURL('image/png');
  }

  public setTimeOfDay(preset: TimeOfDayPreset): void {
    this.timeOfDay = preset;
    if (preset === 'noon') {
      const sky = new THREE.Color(0x6eb6eb);
      this.scene.background = sky;
      this.scene.fog = new THREE.FogExp2(0x6eb6eb, 0.00068);
      this.sunLight.color.setHex(0xfff1d4);
      this.sunLight.intensity = 1.48;
      this.sunLight.position.set(65, 95, 55);
      this.hemiLight.color.setHex(0xcce6ff);
      this.hemiLight.groundColor.setHex(0x524634);
      this.hemiLight.intensity = 0.62;
      this.scene.environmentIntensity = 0.55;
      this.world.emissiveWindowsMat.emissiveIntensity = 0.65;
      this.starField.visible = false;
      this.renderer.toneMappingExposure = 0.96;
    } else if (preset === 'sunset') {
      const sky = new THREE.Color(0xd97d48);
      this.scene.background = sky;
      this.scene.fog = new THREE.FogExp2(0xd97d48, 0.00082);
      this.sunLight.color.setHex(0xffae52);
      this.sunLight.intensity = 1.78;
      this.sunLight.position.set(-110, 34, 65);
      this.hemiLight.color.setHex(0xffcc88);
      this.hemiLight.groundColor.setHex(0x4b2f28);
      this.hemiLight.intensity = 0.58;
      this.scene.environmentIntensity = 0.5;
      this.world.emissiveWindowsMat.emissiveIntensity = 1.45;
      this.starField.visible = false;
      this.renderer.toneMappingExposure = 0.98;
    } else {
      const sky = new THREE.Color(0x091024);
      this.scene.background = sky;
      this.scene.fog = new THREE.FogExp2(0x091024, 0.0009);
      this.sunLight.color.setHex(0x9ab8ff);
      this.sunLight.intensity = 0.95;
      this.sunLight.position.set(55, 80, -45);
      this.hemiLight.color.setHex(0x3a528a);
      this.hemiLight.groundColor.setHex(0x281e12);
      this.hemiLight.intensity = 0.55;
      this.scene.environmentIntensity = 0.42;
      this.world.emissiveWindowsMat.emissiveIntensity = 2.8;
      this.starField.visible = true;
      this.renderer.toneMappingExposure = 1.06;
    }

    // Boost vehicle LEDs at night
    this.vehicles.forEach((v) => {
      v.rig.headlightMat.emissiveIntensity = preset === 'night' ? 3.4 : 1.7;
    });
    this.emitHud();
  }

  public fastTravel(zoneId: ZoneId): void {
    const zDef = ZONES.find((z) => z.id === zoneId);
    if (!zDef) return;
    this.sound.unlock();

    // If flying the jet, exit gently onto ground unless traveling to runway
    if (this.activeVehicle && this.activeVehicle.type === 'jet') {
      this.activeVehicle = null;
    }

    const groundY = getGroundHeightAt(zDef.x, zDef.z, zDef.y);
    if (this.activeVehicle && this.activeVehicle.carState) {
      this.activeVehicle.carState.x = zDef.x;
      this.activeVehicle.carState.y = groundY;
      this.activeVehicle.carState.z = zDef.z;
      this.activeVehicle.carState.yaw = zDef.facing;
      this.activeVehicle.carState.speed = 0;
      this.activeVehicle.carState.vx = 0;
      this.activeVehicle.carState.vz = 0;
      this.activeVehicle.rig.root.position.set(zDef.x, groundY, zDef.z);
      this.activeVehicle.rig.root.rotation.y = zDef.facing;
      this.activeVehicle.rig.bodyTilt.rotation.set(0, 0, 0);
      this.activeVehicle.rig.root.updateMatrixWorld(true);
      this.playerX = zDef.x;
      this.playerY = groundY;
      this.playerZ = zDef.z;
      this.playerYaw = zDef.facing;
      this.camOrbitYaw = 0;
      this.camOrbitPitch = 0.22;
    } else {
      this.playerX = zDef.x;
      this.playerY = groundY;
      this.playerZ = zDef.z;
      this.playerYaw = zDef.facing;
      this.playerVy = 0;
      this.camOrbitYaw = zDef.facing;
      this.camOrbitPitch = 0.2;
    }

    this.snapCameraToActor();
    this.triggerShimmerAt(zDef.x, groundY + 0.2, zDef.z);
    this.sound.playGoldChime(1.2);
    this.emitHud();
  }

  public spawnVehicleFromGarage(type: VehicleType): void {
    this.sound.unlock();
    if (type === 'jet') {
      // Teleport right next to the Private Jet on the Runway Tarmac
      this.activeVehicle = null;
      const jet = this.vehicles.find((v) => v.type === 'jet');
      if (jet && jet.jetState) {
        jet.jetState.x = 168;
        jet.jetState.y = 0;
        jet.jetState.z = 96;
        jet.jetState.yaw = 0;
        jet.jetState.pitch = 0;
        jet.jetState.roll = 0;
        jet.jetState.speed = 0;
        jet.jetState.airborne = false;
        jet.rig.root.position.set(168, 0, 96);
        jet.rig.root.rotation.set(0, 0, 0);
        jet.rig.root.updateMatrixWorld(true);
      }
      this.playerX = 160;
      this.playerY = 0;
      this.playerZ = 95;
      this.playerYaw = Math.PI * 0.5;
      this.camOrbitYaw = Math.PI * 0.5;
      this.camOrbitPitch = 0.2;
      this.snapCameraToActor();
      this.triggerShimmerAt(168, 0.3, 96);
      this.sound.playGoldChime(1.3);
      this.callbacks.onFlexToast({
        id: this.toastIdCounter++,
        quote: 'Sheru Air One Ready for Takeoff!',
        subtext: 'Board with [E] · Hold [W] + [Space] to Climb',
      });
      this.emitHud();
      return;
    }

    // Summon requested supercar right in front of Sheru Bhai!
    const baseX = this.activeVehicle?.carState?.x ?? this.playerX;
    const baseZ = this.activeVehicle?.carState?.z ?? this.playerZ;
    const baseYaw = this.activeVehicle?.carState?.yaw ?? this.playerYaw;
    const spawnX = baseX + Math.sin(baseYaw) * 6.5;
    const spawnZ = baseZ + Math.cos(baseYaw) * 6.5;
    const spawnY = getGroundHeightAt(spawnX, spawnZ, this.playerY);

    let target = this.vehicles.find((v) => v.type === type);
    if (!target) {
      const rig = createVehicleRig(type, this.textures.contactShadow);
      this.scene.add(rig.root);
      target = {
        id: `car_${type}`,
        type,
        rig,
        carState: {
          x: spawnX,
          y: spawnY,
          z: spawnZ,
          yaw: baseYaw,
          speed: 0,
          vx: 0,
          vz: 0,
          steerAngle: 0,
          bodyRoll: 0,
          bodyPitch: 0,
          nitroCharge: 100,
          isDrifting: false,
          nitroActive: false,
        },
      };
      this.vehicles.push(target);
    } else if (target.carState) {
      target.carState.x = spawnX;
      target.carState.y = spawnY;
      target.carState.z = spawnZ;
      target.carState.yaw = baseYaw;
      target.carState.speed = 0;
      target.carState.vx = 0;
      target.carState.vz = 0;
    }

    target.rig.root.position.set(spawnX, spawnY, spawnZ);
    target.rig.root.rotation.y = baseYaw;
    target.rig.bodyTilt.rotation.set(0, 0, 0);
    target.rig.root.updateMatrixWorld(true);

    // Auto-exit current vehicle if different, so player can admire or hop right in
    if (this.activeVehicle && this.activeVehicle !== target) {
      this.activeVehicle = null;
      this.playerX = baseX;
      this.playerZ = baseZ;
      this.camOrbitYaw = baseYaw;
      this.snapCameraToActor();
    }

    this.triggerShimmerAt(spawnX, spawnY + 0.2, spawnZ);
    this.sound.playGoldChime(1.28);
    this.callbacks.onFlexToast({
      id: this.toastIdCounter++,
      quote: `${VEHICLE_SPECS[type].name} Delivered!`,
      subtext: 'Press [E] to Drive · 100% Real Metallic Clearcoat',
    });
    this.emitHud();
  }

  public toggleEnterExitVehicle(): void {
    if (this.phase !== 'playing') return;
    if (this.activeVehicle) {
      // Exit vehicle cleanly beside left door
      const vx = this.activeVehicle.carState?.x ?? this.activeVehicle.jetState?.x ?? this.playerX;
      const vz = this.activeVehicle.carState?.z ?? this.activeVehicle.jetState?.z ?? this.playerZ;
      const vyaw = this.activeVehicle.carState?.yaw ?? this.activeVehicle.jetState?.yaw ?? this.playerYaw;
      const offsetDist = this.activeVehicle.type === 'jet' ? 5.2 : 2.8;
      this.playerX = vx - Math.cos(vyaw) * offsetDist;
      this.playerZ = vz + Math.sin(vyaw) * offsetDist;
      this.playerY = getGroundHeightAt(this.playerX, this.playerZ, this.playerY);
      this.playerVy = 0;
      this.playerGrounded = true;
      this.playerYaw = vyaw;
      this.activeVehicle = null;
      this.sound.playGoldChime(0.85);
      this.emitHud();
      return;
    }

    const nearest = this.findNearestVehicle(6.5);
    if (nearest) {
      this.autoRunActive = false;
      this.activeVehicle = nearest;
      this.sound.playGoldChime(1.22);
      if (nearest.type === 'jet') {
        this.callbacks.onFlexToast({
          id: this.toastIdCounter++,
          quote: 'Sheru Air One Cleared for Takeoff!',
          subtext: '[W] Throttle · [A/D] Steer · [Space] Climb · [Shift] Afterburner',
        });
      }
      this.emitHud();
    }
  }

  public triggerCashRain(): void {
    if (this.phase !== 'playing') return;
    this.sound.playCashRain();
    this.cashRainTimer = 1.9;
    this.flexPulse = 1.0;
    this.trauma = Math.min(1, this.trauma + 0.35);

    // Burst 110 fluttering 3D $100 bills around Sheru Bhai!
    const ox = this.activeVehicle?.carState?.x ?? this.activeVehicle?.jetState?.x ?? this.playerX;
    const oy = (this.activeVehicle?.carState?.y ?? this.activeVehicle?.jetState?.y ?? this.playerY) + 1.8;
    const oz = this.activeVehicle?.carState?.z ?? this.activeVehicle?.jetState?.z ?? this.playerZ;

    for (let i = 0; i < 110; i++) {
      const p = this.cashPool[this.cashCursor];
      this.cashCursor = (this.cashCursor + 1) % this.cashPool.length;
      const angle = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 6.8;
      p.active = true;
      p.x = ox + (Math.random() - 0.5) * 0.9;
      p.y = oy + Math.random() * 0.7;
      p.z = oz + (Math.random() - 0.5) * 0.9;
      p.vx = Math.cos(angle) * spd;
      p.vy = 4.5 + Math.random() * 5.2;
      p.vz = Math.sin(angle) * spd;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      p.rz = Math.random() * Math.PI;
      p.life = 0;
      p.maxLife = 2.0 + Math.random() * 1.4;
    }

    // Reward Aura & Net Worth boost
    let auraGain = 45;
    let wealthGain = 1_500_000_000;
    const quote = FLEX_QUOTES[this.quoteIdx % FLEX_QUOTES.length];
    this.quoteIdx++;
    let subtext = '+45 AURA · +$1.5B Viral Flex Bonus';

    // Check Rival Flex-Off challenge nearby!
    const nearRival = this.npcs.rivals.find(
      (r) => Math.hypot(ox - r.x, oz - r.z) < 11 && r.defeatedCooldown <= 0
    );
    if (nearRival) {
      nearRival.defeatedCooldown = 25;
      auraGain += 200;
      wealthGain += 15_000_000_000;
      subtext = `Out-Flexed ${nearRival.name}! +200 AURA · +$15B`;
      this.sound.playMissionFanfare();
    }

    // Check Showroom Flex-Off Mission Step 2!
    if (
      this.activeMissionDef?.id === 'showroom_flex' &&
      this.missionProgress >= 1 &&
      Math.hypot(ox + 72, oz - 78) < 26
    ) {
      this.missionProgress = 2;
      this.completeActiveMission(true);
    }

    this.auraXp += auraGain;
    this.netWorth += wealthGain;
    this.callbacks.onAuraPop(`+${auraGain} AURA!`);
    this.callbacks.onFlexToast({
      id: this.toastIdCounter++,
      quote,
      subtext,
    });
    this.emitHud();
  }

  public startMission(missionId: MissionId): void {
    const def = MISSIONS.find((m) => m.id === missionId);
    if (!def) return;
    this.cancelMission();
    this.sound.unlock();
    this.activeMissionDef = def;
    this.missionTimeRemaining = def.timeLimit;
    this.missionProgress = 0;

    // Position player smoothly near mission start (with supercar if driving mission)
    if (missionId === 'skybridge_stunt') {
      this.spawnAndBoardForMission('veneno', 64, 14, Math.PI * 0.78);
      const sampleIndices = [10, 20, 30, 40, 48];
      sampleIndices.forEach((si) => {
        const s = SKY_BRIDGE_SAMPLES[si];
        this.addMissionWaypoint(s.x, s.y + 2.4, s.z, 6.2, true);
      });
    } else if (missionId === 'waterfall_drift') {
      this.spawnAndBoardForMission('supra', -84, -22, -Math.PI * 0.65);
      const orbPts: Array<[number, number]> = [
        [-92, -16],
        [-106, -12],
        [-124, -18],
        [-134, -32],
        [-124, -56],
        [-100, -54],
        [-88, -42],
        [-84, -28],
      ];
      orbPts.forEach(([ox, oz]) => this.addMissionWaypoint(ox, 1.8, oz, 5.5, false));
    } else if (missionId === 'vip_convoy') {
      this.bodyguardsEnabled = true;
      this.spawnAndBoardForMission('cullinan', 0, 26, 0);
      const pts: Array<[number, number]> = [
        [0, 74],
        [62, 78],
        [112, 82],
        [154, 92],
      ];
      pts.forEach(([px, pz]) => this.addMissionWaypoint(px, 2.2, pz, 8.5, true));
    } else if (missionId === 'cash_drop_chase') {
      this.spawnAndBoardForMission('bugatti', 58, 78, Math.PI * 0.5);
      const cratePts: Array<[number, number]> = [
        [74, 76],
        [86, 84],
        [98, 75],
        [110, 86],
        [124, 80],
      ];
      cratePts.forEach(([cx, cz]) => this.addMissionWaypoint(cx, 1.4, cz, 6.2, false));
    } else if (missionId === 'showroom_flex') {
      this.spawnAndBoardForMission('veneno', -26, 78, -Math.PI * 0.5);
      this.addMissionWaypoint(-68, 2.2, 78, 10.5, true);
    } else if (missionId === 'downtown_sprint') {
      this.spawnAndBoardForMission('bugatti', 0, -280, Math.PI);
      const dtPts: Array<[number, number]> = [
        [0, -330],
        [34, -395],
        [34, -468],
        [-34, -468],
        [-34, -395],
        [0, -310],
      ];
      dtPts.forEach(([dx, dz]) => this.addMissionWaypoint(dx, 2.4, dz, 9.5, true));
    } else if (missionId === 'grand_prix_lap') {
      this.spawnAndBoardForMission('veneno', 380, -120, Math.PI * 0.5);
      const gpPts: Array<[number, number]> = [
        [462, -134],
        [501, -196],
        [462, -258],
        [330, -258],
        [289, -196],
        [395, -120],
      ];
      gpPts.forEach(([gx, gz]) => this.addMissionWaypoint(gx, 2.4, gz, 11.5, true));
    }

    this.sound.playGoldChime(1.25);
    this.callbacks.onFlexToast({
      id: this.toastIdCounter++,
      quote: `Mission Started: ${def.title}`,
      subtext: def.subtitle,
    });
    this.emitHud();
  }

  private spawnAndBoardForMission(type: VehicleType, x: number, z: number, yaw: number): void {
    const v = this.vehicles.find((item) => item.type === type);
    const y = getGroundHeightAt(x, z, 0);
    if (v && v.carState) {
      v.carState.x = x;
      v.carState.y = y;
      v.carState.z = z;
      v.carState.yaw = yaw;
      v.carState.speed = 0;
      v.carState.vx = 0;
      v.carState.vz = 0;
      v.carState.nitroCharge = 100;
      v.rig.root.position.set(x, y, z);
      v.rig.root.rotation.y = yaw;
      v.rig.bodyTilt.rotation.set(0, 0, 0);
      v.rig.root.updateMatrixWorld(true);
      this.autoRunActive = false;
      this.activeVehicle = v;
      this.playerX = x;
      this.playerY = y;
      this.playerZ = z;
      this.playerYaw = yaw;
      this.camOrbitYaw = 0;
      this.camOrbitPitch = 0.22;
      this.snapCameraToActor();
    }
  }

  private addMissionWaypoint(x: number, y: number, z: number, radius: number, isRing: boolean): void {
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const goldGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffd54f,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });

    if (isRing) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.24, 10, 28), goldGlowMat);
      g.add(ring);
    } else {
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), goldGlowMat);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.1, 8, 22), goldGlowMat);
      halo.rotation.x = Math.PI / 2;
      g.add(orb, halo);
    }

    // Tall vertical golden sky-beacon beam so waypoints are readable across the entire island!
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.45, 36, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffd54f,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 18;
    g.add(beam);

    this.missionGroup.add(g);
    this.missionWaypoints.push({ x, y, z, radius, isRing, collected: false, mesh: g });
  }

  public cancelMission(): void {
    this.activeMissionDef = null;
    this.missionTimeRemaining = 0;
    this.missionProgress = 0;
    while (this.missionGroup.children.length > 0) {
      this.missionGroup.remove(this.missionGroup.children[0]);
    }
    this.missionWaypoints = [];
    this.emitHud();
  }

  private completeActiveMission(success: boolean): void {
    const def = this.activeMissionDef;
    if (!def) return;
    const timeUsed = Math.max(1, Math.round(def.timeLimit - this.missionTimeRemaining));
    if (success) {
      this.netWorth += def.rewardWealth;
      this.auraXp += def.rewardAura;
      this.completedMissions.add(def.id);
      this.sound.playMissionFanfare();
      this.callbacks.onAuraPop(`+${def.rewardAura} AURA!`);
    } else {
      this.sound.playGoldChime(0.65);
    }
    this.cancelMission();
    this.callbacks.onMissionResult({
      missionId: def.id,
      title: def.title,
      success,
      rewardWealth: success ? def.rewardWealth : 0,
      rewardAura: success ? def.rewardAura : 0,
      timeUsed,
    });
    this.emitHud();
  }

  private triggerShimmerAt(x: number, y: number, z: number): void {
    this.shimmerRing.position.set(x, y, z);
    this.shimmerTimer = 0.85;
  }

  private findNearestVehicle(maxDist: number): DrivableEntity | null {
    let best: DrivableEntity | null = null;
    let bestDist = maxDist;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      const vx = v.carState?.x ?? v.jetState?.x ?? 0;
      const vz = v.carState?.z ?? v.jetState?.z ?? 0;
      const d = Math.hypot(this.playerX - vx, this.playerZ - vz);
      const threshold = v.type === 'jet' ? maxDist + 4.5 : maxDist;
      if (d < threshold && d < bestDist + 4.5) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  // =========================================================================
  // MAIN SIMULATION LOOP (GPU rAF vs Software-WebGL afterDraw Pacing)
  // =========================================================================
  private scheduleNextFrame(): void {
    if (!this.running) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (!this.running) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (!this.running) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.phase !== 'paused') {
      this.elapsed += dt;
      this.stepSimulation(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private stepSimulation(dt: number): void {
    // Passive trillionaire empire income ticking smoothly upward during gameplay
    if (this.phase === 'playing') {
      this.netWorth += 1_250_000 * dt;
    }

    // Vault Door proximity automation + hydraulic rumble
    const actorX = this.activeVehicle?.carState?.x ?? this.activeVehicle?.jetState?.x ?? this.playerX;
    const actorY = this.activeVehicle?.carState?.y ?? this.activeVehicle?.jetState?.y ?? this.playerY;
    const actorZ = this.activeVehicle?.carState?.z ?? this.activeVehicle?.jetState?.z ?? this.playerZ;

    const vaultTarget = computeVaultDoorTarget(actorX, actorZ);
    if (vaultTarget > 0.5 && !this.vaultDoorSoundPlayed && this.phase === 'playing') {
      this.sound.playVaultDoor();
      this.vaultDoorSoundPlayed = true;
    } else if (vaultTarget < 0.5) {
      this.vaultDoorSoundPlayed = false;
    }
    this.vaultDoorOpen += (vaultTarget - this.vaultDoorOpen) * (1 - Math.exp(-3.8 * dt));

    const palaceTarget = this.phase === 'playing' ? computePalaceDoorTarget(actorX, actorZ) : 0;
    this.palaceDoorOpen += (palaceTarget - this.palaceDoorOpen) * (1 - Math.exp(-4.6 * dt));

    // Update world animated landmarks
    this.world.updateWorld(dt, this.elapsed, this.vaultDoorOpen, this.palaceDoorOpen);

    // Update shimmer ring
    if (this.shimmerTimer > 0) {
      this.shimmerTimer = Math.max(0, this.shimmerTimer - dt);
      const t = 1 - this.shimmerTimer / 0.85;
      this.shimmerRing.scale.setScalar(1 + t * 2.1);
      (this.shimmerRing.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9;
    } else {
      (this.shimmerRing.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    // Decay flex pulse & camera trauma
    this.cashRainTimer = Math.max(0, this.cashRainTimer - dt);
    this.flexPulse = Math.max(0, this.flexPulse - dt * 1.15);
    this.trauma = Math.max(0, this.trauma - dt * 1.8);
    this.vaultPedestalCooldown = Math.max(0, this.vaultPedestalCooldown - dt);

    // Step player or active vehicle
    let animState: SheruAnimState = 'idle';
    let speedRatio = 0;

    if (this.phase === 'playing') {
      if (this.activeVehicle) {
        animState = 'driving';
        this.stepActiveVehicle(dt);
      } else {
        const res = this.stepOnFootPlayer(dt);
        animState = res.animState;
        speedRatio = res.speedRatio;
      }

      // Passive falling $100-bill catch when Sheru Bhai stands right underneath any Money Tree
      if (!this.activeVehicle) {
        for (const tree of this.world.moneyTrees) {
          const dx = this.playerX - tree.x;
          const dz = this.playerZ - tree.z;
          const catchRadius = 5.6 * tree.scale;
          if (dx * dx + dz * dz < catchRadius * catchRadius) {
            this.netWorth += 350_000 * dt;
            this.auraXp += 1.6 * dt;
            break;
          }
        }
      }

      // Check Colossal Sheru Bhai Reserve Cash Mountain Swim / Aura Recharge (Front Pedestal or 24m Sovereign Mountain!)
      const distFrontPedestal = Math.hypot(this.playerX - 0, this.playerZ - RESERVE_BOUNDS.pedestalZ);
      const distMegaMountain = Math.hypot(this.playerX - 0, this.playerZ - RESERVE_BOUNDS.megaMountainZ);
      if (
        !this.activeVehicle &&
        (distFrontPedestal < 7.2 || distMegaMountain < 23.5) &&
        this.vaultPedestalCooldown <= 0
      ) {
        this.vaultPedestalCooldown = 14;
        this.auraXp += 150;
        this.netWorth += 5_000_000_000;
        this.triggerCashRain();
        this.callbacks.onFlexToast({
          id: this.toastIdCounter++,
          quote: 'SHERU BHAI RESERVE — TRILLION-DOLLAR AURA RECHARGE!',
          subtext: '+150 AURA · +$5B Sovereign Cash Mountain Swim',
        });
      }

      // Update active mission & cargo drops
      this.stepMission(dt);
      this.stepCargoDrops(dt);
    } else {
      // Title screen: Sheru Bhai stands heroically facing the camera (+Z) with Gold Palace & Red Veneno behind him!
      this.sheru.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.sheru.root.rotation.y = -0.22;
      animState = 'idle';
    }

    // Update Sheru Bhai rig animation (GLB AnimationMixer or procedural fallback)
    if (this.activeVehicle) {
      const rig = this.activeVehicle.rig;
      const worldSeat = rig.seatOffset.clone().applyMatrix4(rig.root.matrixWorld);
      this.sheru.root.position.copy(worldSeat);
      this.sheru.root.rotation.y = this.activeVehicle.carState?.yaw ?? this.activeVehicle.jetState?.yaw ?? 0;
      this.sheru.setDrivingHidden(true);
      this.sheru.root.visible = this.sheru.isGlbLoaded() ? false : this.activeVehicle.type !== 'jet';
    } else {
      this.sheru.setDrivingHidden(false);
      this.sheru.root.visible = true;
      this.sheru.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.sheru.root.rotation.y = this.phase === 'title' ? -0.22 : this.playerYaw;
    }
    this.sheru.updateAnimation(dt, this.elapsed, animState, speedRatio, this.flexPulse);

    // Update NPCs, Bodyguards & Convoy Sedans
    const curX = this.activeVehicle?.carState?.x ?? this.activeVehicle?.jetState?.x ?? this.playerX;
    const curY = this.activeVehicle?.carState?.y ?? this.activeVehicle?.jetState?.y ?? this.playerY;
    const curZ = this.activeVehicle?.carState?.z ?? this.activeVehicle?.jetState?.z ?? this.playerZ;
    const curYaw = this.activeVehicle?.carState?.yaw ?? this.activeVehicle?.jetState?.yaw ?? this.playerYaw;

    const npcRes = this.npcs.update(
      dt,
      this.elapsed,
      curX,
      curY,
      curZ,
      curYaw,
      Boolean(this.activeVehicle),
      this.activeVehicle?.type === 'jet',
      this.bodyguardsEnabled,
      this.cashRainTimer > 0.1,
      (cheerCount) => {
        if (this.phase === 'playing') {
          const bonus = cheerCount * 8;
          this.auraXp += bonus;
          this.callbacks.onAuraPop(`+${bonus} AURA! Crowd Hype`);
        }
      }
    );
    this.nearRivalName = npcRes.nearRival ? npcRes.nearRival.name : null;

    // Update pooled particles
    this.updateParticles(dt);

    // Update continuous engine / drift / beat audio
    const inCarSpeedNorm = this.activeVehicle?.carState
      ? Math.min(1, Math.abs(this.activeVehicle.carState.speed) / 50)
      : this.activeVehicle?.jetState
        ? Math.min(1, this.activeVehicle.jetState.speed / 80)
        : 0;
    this.sound.updateContinuous(
      dt,
      Boolean(this.activeVehicle),
      this.activeVehicle?.type === 'jet',
      inCarSpeedNorm,
      Boolean(this.activeVehicle?.carState?.isDrifting),
      Boolean(this.activeVehicle?.carState?.nitroActive),
      this.phase === 'playing'
    );

    // Update camera smoothly
    this.updateCamera(dt);

    // Throttled HUD updates (<= 10Hz) so React never lags WebGL
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.12) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private stepOnFootPlayer(dt: number): { animState: SheruAnimState; speedRatio: number } {
    let moveForward = 0;
    let moveRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    moveForward += this.virtualMoveY;
    moveRight += this.virtualMoveX;

    // Pulling backward cancels 1-click Auto-Run naturally
    if (this.autoRunActive && (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.virtualMoveY < -0.35)) {
      this.autoRunActive = false;
    }

    if (this.autoRunActive) {
      moveForward = Math.max(moveForward, 1);
    }

    const inputLen = Math.hypot(moveForward, moveRight);
    const sprinting =
      this.autoRunActive || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint;
    const speed = sprinting ? 13.5 : 7.4;

    if (inputLen > 0.08) {
      const nf = moveForward / Math.max(1, inputLen);
      const nr = moveRight / Math.max(1, inputLen);

      // Move relative to camera horizontal direction
      this.camera.getWorldDirection(_forwardVec);
      _forwardVec.y = 0;
      if (_forwardVec.lengthSq() < 0.001) _forwardVec.set(0, 0, -1);
      _forwardVec.normalize();
      _rightVec.set(-_forwardVec.z, 0, _forwardVec.x);

      const dx = _forwardVec.x * nf + _rightVec.x * nr;
      const dz = _forwardVec.z * nf + _rightVec.z * nr;
      const dLen = Math.hypot(dx, dz) || 1;
      const vx = (dx / dLen) * speed * Math.min(1, inputLen);
      const vz = (dz / dLen) * speed * Math.min(1, inputLen);

      this.playerX += vx * dt;
      this.playerZ += vz * dt;

      const desiredYaw = Math.atan2(vx, vz);
      let diff = desiredYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-12 * dt));
    }

    // Resolve world collisions
    const colliders = buildWorldColliders(this.vaultDoorOpen);
    const col = resolveCircleAabbCollisions(this.playerX, this.playerZ, this.playerY, 0.72, colliders);
    this.playerX = col.x;
    this.playerZ = col.z;

    // Gravity & ground clamping
    this.playerVy -= 22 * dt;
    this.playerY += this.playerVy * dt;
    const floorY = getGroundHeightAt(this.playerX, this.playerZ, this.playerY);
    if (this.playerY <= floorY) {
      this.playerY = floorY;
      this.playerVy = 0;
      this.playerGrounded = true;
    }

    let animState: SheruAnimState = 'idle';
    if (this.cashRainTimer > 0.1) {
      animState = this.cashRainTimer > 0.85 ? 'cashSpray' : 'flex';
    } else if (!this.playerGrounded) {
      animState = 'jump';
    } else if (inputLen > 0.1) {
      animState = sprinting ? 'sprint' : 'walk';
    }

    return { animState, speedRatio: Math.min(1, inputLen) };
  }

  private stepActiveVehicle(dt: number): void {
    const v = this.activeVehicle;
    if (!v) return;

    let throttle = 0;
    let steer = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer -= 1;

    throttle = Math.max(-1, Math.min(1, throttle + this.virtualMoveY));
    steer = Math.max(-1, Math.min(1, steer - this.virtualMoveX));

    const nitro = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint;
    const handbrake = this.keys.has('Space') || this.virtualDrift;

    if (v.type === 'jet' && v.jetState) {
      const ascend = this.keys.has('Space') || this.keys.has('KeyQ') || this.virtualAscend;
      const descend = this.keys.has('KeyC') || this.keys.has('ControlLeft') || this.virtualDescend;
      v.jetState = stepJetPhysics(v.jetState, { throttle, steer, ascend, descend, boost: nitro }, dt);

      v.rig.root.position.set(v.jetState.x, v.jetState.y, v.jetState.z);
      v.rig.root.rotation.order = 'YXZ';
      v.rig.root.rotation.y = v.jetState.yaw;
      v.rig.root.rotation.x = -v.jetState.pitch;
      v.rig.root.rotation.z = v.jetState.roll;

      v.rig.nitroFlames.forEach((f) => {
        f.visible = v.jetState!.speed > 18 || nitro;
        if (f.visible) {
          f.scale.set(1, 0.8 + Math.random() * 0.55 + (nitro ? 0.6 : 0), 1);
        }
      });

      this.playerX = v.jetState.x;
      this.playerY = v.jetState.y;
      this.playerZ = v.jetState.z;
      this.playerYaw = v.jetState.yaw;
      return;
    }

    if (v.carState) {
      const spec = VEHICLE_SPECS[v.type];
      const next = stepVehiclePhysics(v.carState, { throttle, steer, handbrake, nitro }, spec, dt);

      // Collision bounce against walls/cliffs
      const colliders = buildWorldColliders(this.vaultDoorOpen);
      const col = resolveCircleAabbCollisions(next.x, next.z, next.y, 2.15, colliders);
      if (col.hit) {
        next.x = col.x;
        next.z = col.z;
        next.speed *= -0.35;
        next.vx *= -0.35;
        next.vz *= -0.35;
        this.trauma = Math.min(1, this.trauma + 0.25);
      }
      v.carState = next;

      // Apply transform, suspension body roll/pitch, spinning alloy wheels & steering angle
      v.rig.root.position.set(next.x, next.y, next.z);
      v.rig.root.rotation.y = next.yaw;
      v.rig.bodyTilt.rotation.z = next.bodyRoll;
      v.rig.bodyTilt.rotation.x = next.bodyPitch;

      const wheelSpin = next.speed * dt * 2.2;
      v.rig.wheels.forEach((w) => {
        w.rotation.x += wheelSpin;
      });
      v.rig.frontWheelPivots.forEach((p) => {
        p.rotation.y = next.steerAngle;
      });

      // Nitro exhaust flames + tire drift smoke puffs!
      v.rig.nitroFlames.forEach((f) => {
        f.visible = next.nitroActive;
        if (f.visible) {
          f.scale.set(1, 0.75 + Math.random() * 0.65, 1);
        }
      });

      if (next.isDrifting) {
        this.spawnDriftSmoke(next.x, next.y + 0.25, next.z, next.yaw);
        this.auraXp += 14 * dt;
        this.netWorth += 25_000_000 * dt;
      }

      // Subtle VIP strobe flash on Executive Sedan
      if (v.rig.strobeBars) {
        const flash = Math.floor(this.elapsed * 9) % 2 === 0;
        v.rig.strobeBars[0].visible = flash;
        v.rig.strobeBars[1].visible = !flash;
      }

      this.playerX = next.x;
      this.playerY = next.y;
      this.playerZ = next.z;
      this.playerYaw = next.yaw;
    }
  }

  private spawnDriftSmoke(x: number, y: number, z: number, yaw: number): void {
    const backX = x - Math.sin(yaw) * 1.7;
    const backZ = z - Math.cos(yaw) * 1.7;
    const p = this.smokePool[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % this.smokePool.length;
    p.active = true;
    p.x = backX + (Math.random() - 0.5) * 1.4;
    p.y = y;
    p.z = backZ + (Math.random() - 0.5) * 1.4;
    p.vx = (Math.random() - 0.5) * 1.8;
    p.vy = 1.1 + Math.random() * 1.4;
    p.vz = (Math.random() - 0.5) * 1.8;
    p.scale = 0.55;
    p.life = 0;
    p.maxLife = 0.75;
  }

  private stepMission(dt: number): void {
    if (!this.activeMissionDef) return;
    this.missionTimeRemaining -= dt;
    if (this.missionTimeRemaining <= 0) {
      this.completeActiveMission(false);
      return;
    }

    const px = this.activeVehicle?.carState?.x ?? this.activeVehicle?.jetState?.x ?? this.playerX;
    const py = this.activeVehicle?.carState?.y ?? this.activeVehicle?.jetState?.y ?? this.playerY;
    const pz = this.activeVehicle?.carState?.z ?? this.activeVehicle?.jetState?.z ?? this.playerZ;

    for (let i = 0; i < this.missionWaypoints.length; i++) {
      const wp = this.missionWaypoints[i];
      if (wp.collected) continue;
      wp.mesh.rotation.y = this.elapsed * 1.8;

      const dist = Math.hypot(px - wp.x, pz - wp.z);
      const distY = Math.abs(py - wp.y);
      if (dist <= wp.radius && distY <= 8) {
        wp.collected = true;
        wp.mesh.visible = false;
        this.missionProgress++;
        this.sound.playGoldChime(1 + this.missionProgress * 0.08);
        this.callbacks.onAuraPop(`CHECKPOINT ${this.missionProgress}/${this.activeMissionDef.targetCount}`);

        if (this.activeMissionDef.id === 'showroom_flex' && this.missionProgress === 1) {
          this.callbacks.onFlexToast({
            id: this.toastIdCounter++,
            quote: 'Arrived at Showroom! Fire Cash Rain [F] Now!',
            subtext: 'Out-Flex Raja Goldie to claim $60B + 600 AURA!',
          });
        } else if (this.missionProgress >= this.activeMissionDef.targetCount) {
          this.completeActiveMission(true);
          return;
        }
      }
    }
  }

  private stepCargoDrops(dt: number): void {
    this.cargoDropTimer -= dt;
    if (this.cargoDropTimer <= 0 && this.cargoCrates.filter((c) => c.active).length < 3) {
      this.cargoDropTimer = 18;
      const crateGroup = new THREE.Group();
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 1.5, 2.1),
        new THREE.MeshStandardMaterial({
          color: 0xffcc42,
          emissive: 0x854d0e,
          emissiveIntensity: 0.45,
          metalness: 0.85,
          roughness: 0.25,
        })
      );
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(1.8, 0.12, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0x34d399 })
      );
      halo.rotation.x = Math.PI / 2;
      crateGroup.add(box, halo);

      const cx = 68 + Math.random() * 54;
      const cz = 74 + Math.random() * 14;
      crateGroup.position.set(cx, 38, cz);
      this.scene.add(crateGroup);
      this.cargoCrates.push({ mesh: crateGroup, x: cx, y: 38, z: cz, active: true, isMissionCrate: false });
    }

    for (let i = 0; i < this.cargoCrates.length; i++) {
      const c = this.cargoCrates[i];
      if (!c.active) continue;
      if (c.y > 0.85) {
        c.y = Math.max(0.85, c.y - 9.5 * dt);
      }
      c.mesh.position.set(c.x, c.y, c.z);
      c.mesh.rotation.y = this.elapsed * 1.6;

      const d = Math.hypot(this.playerX - c.x, this.playerZ - c.z);
      if (d < 4.5 && c.y < 4.0) {
        c.active = false;
        c.mesh.visible = false;
        this.netWorth += 10_000_000_000;
        this.auraXp += 85;
        this.sound.playGoldChime(1.32);
        this.callbacks.onAuraPop('+$10B CARGO CASH CRATE!');
      }
    }
  }

  private updateParticles(dt: number): void {
    // Update Cash-Rain fluttering 3D $100 bills
    for (let i = 0; i < this.cashPool.length; i++) {
      const p = this.cashPool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.cashInstanced.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 5.8 * dt;
      p.vx *= 0.985;
      p.vz *= 0.985;
      p.x += (p.vx + Math.sin(this.elapsed * 7 + i) * 1.2) * dt;
      p.y += p.vy * dt;
      p.z += (p.vz + Math.cos(this.elapsed * 6 + i) * 1.2) * dt;
      if (p.y < 0.15) {
        p.y = 0.15;
        p.vy = 0;
        p.vx *= 0.6;
        p.vz *= 0.6;
      }
      p.rx += 4.2 * dt;
      p.ry += 3.5 * dt;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.rx, p.ry, p.rz);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      this.cashInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.cashInstanced.instanceMatrix.needsUpdate = true;

    // Update Drift Smoke puffs
    for (let i = 0; i < this.smokePool.length; i++) {
      const p = this.smokePool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.smokeInstanced.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const prog = p.life / p.maxLife;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = p.scale * (1 + prog * 2.2) * (1 - prog * 0.75);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(prog * 2, prog * 3, 0);
      _dummy.scale.setScalar(Math.max(0.01, s));
      _dummy.updateMatrix();
      this.smokeInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.smokeInstanced.instanceMatrix.needsUpdate = true;
  }

  private snapCameraToActor(): void {
    const focusX = this.activeVehicle?.carState?.x ?? this.activeVehicle?.jetState?.x ?? this.playerX;
    const focusY = this.activeVehicle?.carState?.y ?? this.activeVehicle?.jetState?.y ?? this.playerY;
    const focusZ = this.activeVehicle?.carState?.z ?? this.activeVehicle?.jetState?.z ?? this.playerZ;
    const focusYaw = this.activeVehicle?.carState?.yaw ?? this.activeVehicle?.jetState?.yaw ?? this.playerYaw;

    if (this.activeVehicle) {
      const rig = this.activeVehicle.rig;
      rig.root.updateMatrixWorld(true);
      const worldSeat = rig.seatOffset.clone().applyMatrix4(rig.root.matrixWorld);
      this.sheru.root.position.copy(worldSeat);
      this.sheru.root.rotation.y = focusYaw;
      this.sheru.setDrivingHidden(true);
      this.sheru.root.visible = this.sheru.isGlbLoaded() ? false : this.activeVehicle.type !== 'jet';
    } else {
      this.sheru.setDrivingHidden(false);
      this.sheru.root.visible = true;
      this.sheru.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.sheru.root.rotation.y = this.playerYaw;
    }

    const isJet = this.activeVehicle?.type === 'jet';
    const baseDist = (isJet ? 18.5 : this.activeVehicle ? 9.2 : 6.4) * this.camZoomScale;
    const heightOffset = isJet ? 5.6 : this.activeVehicle ? 3.2 : 2.35;
    const totalYaw = (this.activeVehicle ? focusYaw : 0) + this.camOrbitYaw;

    const pose = computeThirdPersonCameraPose({
      focusX,
      focusY,
      focusZ,
      totalYaw,
      pitch: this.camOrbitPitch,
      baseDist,
      heightOffset,
      lookAtHeight: isJet ? 2.5 : 1.45,
    });

    _camTargetPos.set(pose.camX, pose.camY, pose.camZ);
    _camLookAt.set(pose.lookX, pose.lookY, pose.lookZ);

    this.camera.position.copy(_camTargetPos);
    _camCurrentLook.copy(_camLookAt);
    this.camera.lookAt(_camCurrentLook);
  }

  private updateCamera(dt: number): void {
    const damp = 1 - Math.exp(-8.5 * dt);

    if (this.phase === 'title') {
      // Live rotating 3D showcase framing Sheru Bhai heroic full-body right-center + Red Veneno + Gold Palace behind!
      const angle = -0.18 + Math.sin(this.elapsed * 0.25) * 0.14;
      const dist = 4.05;
      _camTargetPos.set(
        this.playerX + Math.sin(angle) * dist - 0.72,
        this.playerY + 1.42 + Math.sin(this.elapsed * 0.45) * 0.06,
        this.playerZ + Math.cos(angle) * dist
      );
      _camLookAt.set(this.playerX - 0.56, this.playerY + 1.18, this.playerZ - 0.25);
      this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-4.5 * dt));
      _camCurrentLook.lerp(_camLookAt, 1 - Math.exp(-5 * dt));
      this.camera.lookAt(_camCurrentLook);
      return;
    }

    const focusX = this.activeVehicle?.carState?.x ?? this.activeVehicle?.jetState?.x ?? this.playerX;
    const focusY = this.activeVehicle?.carState?.y ?? this.activeVehicle?.jetState?.y ?? this.playerY;
    const focusZ = this.activeVehicle?.carState?.z ?? this.activeVehicle?.jetState?.z ?? this.playerZ;
    const focusYaw = this.activeVehicle?.carState?.yaw ?? this.activeVehicle?.jetState?.yaw ?? this.playerYaw;

    // Vlog / Reel Cinematic Camera Mode
    if (this.vlogMode) {
      if (this.vlogAngle === 'selfie') {
        const dist = this.activeVehicle ? 6.5 : 2.35;
        _camTargetPos.set(
          focusX + Math.sin(focusYaw) * dist,
          focusY + (this.activeVehicle ? 2.1 : 1.56),
          focusZ + Math.cos(focusYaw) * dist
        );
        _camLookAt.set(focusX, focusY + 1.48, focusZ);
      } else {
        const orbitA = this.elapsed * 0.55;
        const dist = this.activeVehicle ? 9.5 : 4.2;
        _camTargetPos.set(
          focusX + Math.sin(orbitA) * dist,
          focusY + 1.85,
          focusZ + Math.cos(orbitA) * dist
        );
        _camLookAt.set(focusX, focusY + 1.25, focusZ);
      }
      this.camera.position.lerp(_camTargetPos, damp);
      _camCurrentLook.lerp(_camLookAt, damp);
      this.camera.lookAt(_camCurrentLook);
      return;
    }

    // Standard 3rd-Person Follow Camera (smoothly auto-aligns when driving/flying)
    if (this.activeVehicle && !this.pointerDragging) {
      this.camOrbitYaw += (0 - this.camOrbitYaw) * (1 - Math.exp(-3.2 * dt));
    }

    // Optional keyboard vertical look tilt (PageUp = look high up, PageDown = look down)
    if (this.keys.has('PageUp')) {
      this.camOrbitPitch = clampCameraPitch(this.camOrbitPitch - 1.35 * dt);
    } else if (this.keys.has('PageDown')) {
      this.camOrbitPitch = clampCameraPitch(this.camOrbitPitch + 1.35 * dt);
    }

    const isJet = this.activeVehicle?.type === 'jet';
    const baseDist = (isJet ? 18.5 : this.activeVehicle ? 9.2 : 6.4) * this.camZoomScale;
    const heightOffset = isJet ? 5.6 : this.activeVehicle ? 3.2 : 2.35;
    const totalYaw = (this.activeVehicle ? focusYaw : 0) + this.camOrbitYaw;

    const pose = computeThirdPersonCameraPose({
      focusX,
      focusY,
      focusZ,
      totalYaw,
      pitch: this.camOrbitPitch,
      baseDist,
      heightOffset,
      lookAtHeight: isJet ? 2.5 : 1.45,
    });

    _camTargetPos.set(pose.camX, pose.camY, pose.camZ);
    _camLookAt.set(pose.lookX, pose.lookY, pose.lookZ);

    // Subtle trauma camera shake on Cash-Rain bass drop / collisions
    if (this.trauma > 0.01) {
      const shake = this.trauma * this.trauma * 0.42;
      _camTargetPos.x += (Math.random() - 0.5) * shake;
      _camTargetPos.y += (Math.random() - 0.5) * shake;
    }

    this.camera.position.lerp(_camTargetPos, damp);
    _camCurrentLook.lerp(_camLookAt, damp);
    this.camera.lookAt(_camCurrentLook);

    // Dynamic FOV kick during Nitro Boost or Jet Supersonic Flight
    const isNitro = Boolean(this.activeVehicle?.carState?.nitroActive);
    const speedBoostFov = isJet
      ? 62 + Math.min(14, (this.activeVehicle?.jetState?.speed ?? 0) * 0.16)
      : isNitro
        ? 72
        : this.activeVehicle
          ? 60 + Math.min(8, Math.abs(this.activeVehicle.carState?.speed ?? 0) * 0.14)
          : 58;
    if (Math.abs(this.camera.fov - speedBoostFov) > 0.1) {
      this.camera.fov += (speedBoostFov - this.camera.fov) * (1 - Math.exp(-6 * dt));
      this.camera.updateProjectionMatrix();
    }
  }

  private emitHud(): void {
    const curX = this.activeVehicle?.carState?.x ?? this.activeVehicle?.jetState?.x ?? this.playerX;
    const curY = this.activeVehicle?.carState?.y ?? this.activeVehicle?.jetState?.y ?? this.playerY;
    const curZ = this.activeVehicle?.carState?.z ?? this.activeVehicle?.jetState?.z ?? this.playerZ;
    const curYaw = this.activeVehicle?.carState?.yaw ?? this.activeVehicle?.jetState?.yaw ?? this.playerYaw;

    const nearest = this.activeVehicle ? null : this.findNearestVehicle(6.5);
    const rawSpeed = this.activeVehicle?.carState
      ? Math.abs(this.activeVehicle.carState.speed)
      : this.activeVehicle?.jetState
        ? Math.abs(this.activeVehicle.jetState.speed)
        : 0;

    let activeMission: ActiveMissionState | null = null;
    if (this.activeMissionDef) {
      const nextWp = this.missionWaypoints.find((w) => !w.collected);
      activeMission = {
        id: this.activeMissionDef.id,
        title: this.activeMissionDef.title,
        objective: this.activeMissionDef.objectiveLabel,
        progress: this.missionProgress,
        target: this.activeMissionDef.targetCount,
        timeRemaining: Math.max(0, this.missionTimeRemaining),
        waypointX: nextWp ? nextWp.x : SKY_PLATFORM_CENTER.x,
        waypointY: nextWp ? nextWp.y : 0,
        waypointZ: nextWp ? nextWp.z : SKY_PLATFORM_CENTER.z,
      };
    }

    this.callbacks.onHudUpdate({
      phase: this.phase,
      netWorth: Math.round(this.netWorth),
      auraXp: Math.round(this.auraXp),
      auraRank: calculateAuraRank(this.auraXp),
      currentZone: detectCurrentZone(curX, curZ),
      playerX: curX,
      playerY: curY,
      playerZ: curZ,
      playerYaw: curYaw,
      inVehicle: this.activeVehicle ? this.activeVehicle.type : null,
      vehicleName: this.activeVehicle ? VEHICLE_SPECS[this.activeVehicle.type].name : null,
      speedKmh: Math.round(rawSpeed * 5.2),
      altitudeM: Math.max(0, Math.round(curY)),
      nitroCharge: Math.round(
        this.activeVehicle?.carState?.nitroCharge ?? this.activeVehicle?.jetState?.nitroCharge ?? 100
      ),
      isDrifting: Boolean(this.activeVehicle?.carState?.isDrifting),
      nearbyVehicleName: nearest ? VEHICLE_SPECS[nearest.type].name : null,
      nearbyVehicleType: nearest ? nearest.type : null,
      nearVaultPedestal:
        !this.activeVehicle &&
        (Math.hypot(curX, curZ - RESERVE_BOUNDS.pedestalZ) < 8.5 ||
          Math.hypot(curX, curZ - RESERVE_BOUNDS.megaMountainZ) < 25),
      nearRivalName: this.nearRivalName,
      activeMission,
      completedMissionsCount: this.completedMissions.size,
      bodyguardsEnabled: this.bodyguardsEnabled,
      sunglassesOn: this.sunglassesOn,
      timeOfDay: this.timeOfDay,
      audioMuted: this.sound.isMuted(),
      anthemPlaying: this.sound.isAnthemPlaying(),
      autoRunActive: this.autoRunActive && !this.activeVehicle,
      vlogMode: this.vlogMode,
      vlogAngle: this.vlogAngle,
      customGlbLoaded: this.sheru.isGlbLoaded(),
    });
  }

  public dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.resizeObserver?.disconnect();

    this.sheru.dispose();
    this.sound.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
