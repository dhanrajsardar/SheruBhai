import React from 'react';
import { MissionResult, HudSnapshot } from '../game/types';
import { formatCompactWealth } from '../game/rules';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onRestart,
  onTitle,
}) => {
  return (
    <div className="fixed inset-0 z-40 bg-[#080604]/75 flex items-center justify-center p-4 pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="w-full max-w-sm rounded-2xl bg-[#130f0a] border-2 border-[#f5c64c]/75 p-6 shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
      >
        <h2
          id="pause-title"
          className="font-display text-2xl font-bold text-[#f5c64c] text-center tracking-wider"
        >
          GAME PAUSED
        </h2>
        <p className="text-xs text-[#cbbd9f] text-center mt-1">
          {hud.currentZone.name} · Lv.{hud.auraRank.level} {hud.auraRank.title}
        </p>

        <div className="grid grid-cols-2 gap-2.5 my-5">
          <div className="p-3 rounded-xl bg-[#1d170f] border border-[#f5c64c]/25 text-center">
            <div className="text-[10px] uppercase tracking-wider text-[#bcae90]">Net Worth</div>
            <div className="font-mono-num text-base font-bold text-[#f5c64c] mt-0.5">
              {formatCompactWealth(hud.netWorth)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#1d170f] border border-[#f5c64c]/25 text-center">
            <div className="text-[10px] uppercase tracking-wider text-[#bcae90]">Missions</div>
            <div className="font-mono-num text-base font-bold text-[#fff6e0] mt-0.5">
              {hud.completedMissionsCount} / 5
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-xl bg-[#f5c64c] hover:bg-[#ffd566] text-[#140e04] font-display font-extrabold text-sm tracking-wider cursor-pointer"
          >
            RESUME
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 rounded-xl bg-[#221b12] hover:bg-[#2f2518] text-[#fff6e0] border border-[#f5c64c]/35 font-semibold text-sm cursor-pointer"
          >
            Reset to Palace
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 rounded-xl bg-transparent hover:bg-white/5 text-[#cbbd9f] font-semibold text-sm cursor-pointer"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
};

interface MissionResultModalProps {
  result: MissionResult;
  onClose: () => void;
  onRetry: () => void;
}

export const MissionResultModal: React.FC<MissionResultModalProps> = ({
  result,
  onClose,
  onRetry,
}) => {
  return (
    <div className="fixed inset-0 z-40 bg-[#080604]/65 flex items-center justify-center p-4 pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-2xl bg-[#14100a] border-2 border-[#f5c64c] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.85)] text-center"
      >
        <div className="text-xs uppercase tracking-[0.22em] text-[#f5c64c] font-bold">
          {result.success ? 'Mission Complete' : 'Time Expired'}
        </div>
        <h3 className="font-display text-xl font-bold text-[#fff8e6] mt-1">{result.title}</h3>

        <div className="grid grid-cols-3 gap-2 my-5">
          <div className="p-2.5 rounded-xl bg-[#1e170e] border border-[#f5c64c]/25">
            <div className="text-[10px] uppercase text-[#bcae90]">Cash</div>
            <div className="font-mono-num text-sm font-bold text-[#f5c64c]">
              +{formatCompactWealth(result.rewardWealth)}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#1e170e] border border-[#f5c64c]/25">
            <div className="text-[10px] uppercase text-[#bcae90]">Aura</div>
            <div className="font-mono-num text-sm font-bold text-[#34d399]">
              +{result.rewardAura}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#1e170e] border border-[#f5c64c]/25">
            <div className="text-[10px] uppercase text-[#bcae90]">Time</div>
            <div className="font-mono-num text-sm font-bold text-[#fff6e0]">
              {result.timeUsed}s
            </div>
          </div>
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onRetry}
            className="flex-1 py-2.5 rounded-xl bg-[#221b12] border border-[#f5c64c]/40 text-[#fff6e0] font-semibold text-sm cursor-pointer"
          >
            Replay
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-[#f5c64c] hover:bg-[#ffd566] text-[#140e04] font-display font-bold text-sm cursor-pointer"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
};
