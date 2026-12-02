import { useEffect, useRef, useState } from 'react';
import { Camera, RotateCcw, X } from 'lucide-react';
import { GameEngine } from './game/GameEngine';
import {
  FlexToast,
  HudSnapshot,
  MissionResult,
  VLOG_CAPTIONS,
  ZONES,
} from './game/types';
import { calculateAuraRank, STARTING_NET_WORTH } from './game/rules';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHud } from './components/GameHud';
import { GoldPhone } from './components/GoldPhone';
import { MissionResultModal, PauseModal } from './components/PauseModal';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  netWorth: STARTING_NET_WORTH,
  auraXp: 120,
  auraRank: calculateAuraRank(120),
  currentZone: ZONES[0],
  playerX: 0,
  playerY: 0,
  playerZ: 18,
  playerYaw: 0,
  inVehicle: null,
  vehicleName: null,
  speedKmh: 0,
  altitudeM: 0,
  nitroCharge: 100,
  isDrifting: false,
  nearbyVehicleName: null,
  nearbyVehicleType: null,
  nearVaultPedestal: false,
  nearRivalName: null,
  activeMission: null,
  completedMissionsCount: 0,
  bodyguardsEnabled: true,
  sunglassesOn: false,
  timeOfDay: 'noon',
  audioMuted: false,
  anthemPlaying: false,
  autoRunActive: false,
  vlogMode: false,
  vlogAngle: 'orbit',
  customGlbLoaded: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [toast, setToast] = useState<FlexToast | null>(null);
  const [auraPop, setAuraPop] = useState<{ id: number; text: string } | null>(null);
  const [missionResult, setMissionResult] = useState<MissionResult | null>(null);
  const [vlogCaption, setVlogCaption] = useState(VLOG_CAPTIONS[0]);
  const [flashKey, setFlashKey] = useState(0);
  const [engineReady, setEngineReady] = useState(false);
  const [engineError, setEngineError] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const auraTimerRef = useRef<number | null>(null);

  // Attach global handleAndroidBack for Android native WebView back button interception
  useEffect(() => {
    (window as any).handleAndroidBack = (): boolean => {
      // 1. Close Gold Phone if open
      if (phoneOpen) {
        setPhoneOpen(false);
        return true;
      }
      // 2. Exit Vlog camera mode if active
      if (hud.vlogMode) {
        engineRef.current?.setVlogMode(false);
        return true;
      }
      // 3. Dismiss Mission Result Modal if showing
      if (missionResult) {
        setMissionResult(null);
        return true;
      }
      // 4. If Paused -> Resume game
      if (hud.phase === 'paused') {
        engineRef.current?.setPaused(false);
        return true;
      }
      // 5. If Playing -> Pause game (DO NOT EXIT!)
      if (hud.phase === 'playing') {
        engineRef.current?.setPaused(true);
        return true;
      }
      // 6. If Title screen -> Let native double-tap exit handle it
      return false;
    };

    return () => {
      delete (window as any).handleAndroidBack;
    };
  }, [phoneOpen, hud.vlogMode, hud.phase, missionResult]);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    let engine: GameEngine | null = null;
    let cancelled = false;
    let timerId: number | null = null;

    const rafId = window.requestAnimationFrame(() => {
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        try {
          engine = new GameEngine(
            container,
            {
              onHudUpdate: (snapshot) => {
                setHud(snapshot);
              },
              onFlexToast: (nextToast) => {
                setToast(nextToast);
                if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
                toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
              },
              onMissionResult: (res) => {
                setMissionResult(res);
              },
              onPhoneToggle: () => {
                setPhoneOpen((prev) => !prev);
              },
              onAuraPop: (text) => {
                setAuraPop({ id: Date.now() + Math.random(), text });
                if (auraTimerRef.current) window.clearTimeout(auraTimerRef.current);
                auraTimerRef.current = window.setTimeout(() => setAuraPop(null), 2000);
              },
            },
            autostart
          );
          engineRef.current = engine;
          setEngineReady(true);
        } catch (err) {
          setEngineError(
            err instanceof Error
              ? err.message
              : 'WebGL hardware acceleration is required to launch the 3D world.'
          );
        }
      }, 16);
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (auraTimerRef.current) window.clearTimeout(auraTimerRef.current);
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSnapPhoto = () => {
    const engine = engineRef.current;
    if (!engine) return;
    setFlashKey((k) => k + 1);
    const dataUrl = engine.captureVlogPhoto(vlogCaption);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `sheru-bhai-vlog-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-[#0b0907]">
      {/* Isolated Full-Bleed WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        data-testid="three-canvas-container"
        className="fixed inset-0 w-full h-full"
      />

      {/* Instant Boot Splash */}
      {!engineReady && !engineError && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#0b0907] text-center px-6">
          <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-widest text-[#f5c64c]">
            SHERU BHAI GAME
          </div>
          <div className="mt-3 text-xs uppercase tracking-[0.25em] text-[#e8dcc2]/85 font-bold">
            WORLDS RICHES PERSON IN THE WORLD
          </div>
        </div>
      )}

      {/* WebGL Initialization Recovery Screen */}
      {engineError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0907]/95 p-6">
          <div className="max-w-sm w-full rounded-2xl border border-[#f5c64c]/65 bg-[#14100a] p-6 text-center space-y-4">
            <h1 className="font-display text-xl font-bold text-[#f5c64c]">
              SHERU BHAI GAME
            </h1>
            <p className="text-sm text-[#f3e8d0]/90">
              {engineError}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-3 rounded-xl bg-[#f5c64c] text-[#140e04] font-display font-bold text-sm cursor-pointer"
            >
              RETRY LAUNCH
            </button>
          </div>
        </div>
      )}

      {/* Title Screen */}
      {engineReady && !engineError && hud.phase === 'title' && (
        <TitleOverlay onStart={() => engineRef.current?.startGame()} />
      )}

      {/* Active Gameplay HUD */}
      {hud.phase === 'playing' && !hud.vlogMode && (
        <GameHud
          hud={hud}
          toast={toast}
          auraPop={auraPop}
          phoneOpen={phoneOpen}
          onTogglePhone={() => setPhoneOpen((p) => !p)}
          onCashRain={() => engineRef.current?.triggerCashRain()}
          onEnterExitVehicle={() => engineRef.current?.toggleEnterExitVehicle()}
          onToggleSunglasses={() => engineRef.current?.toggleSunglasses()}
          onToggleMute={() => engineRef.current?.toggleAudioMute()}
          onToggleAnthem={() => engineRef.current?.toggleAnthemMusic()}
          onToggleAutoRun={() => engineRef.current?.toggleAutoRun()}
          onPause={() => {
            setPhoneOpen(false);
            engineRef.current?.setPaused(true);
          }}
          onCancelMission={() => engineRef.current?.cancelMission()}
          onVirtualInput={(inp) => engineRef.current?.setVirtualInput(inp)}
          onJumpTap={() => engineRef.current?.triggerJumpOrDriftTap()}
        />
      )}

      {/* Clean HUD-Free Vlog / Reel Camera Mode Overlay */}
      {hud.phase === 'playing' && hud.vlogMode && (
        <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <div className="bg-[#110d08]/85 border border-[#f5c64c]/60 rounded-lg px-3.5 py-1.5 text-xs font-display font-bold text-[#f5c64c]">
              SHERU VLOG CAMERA · {hud.vlogAngle === 'orbit' ? '360° ORBIT' : 'SELFIE ANGLE'}
            </div>
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  engineRef.current?.setVlogAngle(hud.vlogAngle === 'orbit' ? 'selfie' : 'orbit')
                }
                className="px-3.5 py-2 rounded-xl bg-[#14100a]/90 border border-[#f5c64c]/60 text-xs font-semibold text-[#fff5d6] flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#f5c64c]" />
                <span>Switch Angle</span>
              </button>
              <button
                type="button"
                onClick={handleSnapPhoto}
                className="px-4 py-2 rounded-xl bg-[#f5c64c] text-[#140e04] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Snap PNG</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setVlogMode(false)}
                aria-label="Exit Vlog Camera Mode"
                className="p-2 rounded-xl bg-[#14100a]/90 border border-[#f5c64c]/60 text-[#fff5d6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="mx-auto mb-3 bg-[#0e0b07]/85 border border-[#f5c64c]/65 rounded-xl px-6 py-2.5 text-center max-w-xl">
            <div className="font-display text-sm sm:text-base font-bold text-[#f5c64c]">
              {vlogCaption}
            </div>
          </div>
        </div>
      )}

      {/* Camera Flash Effect */}
      {flashKey > 0 && (
        <div
          key={flashKey}
          className="fixed inset-0 z-50 bg-white pointer-events-none animate-camera-flash"
        />
      )}

      {/* Collapsible 24K Gold Smartphone */}
      {hud.phase === 'playing' && phoneOpen && !hud.vlogMode && (
        <GoldPhone
          hud={hud}
          vlogCaption={vlogCaption}
          onChangeVlogCaption={setVlogCaption}
          onClose={() => setPhoneOpen(false)}
          onSpawnVehicle={(type) => engineRef.current?.spawnVehicleFromGarage(type)}
          onStartMission={(id) => engineRef.current?.startMission(id)}
          onCancelMission={() => engineRef.current?.cancelMission()}
          onToggleVlogMode={(enabled, angle) => engineRef.current?.setVlogMode(enabled, angle)}
          onSnapPhoto={handleSnapPhoto}
          onSetTimeOfDay={(preset) => engineRef.current?.setTimeOfDay(preset)}
          onToggleBodyguards={(enabled) => engineRef.current?.setBodyguardsEnabled(enabled)}
          onToggleAudio={() => engineRef.current?.toggleAudioMute()}
          onToggleSunglasses={() => engineRef.current?.toggleSunglasses()}
          onFastTravel={(z) => engineRef.current?.fastTravel(z)}
        />
      )}

      {/* Pause Modal */}
      {hud.phase === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.setPaused(false)}
          onRestart={() => engineRef.current?.restartGame()}
          onTitle={() => {
            setPhoneOpen(false);
            engineRef.current?.returnToTitle();
          }}
        />
      )}

      {/* Mission Complete / Failed Modal */}
      {missionResult && hud.phase === 'playing' && (
        <MissionResultModal
          result={missionResult}
          onClose={() => setMissionResult(null)}
          onRetry={() => {
            const id = missionResult.missionId;
            setMissionResult(null);
            engineRef.current?.startMission(id);
          }}
        />
      )}
    </main>
  );
}
