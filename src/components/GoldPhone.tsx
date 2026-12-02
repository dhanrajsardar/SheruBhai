import React, { useState } from 'react';
import {
  Camera,
  Car,
  Compass,
  Flag,
  MapPin,
  Moon,
  Plane,
  Shield,
  Sliders,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import {
  HudSnapshot,
  MISSIONS,
  MissionId,
  PhoneAppTab,
  TimeOfDayPreset,
  VEHICLE_SPECS,
  VehicleType,
  VLOG_CAPTIONS,
  VlogAngle,
  ZONES,
  ZoneId,
} from '../game/types';
import { formatCompactWealth } from '../game/rules';

interface GoldPhoneProps {
  hud: HudSnapshot;
  vlogCaption: string;
  onChangeVlogCaption: (text: string) => void;
  onClose: () => void;
  onSpawnVehicle: (type: VehicleType) => void;
  onStartMission: (id: MissionId) => void;
  onCancelMission: () => void;
  onToggleVlogMode: (enabled: boolean, angle?: VlogAngle) => void;
  onSnapPhoto: () => void;
  onSetTimeOfDay: (preset: TimeOfDayPreset) => void;
  onToggleBodyguards: (enabled: boolean) => void;
  onToggleAudio: () => void;
  onToggleSunglasses: () => void;
  onFastTravel: (zoneId: ZoneId) => void;
}

const GARAGE_ORDER: VehicleType[] = [
  'bugatti',
  'veneno',
  'supra',
  'sedan',
  'mustang_gt',
  'classic_mustang',
  'cullinan',
  'jet',
];

export const GoldPhone: React.FC<GoldPhoneProps> = ({
  hud,
  vlogCaption,
  onChangeVlogCaption,
  onClose,
  onSpawnVehicle,
  onStartMission,
  onCancelMission,
  onToggleVlogMode,
  onSnapPhoto,
  onSetTimeOfDay,
  onToggleBodyguards,
  onToggleAudio,
  onToggleSunglasses,
  onFastTravel,
}) => {
  const [tab, setTab] = useState<PhoneAppTab>('garage');

  const tabs: Array<{ id: PhoneAppTab; label: string; icon: React.ReactNode }> = [
    { id: 'garage', label: 'Garage', icon: <Car className="w-4 h-4" /> },
    { id: 'missions', label: 'Missions', icon: <Flag className="w-4 h-4" /> },
    { id: 'travel', label: 'Map', icon: <MapPin className="w-4 h-4" /> },
    { id: 'vlog', label: 'Vlog', icon: <Camera className="w-4 h-4" /> },
    { id: 'settings', label: 'World', icon: <Sliders className="w-4 h-4" /> },
  ];

  return (
    <aside
      aria-label="Sheru Bhai 24K Gold Smartphone"
      className="fixed right-3 sm:right-5 bottom-20 z-30 pointer-events-auto w-[min(352px,calc(100vw-24px))] max-h-[calc(100vh-120px)] flex flex-col rounded-[28px] bg-[#120e09] border-[3px] border-[#f5c64c] shadow-[0_20px_56px_rgba(0,0,0,0.85)] overflow-hidden"
    >
      {/* 24K Gold Phone Top Bezel */}
      <div className="px-4 py-3 bg-[#1c150c] border-b border-[#f5c64c]/35 flex items-center justify-between">
        <div>
          <div className="font-display text-xs font-bold tracking-widest text-[#f5c64c]">
            SHERU 24K OS
          </div>
          <div className="text-[11px] text-[#cbbd9f]">
            {hud.currentZone.name} · {formatCompactWealth(hud.netWorth)}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Gold Phone"
          className="w-8 h-8 rounded-lg bg-[#2a2012] text-[#f5e8cb] hover:bg-[#3a2b17] flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* App Content Scroll Area */}
      <div className="p-3.5 overflow-y-auto flex-1 space-y-2.5">
        {/* 1. GARAGE APP */}
        {tab === 'garage' && (
          <div className="space-y-2">
            <div className="text-xs text-[#d6c8aa] pb-1">
              Instant-summon 100% real glossy supercars or fly Sheru Air One.
            </div>
            {GARAGE_ORDER.map((vType) => {
              const spec = VEHICLE_SPECS[vType];
              return (
                <div
                  key={vType}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#1b150e] border border-[#f5c64c]/25"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: spec.accentHex }}
                      />
                      <span className="text-xs font-bold text-[#fff6e0] truncate">{spec.name}</span>
                    </div>
                    <div className="text-[11px] text-[#bcae90] mt-0.5">
                      {spec.category} · Top {Math.round(spec.topSpeed * 5.2)} km/h
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSpawnVehicle(vType);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#f5c64c] hover:bg-[#ffd566] text-[#140e04] font-bold text-xs shrink-0 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    {vType === 'jet' ? <Plane className="w-3.5 h-3.5" /> : null}
                    <span>{vType === 'jet' ? 'Runway' : 'Summon'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* 2. MISSIONS APP */}
        {tab === 'missions' && (
          <div className="space-y-2">
            <div className="text-xs text-[#d6c8aa] pb-1">
              Complete high-dopamine boss challenges for Trillionaire Aura &amp; Cash.
            </div>
            {MISSIONS.map((m) => {
              const isActive = hud.activeMission?.id === m.id;
              return (
                <div
                  key={m.id}
                  className={`p-3 rounded-xl border ${
                    isActive
                      ? 'bg-[#261d0f] border-[#f5c64c]'
                      : 'bg-[#1b150e] border-[#f5c64c]/25'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#fff6e0]">{m.title}</div>
                      <div className="text-[11px] text-[#c7b99a] mt-0.5 leading-snug">
                        {m.subtitle}
                      </div>
                      <div className="text-[11px] font-mono-num text-[#f5c64c] mt-1.5">
                        +{formatCompactWealth(m.rewardWealth)} · +{m.rewardAura} AURA · {m.timeLimit}s
                      </div>
                    </div>
                  </div>
                  <div className="mt-2.5 flex justify-end">
                    {isActive ? (
                      <button
                        type="button"
                        onClick={onCancelMission}
                        className="px-3 py-1.5 rounded-lg bg-[#3b1c1c] text-[#fecaca] text-xs font-semibold cursor-pointer"
                      >
                        Cancel Mission
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onStartMission(m.id);
                          onClose();
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-[#f5c64c] hover:bg-[#ffd566] text-[#140e04] text-xs font-bold cursor-pointer"
                      >
                        Start Mission
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 3. FAST TRAVEL MAP APP */}
        {tab === 'travel' && (
          <div className="space-y-2">
            <div className="text-xs text-[#d6c8aa] pb-1">
              One-tap instant teleport across all {ZONES.length} Mega-Empire World districts.
            </div>
            {ZONES.map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => {
                  onFastTravel(z.id as ZoneId);
                  onClose();
                }}
                className={`w-full text-left p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  hud.currentZone.id === z.id
                    ? 'bg-[#281f11] border-[#f5c64c]'
                    : 'bg-[#1b150e] border-[#f5c64c]/25 hover:border-[#f5c64c]/65'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Compass className="w-3.5 h-3.5 shrink-0" style={{ color: z.color }} />
                    <span className="text-xs font-bold text-[#fff6e0] truncate">{z.name}</span>
                  </div>
                  <div className="text-[11px] text-[#bcae90] truncate mt-0.5">{z.subtitle}</div>
                </div>
                <span className="text-[11px] font-bold text-[#f5c64c] shrink-0">Go</span>
              </button>
            ))}
          </div>
        )}

        {/* 4. VLOG / REEL CAMERA APP */}
        {tab === 'vlog' && (
          <div className="space-y-3">
            <div className="text-xs text-[#d6c8aa]">
              Switch to a clean HUD-free cinematic camera and snap downloadable viral reels.
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onToggleVlogMode(true, 'orbit');
                  onClose();
                }}
                className="p-3 rounded-xl bg-[#1b150e] border border-[#f5c64c]/45 hover:border-[#f5c64c] text-left cursor-pointer"
              >
                <div className="text-xs font-bold text-[#f5c64c]">360° Orbit Reel</div>
                <div className="text-[11px] text-[#c7b99a] mt-0.5">Slow-motion showcase</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleVlogMode(true, 'selfie');
                  onClose();
                }}
                className="p-3 rounded-xl bg-[#1b150e] border border-[#f5c64c]/45 hover:border-[#f5c64c] text-left cursor-pointer"
              >
                <div className="text-xs font-bold text-[#f5c64c]">Selfie Vlog</div>
                <div className="text-[11px] text-[#c7b99a] mt-0.5">Front-facing Sheru shot</div>
              </button>
            </div>

            <div>
              <label htmlFor="vlog-caption-input" className="block text-[11px] font-semibold text-[#d9be7b] mb-1">
                Viral Reel Caption
              </label>
              <input
                id="vlog-caption-input"
                type="text"
                value={vlogCaption}
                onChange={(e) => onChangeVlogCaption(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0d0a07] border border-[#f5c64c]/40 text-xs text-[#fff6e0] focus:outline-none focus:border-[#f5c64c]"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {VLOG_CAPTIONS.map((cap) => (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => onChangeVlogCaption(cap)}
                    className="text-[10px] px-2 py-1 rounded-md bg-[#231b11] text-[#e5d8bc] hover:text-[#f5c64c] cursor-pointer text-left"
                  >
                    {cap}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onSnapPhoto}
              className="w-full py-2.5 rounded-xl bg-[#f5c64c] hover:bg-[#ffd566] text-[#140e04] font-display font-bold text-xs tracking-wider cursor-pointer"
            >
              SNAP PHOTO (DOWNLOAD PNG)
            </button>
          </div>
        )}

        {/* 5. WORLD SETTINGS APP */}
        {tab === 'settings' && (
          <div className="space-y-3">
            <div>
              <div className="text-[11px] font-semibold text-[#d9be7b] uppercase tracking-wider mb-1.5">
                Lighting &amp; Atmosphere
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'noon', label: 'Royal Noon', icon: <Sun className="w-4 h-4" /> },
                    { id: 'sunset', label: 'Sunset', icon: <Sunset className="w-4 h-4" /> },
                    { id: 'night', label: 'Neon Night', icon: <Moon className="w-4 h-4" /> },
                  ] as Array<{ id: TimeOfDayPreset; label: string; icon: React.ReactNode }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSetTimeOfDay(item.id)}
                    className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 text-[11px] font-semibold cursor-pointer ${
                      hud.timeOfDay === item.id
                        ? 'bg-[#f5c64c] text-[#140e04] border-[#fff2b2]'
                        : 'bg-[#1b150e] text-[#eee2c8] border-[#f5c64c]/25 hover:border-[#f5c64c]/60'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => onToggleBodyguards(!hud.bodyguardsEnabled)}
                className="w-full p-3 rounded-xl bg-[#1b150e] border border-[#f5c64c]/30 flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Shield className="w-4 h-4 text-[#f5c64c]" />
                  <div className="text-left">
                    <div className="text-xs font-bold text-[#fff6e0]">VIP Bodyguard Squad</div>
                    <div className="text-[11px] text-[#bcae90]">4 Guards + 2 Convoy Sedans</div>
                  </div>
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-md ${
                    hud.bodyguardsEnabled
                      ? 'bg-[#f5c64c] text-[#140e04]'
                      : 'bg-[#2c251c] text-[#a89b82]'
                  }`}
                >
                  {hud.bodyguardsEnabled ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleSunglasses}
                className="w-full p-3 rounded-xl bg-[#1b150e] border border-[#f5c64c]/30 flex items-center justify-between cursor-pointer"
              >
                <div className="text-left">
                  <div className="text-xs font-bold text-[#fff6e0]">Aviator Sunglasses</div>
                  <div className="text-[11px] text-[#bcae90]">Signature dark shades on Sheru</div>
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-md ${
                    hud.sunglassesOn
                      ? 'bg-[#f5c64c] text-[#140e04]'
                      : 'bg-[#2c251c] text-[#a89b82]'
                  }`}
                >
                  {hud.sunglassesOn ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleAudio}
                className="w-full p-3 rounded-xl bg-[#1b150e] border border-[#f5c64c]/30 flex items-center justify-between cursor-pointer"
              >
                <div className="text-left">
                  <div className="text-xs font-bold text-[#fff6e0]">Game Audio &amp; Royal Beat</div>
                  <div className="text-[11px] text-[#bcae90]">Procedural engines, FX &amp; trap beat</div>
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-md ${
                    !hud.audioMuted
                      ? 'bg-[#f5c64c] text-[#140e04]'
                      : 'bg-[#2c251c] text-[#a89b82]'
                  }`}
                >
                  {!hud.audioMuted ? 'ON' : 'MUTED'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom 5-App Navigation Dock */}
      <nav
        aria-label="Gold Phone Apps"
        className="grid grid-cols-5 bg-[#19130b] border-t border-[#f5c64c]/30 px-1.5 py-2"
      >
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-[#f5c64c] text-[#140e04]'
                : 'text-[#d4c6aa] hover:text-[#fff6e0]'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </aside>
  );
};
