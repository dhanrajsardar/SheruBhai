import React, { useRef, useState } from 'react';
import {
  Car,
  Flame,
  Glasses,
  Music,
  Pause,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FlexToast, HudSnapshot, MISSIONS, ZONES } from '../game/types';
import { formatNetWorth, ISLAND_RADIUS, RING_HIGHWAY_RADIUS } from '../game/rules';

const GameRunIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M2.2 9.4h3.5M1.6 13.2h3.1"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      opacity="0.82"
    />
    <circle cx="15.8" cy="4.6" r="2.15" fill="currentColor" />
    <path
      d="M9.6 9.3l3.1-1.3 2.5 1.8 2.8-.6"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12.9 8.4l-1.9 4.8 4.4 2.1-1.1 4.6"
      stroke="currentColor"
      strokeWidth="2.45"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M11 13.2l-3.4 2.7-2.6 3.2"
      stroke="currentColor"
      strokeWidth="2.45"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const GameJumpIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M4.2 13.8l2-2 2 2M4.2 17.6l2-2 2 2"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.82"
    />
    <circle cx="13.8" cy="4.1" r="2.05" fill="currentColor" />
    <path
      d="M8.6 7.5l3.6 1.5 2.7-1.6 3.5-2.1"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12.6 8.8l-.8 4.2 4.3-1.2 1.9 3.6"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M11.8 13l-2.3 3.4-2 2.4"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M5.5 21.2h13"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      opacity="0.55"
    />
  </svg>
);

interface GameHudProps {
  hud: HudSnapshot;
  toast: FlexToast | null;
  auraPop: { id: number; text: string } | null;
  phoneOpen: boolean;
  onTogglePhone: () => void;
  onCashRain: () => void;
  onEnterExitVehicle: () => void;
  onToggleSunglasses: () => void;
  onToggleMute: () => void;
  onToggleAnthem: () => void;
  onToggleAutoRun: () => void;
  onPause: () => void;
  onCancelMission: () => void;
  onVirtualInput: (input: {
    moveX?: number;
    moveY?: number;
    sprint?: boolean;
    drift?: boolean;
    ascend?: boolean;
    descend?: boolean;
  }) => void;
  onJumpTap: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  toast,
  auraPop,
  phoneOpen,
  onTogglePhone,
  onCashRain,
  onEnterExitVehicle,
  onToggleSunglasses,
  onToggleMute,
  onToggleAnthem,
  onToggleAutoRun,
  onPause,
  onCancelMission,
  onVirtualInput,
  onJumpTap,
}) => {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const [stickPos, setStickPos] = useState({ x: 0, y: 0 });
  const stickPointerId = useRef<number | null>(null);

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    stickPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    stickPointerId.current = null;
    setStickPos({ x: 0, y: 0 });
    onVirtualInput({ moveX: 0, moveY: 0 });
  };

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setStickPos({ x: dx, y: dy });
    onVirtualInput({
      moveX: dx / maxR,
      moveY: -dy / maxR,
    });
  };

  const mapToPx = (v: number) => 56 + (v / (ISLAND_RADIUS + 20)) * 46;
  const pxX = Math.max(10, Math.min(102, mapToPx(hud.playerX)));
  const pxY = Math.max(10, Math.min(102, mapToPx(hud.playerZ)));

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between safe-area-padding p-2.5 sm:p-4 md:p-5">
      {/* ================= TOP ROW ================= */}
      <div className="flex items-start justify-between gap-3">
        {/* TOP-LEFT: Compact Circular Minimap + Active Zone */}
        <div className="flex items-start gap-3">
          <div
            className="relative w-[112px] h-[112px] rounded-full bg-[#0e0b08]/85 border-2 border-[#f5c64c]/60 shadow-[0_6px_20px_rgba(0,0,0,0.65)] shrink-0 overflow-hidden"
            aria-label="Island Minimap"
            data-player-pos={`${hud.playerX.toFixed(1)},${hud.playerZ.toFixed(1)}`}
          >
            <svg viewBox="0 0 112 112" className="w-full h-full">
              <circle cx="56" cy="56" r="54" fill="#2c200b" />
              <circle cx="56" cy="56" r="45" fill="#233728" stroke="#c79a2b" strokeWidth="1.5" />
              <circle
                cx="56"
                cy="56"
                r={(RING_HIGHWAY_RADIUS / (ISLAND_RADIUS + 20)) * 46}
                fill="none"
                stroke="#d4a738"
                strokeWidth="2.1"
                opacity="0.72"
              />
              <line x1="56" y1="15" x2="56" y2="97" stroke="#b89438" strokeWidth="1.8" opacity="0.65" />
              <line x1="16" y1="61" x2="96" y2="61" stroke="#b89438" strokeWidth="1.8" opacity="0.65" />

              {ZONES.map((z) => (
                <circle
                  key={z.id}
                  cx={mapToPx(z.x)}
                  cy={mapToPx(z.z)}
                  r={hud.currentZone.id === z.id ? 3.5 : 2.1}
                  fill={z.color}
                  stroke="#0e0b08"
                  strokeWidth="0.75"
                />
              ))}

              {hud.activeMission && (
                <circle
                  cx={mapToPx(hud.activeMission.waypointX)}
                  cy={mapToPx(hud.activeMission.waypointZ)}
                  r="4.5"
                  fill="none"
                  stroke="#ffd54f"
                  strokeWidth="2"
                />
              )}

              <g transform={`translate(${pxX}, ${pxY}) rotate(${(-hud.playerYaw * 180) / Math.PI + 180})`}>
                <polygon points="0,-5.5 4.2,4.5 0,2.2 -4.2,4.5" fill="#fff7d6" stroke="#140e04" strokeWidth="1" />
              </g>
            </svg>
          </div>

          <div className="hidden sm:flex flex-col pt-1">
            <span className="text-[10px] uppercase tracking-[0.22em] text-[#f5c64c] font-semibold hud-text-shadow">
              Location
            </span>
            <span className="font-display text-sm md:text-base font-bold text-[#fff8e6] hud-text-shadow leading-tight">
              {hud.currentZone.name}
            </span>
            <span className="text-[11px] text-[#dfd4bd] hud-text-shadow">
              {hud.bodyguardsEnabled ? 'VIP Squad Active' : 'Solo Mode'}
              {' · '}
              {hud.completedMissionsCount}/{MISSIONS.length} Missions
            </span>
          </div>
        </div>

        {/* TOP-CENTER: Active Mission Tracker */}
        {hud.activeMission && (
          <div className="pointer-events-auto bg-[#110d09]/92 border border-[#f5c64c]/65 rounded-xl px-4 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.65)] max-w-xs sm:max-w-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="font-display text-xs sm:text-sm font-bold text-[#f5c64c] truncate">
                {hud.activeMission.title}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-num text-xs sm:text-sm font-bold text-[#fff8e6]">
                  {Math.ceil(hud.activeMission.timeRemaining)}s
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onCancelMission();
                  }}
                  aria-label="Cancel Mission"
                  className="p-1 rounded-md text-[#c8bba0] hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-[#e8dec9]">
              <span>{hud.activeMission.objective}</span>
              <span className="font-mono-num font-bold text-[#f5c64c]">
                {hud.activeMission.progress} / {hud.activeMission.target}
              </span>
            </div>
          </div>
        )}

        {/* TOP-RIGHT: Net Worth + Controls */}
        <div className="flex flex-col items-end gap-2">
          <div className="bg-[#0e0b08]/88 border border-[#f5c64c]/45 rounded-xl px-3.5 py-2 shadow-[0_8px_24px_rgba(0,0,0,0.6)] text-right">
            <div className="text-[10px] uppercase tracking-[0.2em] text-[#d9be7b] font-semibold">
              Sheru Net Worth
            </div>
            <div
              data-testid="net-worth-readout"
              className="font-mono-num text-base sm:text-xl font-bold text-[#f5c64c] tracking-tight leading-tight"
            >
              {formatNetWorth(hud.netWorth)}
            </div>
            <div className="mt-1 flex items-center justify-end gap-2 text-[11px] text-[#f4ecda]">
              <span className="font-semibold text-[#ffd873]">
                Lv.{hud.auraRank.level} {hud.auraRank.title}
              </span>
              <span className="font-mono-num text-[#c7b99a]">{hud.auraXp} XP</span>
            </div>
            <div className="mt-1 w-40 sm:w-48 h-1.5 bg-[#292014] rounded-full overflow-hidden ml-auto">
              <div
                className="h-full bg-[#f5c64c] transition-transform duration-200 origin-left"
                style={{ transform: `scaleX(${Math.max(0.04, hud.auraRank.progress)})` }}
              />
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleSunglasses();
              }}
              aria-label="Toggle Aviator Sunglasses"
              title="Aviator Sunglasses [G]"
              className={`w-9 h-9 rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
                hud.sunglassesOn
                  ? 'bg-[#f5c64c] text-[#140e04] border-[#fff0a8]'
                  : 'bg-[#120e0a]/90 text-[#f5e9cf] border-[#f5c64c]/35 hover:border-[#f5c64c]'
              }`}
            >
              <Glasses className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={hud.audioMuted ? 'Unmute Audio' : 'Mute Audio'}
              title="Mute / Unmute [M]"
              className="w-9 h-9 rounded-lg bg-[#120e0a]/90 text-[#f5e9cf] border border-[#f5c64c]/35 hover:border-[#f5c64c] flex items-center justify-center transition-colors cursor-pointer"
            >
              {hud.audioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause Game"
              title="Pause [Esc]"
              className="w-9 h-9 rounded-lg bg-[#120e0a]/90 text-[#f5e9cf] border border-[#f5c64c]/35 hover:border-[#f5c64c] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* ================= CENTER FEEDBACK TOASTS ================= */}
      {toast && (
        <div
          key={toast.id}
          className={`fixed ${
            hud.activeMission ? 'top-28' : 'top-20'
          } left-1/2 -translate-x-1/2 z-20 animate-toast-pop bg-[#120d07]/95 border border-[#f5c64c] rounded-xl px-5 py-2.5 text-center shadow-[0_12px_32px_rgba(0,0,0,0.75)] max-w-[90vw]`}
        >
          <div className="font-display text-sm sm:text-base font-bold text-[#ffd55a]">
            {toast.quote}
          </div>
          <div className="text-[11px] sm:text-xs text-[#ece1c8] mt-0.5">{toast.subtext}</div>
        </div>
      )}

      {auraPop && (
        <div
          key={auraPop.id}
          className="fixed top-44 right-5 z-20 font-display text-sm font-extrabold text-[#ffd55a] hud-text-shadow pointer-events-none"
        >
          {auraPop.text}
        </div>
      )}

      <div className="fixed bottom-24 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
        {hud.nearbyVehicleName && !hud.inVehicle && (
          <div className="bg-[#120e08]/92 border border-[#f5c64c]/70 rounded-lg px-4 py-1.5 text-xs sm:text-sm font-semibold text-[#fff5d6]">
            Press <span className="text-[#f5c64c] font-mono-num font-bold">[E]</span> to Drive{' '}
            {hud.nearbyVehicleName}
          </div>
        )}
        {hud.nearRivalName && (
          <div className="bg-[#1b0d0d]/92 border border-[#f5c64c] rounded-lg px-4 py-1.5 text-xs sm:text-sm font-semibold text-[#ffe8a3]">
            Rival Boss {hud.nearRivalName} Nearby · Press{' '}
            <span className="font-mono-num font-bold">[F]</span> for Aura Flex-Off!
          </div>
        )}
        {hud.nearVaultPedestal && (
          <div className="bg-[#120e08]/92 border border-[#f5c64c] rounded-lg px-4 py-1.5 text-xs sm:text-sm font-semibold text-[#ffd55a]">
            Cash Mountain Pedestal · Step to Center for Aura Recharge!
          </div>
        )}
      </div>

      {/* ================= BOTTOM ROW ================= */}
      <div className="flex items-end justify-between gap-3">
        {/* BOTTOM-LEFT: Speedometer + Virtual Joystick */}
        <div className="flex flex-col items-start gap-2.5">
          {hud.inVehicle && (
            <div className="bg-[#0e0b08]/88 border border-[#f5c64c]/45 rounded-xl px-4 py-2.5 shadow-[0_8px_22px_rgba(0,0,0,0.6)]">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#d9be7b] font-semibold">
                {hud.vehicleName}
              </div>
              <div className="flex items-baseline gap-3 mt-0.5">
                <div className="flex items-baseline gap-1">
                  <span className="font-mono-num text-2xl sm:text-3xl font-bold text-[#fff8e6]">
                    {hud.speedKmh}
                  </span>
                  <span className="text-[11px] text-[#cbbd9f] font-semibold">KM/H</span>
                </div>
                {hud.inVehicle === 'jet' && (
                  <div className="flex items-baseline gap-1 border-l border-[#f5c64c]/30 pl-3">
                    <span className="font-mono-num text-lg font-bold text-[#60a5fa]">
                      {hud.altitudeM}
                    </span>
                    <span className="text-[10px] text-[#cbbd9f]">ALT m</span>
                  </div>
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <span className="text-[10px] uppercase tracking-wider text-[#38bdf8] font-bold">
                  {hud.isDrifting ? 'DRIFT' : 'NITRO'}
                </span>
                <div className="w-28 h-1.5 bg-[#20232b] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#38bdf8] origin-left transition-transform duration-100"
                    style={{ transform: `scaleX(${hud.nitroCharge / 100})` }}
                  />
                </div>
              </div>
            </div>
          )}

          <div
            ref={stickRef}
            onPointerDown={handleStickDown}
            onPointerMove={handleStickMove}
            onPointerUp={handleStickUp}
            onPointerCancel={handleStickUp}
            className="pointer-events-auto sm:opacity-75 hover:opacity-100 relative w-24 h-24 rounded-full bg-[#120e09]/65 border-2 border-[#f5c64c]/45 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
            aria-label="Movement Joystick"
          >
            <div
              className="w-10 h-10 rounded-full bg-[#f5c64c]/85 border-2 border-[#fff2b2] shadow-md"
              style={{
                transform: `translate(${stickPos.x}px, ${stickPos.y}px)`,
              }}
            />
          </div>
        </div>

        {/* BOTTOM-RIGHT: Action Pad + Gold Utility Bar */}
        <div className="pointer-events-auto flex flex-col items-end gap-2.5">
          {hud.inVehicle === 'jet' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={() => onVirtualInput({ ascend: true })}
                onPointerUp={() => onVirtualInput({ ascend: false })}
                onPointerLeave={() => onVirtualInput({ ascend: false })}
                className="px-3.5 py-2 rounded-lg bg-[#120e09]/90 border border-[#f5c64c]/60 text-xs font-bold text-[#fff5d6] cursor-pointer"
              >
                CLIMB [Space]
              </button>
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={() => onVirtualInput({ descend: true })}
                onPointerUp={() => onVirtualInput({ descend: false })}
                onPointerLeave={() => onVirtualInput({ descend: false })}
                className="px-3.5 py-2 rounded-lg bg-[#120e09]/90 border border-[#f5c64c]/60 text-xs font-bold text-[#fff5d6] cursor-pointer"
              >
                DESCEND [C]
              </button>
            </div>
          )}

          {!hud.inVehicle && (
            <div className="flex items-center gap-3 pr-0.5">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleAutoRun();
                }}
                aria-pressed={hud.autoRunActive}
                aria-label={hud.autoRunActive ? 'Stop Running' : 'Run'}
                title="Run / Stop Running [R]"
                className={`relative w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-full flex items-center justify-center border-2 transition-all duration-150 active:scale-90 cursor-pointer backdrop-blur-sm ${
                  hud.autoRunActive
                    ? 'bg-[#10b981] text-[#041d14] border-[#a7f3d0] shadow-[0_0_22px_rgba(16,185,129,0.58)]'
                    : 'bg-[#120e09]/82 text-[#fff5d6] border-[#f5c64c]/70 hover:border-[#ffd873] hover:bg-[#1e170d]/90 shadow-[0_6px_20px_rgba(0,0,0,0.62)]'
                }`}
              >
                <span
                  className="pointer-events-none absolute inset-[3px] rounded-full border border-white/15"
                  aria-hidden="true"
                />
                <GameRunIcon className="w-7 h-7 sm:w-[30px] sm:h-[30px]" />
              </button>

              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.currentTarget.blur();
                  onJumpTap();
                }}
                aria-label="Jump"
                title="Jump [Space]"
                className="relative w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-full flex items-center justify-center bg-[#120e09]/82 text-[#fff5d6] border-2 border-[#f5c64c]/75 hover:border-[#fff0a8] hover:bg-[#1e170d]/90 active:scale-90 active:bg-[#f5c64c] active:text-[#140e04] transition-all duration-150 shadow-[0_6px_20px_rgba(0,0,0,0.62)] backdrop-blur-sm cursor-pointer"
              >
                <span
                  className="pointer-events-none absolute inset-[3px] rounded-full border border-white/15"
                  aria-hidden="true"
                />
                <GameJumpIcon className="w-7 h-7 sm:w-[30px] sm:h-[30px]" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 flex-wrap justify-end">
            {(hud.nearbyVehicleName || hud.inVehicle) && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onEnterExitVehicle();
                }}
                className="h-11 px-4 rounded-xl bg-[#18130c]/92 border border-[#f5c64c] text-[#fff6db] hover:bg-[#2a2012] font-semibold text-xs sm:text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Car className="w-4 h-4 text-[#f5c64c]" />
                <span>{hud.inVehicle ? 'Exit [E]' : 'Enter [E]'}</span>
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleAnthem();
              }}
              aria-pressed={hud.anthemPlaying}
              aria-label="Play Sheru Bhai Song"
              title="Sheru Bhai Song [B]"
              className={`h-11 px-3.5 rounded-xl font-semibold text-xs sm:text-sm flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                hud.anthemPlaying
                  ? 'bg-[#f5c64c] text-[#140e04] border-[#fff2b2] shadow-[0_4px_16px_rgba(245,198,76,0.38)]'
                  : 'bg-[#120e09]/90 text-[#f5e9cf] border-[#f5c64c]/55 hover:border-[#f5c64c]'
              }`}
            >
              <Music className="w-4 h-4" />
              <span>{hud.anthemPlaying ? 'Song ON' : 'Play Song'}</span>
            </button>

            {hud.inVehicle && (
              <>
                <button
                  type="button"
                  tabIndex={-1}
                  onPointerDown={() => onVirtualInput({ sprint: true })}
                  onPointerUp={() => onVirtualInput({ sprint: false })}
                  onPointerLeave={() => onVirtualInput({ sprint: false })}
                  className="h-11 px-3.5 rounded-xl bg-[#120e09]/90 border border-[#38bdf8]/65 text-[#e0f2fe] hover:bg-[#162230] font-semibold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Flame className="w-4 h-4 text-[#38bdf8]" />
                  <span>Nitro</span>
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onPointerDown={() => onVirtualInput({ drift: true })}
                  onPointerUp={() => onVirtualInput({ drift: false })}
                  onPointerLeave={() => onVirtualInput({ drift: false })}
                  className="h-11 px-3.5 rounded-xl bg-[#120e09]/90 border border-[#f5c64c]/45 text-[#f5e9cf] hover:border-[#f5c64c] font-semibold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  Drift
                </button>
              </>
            )}

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onCashRain();
              }}
              className="h-12 px-4 sm:px-5 rounded-xl bg-[#f5c64c] hover:bg-[#ffd566] active:scale-[0.97] text-[#140e04] font-display font-extrabold text-xs sm:text-sm tracking-wide flex items-center gap-2 shadow-[0_6px_22px_rgba(245,198,76,0.38)] border border-[#fff2b2] cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>CASH RAIN [F]</span>
            </button>

            {/* Ultra-Luxurious SHERU 24K OS Badge Button */}
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePhone();
              }}
              aria-expanded={phoneOpen}
              className={`h-12 px-4 rounded-xl font-display font-extrabold text-xs sm:text-sm flex items-center gap-2 border transition-all cursor-pointer whitespace-nowrap shadow-[0_4px_18px_rgba(0,0,0,0.5)] ${
                phoneOpen
                  ? 'bg-[#fff2b2] text-[#140e04] border-[#f5c64c] scale-[0.98]'
                  : 'bg-gradient-to-r from-[#21180d] via-[#1a1309] to-[#241a0e] text-[#f5c64c] border-[#f5c64c]/85 hover:border-[#fff2b2] hover:text-[#fff2b2]'
              }`}
            >
              <Smartphone className="w-4 h-4 text-[#f5c64c]" />
              <span className="tracking-wide">SHERU 24K [P]</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
