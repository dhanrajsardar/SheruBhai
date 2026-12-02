export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type TimeOfDayPreset = 'noon' | 'sunset' | 'night';

export type VehicleType =
  | 'veneno'
  | 'cullinan'
  | 'supra'
  | 'bugatti'
  | 'sedan'
  | 'mustang_gt'
  | 'classic_mustang'
  | 'jet';

export type ZoneId =
  | 'palace'
  | 'vault'
  | 'waterfall'
  | 'skybridge'
  | 'showroom'
  | 'runway'
  | 'harbor'
  | 'downtown'
  | 'speedway'
  | 'goldpyramids'
  | 'casino'
  | 'marina'
  | 'stadium';

export type PhoneAppTab = 'garage' | 'missions' | 'vlog' | 'settings' | 'travel';

export type VlogAngle = 'orbit' | 'selfie';

export type MissionId =
  | 'skybridge_stunt'
  | 'waterfall_drift'
  | 'vip_convoy'
  | 'cash_drop_chase'
  | 'showroom_flex'
  | 'downtown_sprint'
  | 'grand_prix_lap';

export interface ZoneDef {
  id: ZoneId;
  name: string;
  subtitle: string;
  x: number;
  y: number;
  z: number;
  facing: number;
  color: string;
}

export interface VehicleSpec {
  type: VehicleType;
  name: string;
  category: string;
  topSpeed: number; // m/s
  accel: number;
  handling: number;
  driftGrip: number;
  nitroMultiplier: number;
  accentHex: string;
  isAircraft?: boolean;
}

export interface MissionDef {
  id: MissionId;
  title: string;
  subtitle: string;
  objectiveLabel: string;
  timeLimit: number; // seconds
  targetCount: number;
  rewardWealth: number;
  rewardAura: number;
  startX: number;
  startZ: number;
}

export interface AuraRankInfo {
  level: number;
  title: string;
  minXp: number;
  nextXp: number;
  progress: number; // 0..1
}

export interface ActiveMissionState {
  id: MissionId;
  title: string;
  objective: string;
  progress: number;
  target: number;
  timeRemaining: number;
  waypointX: number;
  waypointY: number;
  waypointZ: number;
}

export interface MissionResult {
  missionId: MissionId;
  title: string;
  success: boolean;
  rewardWealth: number;
  rewardAura: number;
  timeUsed: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  netWorth: number;
  auraXp: number;
  auraRank: AuraRankInfo;
  currentZone: ZoneDef;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  inVehicle: VehicleType | null;
  vehicleName: string | null;
  speedKmh: number;
  altitudeM: number;
  nitroCharge: number; // 0..100
  isDrifting: boolean;
  nearbyVehicleName: string | null;
  nearbyVehicleType: VehicleType | null;
  nearVaultPedestal: boolean;
  nearRivalName: string | null;
  activeMission: ActiveMissionState | null;
  completedMissionsCount: number;
  bodyguardsEnabled: boolean;
  sunglassesOn: boolean;
  timeOfDay: TimeOfDayPreset;
  audioMuted: boolean;
  anthemPlaying: boolean;
  autoRunActive: boolean;
  vlogMode: boolean;
  vlogAngle: VlogAngle;
  customGlbLoaded: boolean;
}

export interface FlexToast {
  id: number;
  quote: string;
  subtext: string;
}

export const ZONES: ZoneDef[] = [
  {
    id: 'palace',
    name: 'Gold & Cash Palace',
    subtitle: 'Grand Baroque Mansion & VIP Driveway',
    x: 0,
    y: 0,
    z: 18,
    facing: Math.PI,
    color: '#F5C64C',
  },
  {
    id: 'vault',
    name: 'Sheru Bhai Reserve',
    subtitle: 'Colossal 8-Story Trillion-Dollar Mega Vault',
    x: 0,
    y: 1.2,
    z: -74,
    facing: Math.PI,
    color: '#FBBF24',
  },
  {
    id: 'waterfall',
    name: 'Money Waterfall',
    subtitle: 'Money ka Jharna & Dollar Forest',
    x: -88,
    y: 0,
    z: -26,
    facing: -Math.PI * 0.65,
    color: '#34D399',
  },
  {
    id: 'skybridge',
    name: 'Dollar Sky-Bridge',
    subtitle: 'Floating $100 Arch & Sky Platform',
    x: 62,
    y: 0,
    z: 16,
    facing: Math.PI * 0.72,
    color: '#60A5FA',
  },
  {
    id: 'showroom',
    name: 'Supercar Showroom',
    subtitle: 'Glass Pavilion & Cash Warehouse',
    x: -60,
    y: 0,
    z: 78,
    facing: -Math.PI * 0.5,
    color: '#F87171',
  },
  {
    id: 'runway',
    name: 'Private Jet Runway',
    subtitle: 'Dollar Canyon Highway & VIP Tarmac',
    x: 146,
    y: 0,
    z: 94,
    facing: Math.PI * 0.5,
    color: '#E5E7EB',
  },
  {
    id: 'harbor',
    name: 'Golden Ship Harbor',
    subtitle: 'Solid-Gold Cargo Ship & Coin Sea',
    x: 0,
    y: 0,
    z: 172,
    facing: 0,
    color: '#F59E0B',
  },
  {
    id: 'downtown',
    name: 'Burj Sheru Downtown',
    subtitle: '215m Supertall Spire & Billionaire Financial City',
    x: 0,
    y: 0,
    z: -348,
    facing: Math.PI,
    color: '#38BDF8',
  },
  {
    id: 'speedway',
    name: 'Sheru Grand Prix Circuit',
    subtitle: 'F1 Motorsport Track & Golden Stunt Ramps',
    x: 374,
    y: 0,
    z: -120,
    facing: Math.PI * 0.5,
    color: '#EF4444',
  },
  {
    id: 'goldpyramids',
    name: 'Royal Gold Pyramids',
    subtitle: '24K Desert Pyramids, Sphinx Avenue & Oasis',
    x: -380,
    y: 0,
    z: -115,
    facing: -Math.PI * 0.88,
    color: '#FACC15',
  },
  {
    id: 'casino',
    name: 'Royale Casino Strip',
    subtitle: '74m Sheru Eye Ferris Wheel & Musical Fountain',
    x: -368,
    y: 0,
    z: 185,
    facing: 0.16,
    color: '#E879F9',
  },
  {
    id: 'marina',
    name: 'Mega-Yacht Riviera',
    subtitle: 'Billionaire Superyachts & Palm Beach Club',
    x: 335,
    y: 0,
    z: 278,
    facing: Math.PI * 0.34,
    color: '#2DD4BF',
  },
  {
    id: 'stadium',
    name: 'Sheru Mega-Colosseum',
    subtitle: 'Golden Suspension Bridge, Arena & Lighthouse',
    x: 0,
    y: 0,
    z: 455,
    facing: 0,
    color: '#FB923C',
  },
];

export const VEHICLE_SPECS: Record<VehicleType, VehicleSpec> = {
  veneno: {
    type: 'veneno',
    name: 'Rosso Corsa Ferrari F8',
    category: 'Twin-Turbo V8 Supercar',
    topSpeed: 56,
    accel: 35,
    handling: 2.6,
    driftGrip: 0.91,
    nitroMultiplier: 1.46,
    accentHex: '#DC2626',
  },
  bugatti: {
    type: 'bugatti',
    name: 'Pearl-White Huracán SV',
    category: 'V12 Wedge Hypercar',
    topSpeed: 60,
    accel: 38,
    handling: 2.48,
    driftGrip: 0.92,
    nitroMultiplier: 1.55,
    accentHex: '#F4F5F7',
  },
  supra: {
    type: 'supra',
    name: 'Gunmetal Shelby GT500',
    category: 'Eleanor Twin-Stripe Fastback',
    topSpeed: 49,
    accel: 32,
    handling: 2.8,
    driftGrip: 0.87,
    nitroMultiplier: 1.42,
    accentHex: '#64748B',
  },
  sedan: {
    type: 'sedan',
    name: 'Obsidian Rolls-Royce Ghost',
    category: 'Satin-Black Flagship Saloon',
    topSpeed: 44,
    accel: 27,
    handling: 2.42,
    driftGrip: 0.93,
    nitroMultiplier: 1.35,
    accentHex: '#94A3B8',
  },
  cullinan: {
    type: 'cullinan',
    name: 'Obsidian Rolls-Royce Cullinan',
    category: 'Ultra-Luxury V12 SUV',
    topSpeed: 40,
    accel: 24,
    handling: 2.15,
    driftGrip: 0.94,
    nitroMultiplier: 1.32,
    accentHex: '#E5E7EB',
  },
  mustang_gt: {
    type: 'mustang_gt',
    name: 'Midnight-Blue Mustang GT',
    category: 'Twin-Stripe V8 Muscle',
    topSpeed: 50,
    accel: 33,
    handling: 2.7,
    driftGrip: 0.86,
    nitroMultiplier: 1.44,
    accentHex: '#2563EB',
  },
  classic_mustang: {
    type: 'classic_mustang',
    name: 'Classic 1965 Mustang',
    category: 'Cherry-Red Vintage Fastback',
    topSpeed: 46,
    accel: 29,
    handling: 2.65,
    driftGrip: 0.85,
    nitroMultiplier: 1.4,
    accentHex: '#EF4444',
  },
  jet: {
    type: 'jet',
    name: 'Sheru Air One Private Jet',
    category: 'Supersonic Luxury Jet',
    topSpeed: 84,
    accel: 42,
    handling: 1.45,
    driftGrip: 0.98,
    nitroMultiplier: 1.5,
    accentHex: '#F5C64C',
    isAircraft: true,
  },
};

export const MISSIONS: MissionDef[] = [
  {
    id: 'skybridge_stunt',
    title: 'Sky-Bridge Stunt Run',
    subtitle: 'Blaze up the Floating Dollar Sky-Bridge through 5 Golden Speed Rings.',
    objectiveLabel: 'Golden Speed Rings',
    timeLimit: 75,
    targetCount: 5,
    rewardWealth: 25_000_000_000,
    rewardAura: 350,
    startX: 62,
    startZ: 16,
  },
  {
    id: 'waterfall_drift',
    title: 'Money Waterfall Drift',
    subtitle: 'Collect 8 Golden Aura Orbs drifting around Money ka Jharna.',
    objectiveLabel: 'Aura Orbs Collected',
    timeLimit: 80,
    targetCount: 8,
    rewardWealth: 30_000_000_000,
    rewardAura: 400,
    startX: -82,
    startZ: -20,
  },
  {
    id: 'vip_convoy',
    title: 'VIP Convoy Run',
    subtitle: 'Lead your bodyguards from the Gold Palace to the Private Jet Runway.',
    objectiveLabel: 'Convoy Checkpoints',
    timeLimit: 70,
    targetCount: 4,
    rewardWealth: 40_000_000_000,
    rewardAura: 450,
    startX: 0,
    startZ: 24,
  },
  {
    id: 'cash_drop_chase',
    title: 'Cash Drop Chase',
    subtitle: 'Intercept 5 glowing Cargo Cash Crates along Dollar Canyon Highway.',
    objectiveLabel: 'Cash Crates Secured',
    timeLimit: 85,
    targetCount: 5,
    rewardWealth: 50_000_000_000,
    rewardAura: 500,
    startX: 68,
    startZ: 74,
  },
  {
    id: 'showroom_flex',
    title: 'Showroom Flex-Off',
    subtitle: 'Roll up to the Supercar Showroom and fire Cash Rain to out-flex the rival!',
    objectiveLabel: 'Flex-Off Steps',
    timeLimit: 65,
    targetCount: 2,
    rewardWealth: 60_000_000_000,
    rewardAura: 600,
    startX: -34,
    startZ: 72,
  },
  {
    id: 'downtown_sprint',
    title: 'Burj Sheru Hypercar Blitz',
    subtitle: 'Blast through 6 Golden Checkpoints across Burj Sheru Downtown Skyline!',
    objectiveLabel: 'Skyline Checkpoints',
    timeLimit: 95,
    targetCount: 6,
    rewardWealth: 85_000_000_000,
    rewardAura: 750,
    startX: 0,
    startZ: -335,
  },
  {
    id: 'grand_prix_lap',
    title: 'Sheru Grand Prix Lap',
    subtitle: 'Complete a full high-speed lap around the Sheru Grand Prix F1 Circuit!',
    objectiveLabel: 'Circuit Gates',
    timeLimit: 90,
    targetCount: 6,
    rewardWealth: 100_000_000_000,
    rewardAura: 900,
    startX: 420,
    startZ: -145,
  },
];

export const FLEX_QUOTES: string[] = [
  'Yo Gareebon! Aura Check!',
  'Meri Boli, Ek Arab!',
  'Isme Tera Ghar Jayega!',
  'Ghop Ghop Dollar Rain!',
  'Sheru Bhai Ka Raj Hai!',
  'Trillionaire Lion Energy!',
  'Paisa Bolta Hai, Bhai!',
];

export const VLOG_CAPTIONS: string[] = [
  'POV: Normal Tuesday in Sheru Bhai World',
  'Isme Tera Pura Shehar Jayega',
  'Trillion-Dollar Vault Morning Routine',
  'Real Veneno on $100 Roads · Pure Aura',
  'Ghop Ghop Cash Rain at Money ka Jharna',
];
