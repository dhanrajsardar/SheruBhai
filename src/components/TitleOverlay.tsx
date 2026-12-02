import React from 'react';

interface TitleOverlayProps {
  onStart: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({ onStart }) => {
  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between safe-area-padding p-3 sm:p-5 md:p-8 overflow-y-auto max-h-[100dvh]"
      style={{
        background:
          'linear-gradient(90deg, rgba(10,8,6,0.84) 0%, rgba(10,8,6,0.48) 50%, rgba(10,8,6,0.08) 100%)',
      }}
    >
      {/* Top Spacer */}
      <div className="shrink-0 h-1 sm:h-2" />

      {/* Main Content Block (Tight flex gap, auto-fitting all screen heights) */}
      <div className="max-w-lg pointer-events-auto flex flex-col items-start gap-2.5 sm:gap-4 md:gap-5 my-auto">
        {/* SVG Title Logo */}
        <svg
          viewBox="0 0 460 175"
          className="w-full max-w-[280px] xs:max-w-[340px] sm:max-w-[400px] h-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)] shrink-0"
          role="img"
          aria-label="SHERU BHAI GAME"
        >
          <defs>
            <linearGradient id="goldBar" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff2b2" />
              <stop offset="45%" stopColor="#f5c64c" />
              <stop offset="100%" stopColor="#b87e14" />
            </linearGradient>
          </defs>

          {/* Crown Crest */}
          <g transform="translate(8, 10)">
            <polygon
              points="36,4 48,24 66,12 60,36 12,36 6,12 24,24"
              fill="url(#goldBar)"
              stroke="#1b1408"
              strokeWidth="2"
            />
            <rect x="12" y="38" width="48" height="6" rx="2" fill="#f5c64c" />
            <circle cx="36" cy="24" r="4" fill="#1b1408" />
          </g>

          {/* Accent Line & Subtitle */}
          <line x1="94" y1="34" x2="350" y2="34" stroke="url(#goldBar)" strokeWidth="2.5" />
          <text
            x="94"
            y="24"
            fill="#f5c64c"
            fontSize="12"
            fontWeight="700"
            letterSpacing="4.5"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            TRILLIONAIRE OPEN WORLD
          </text>

          {/* Primary Wordmark */}
          <text
            x="8"
            y="106"
            fill="#fff8e1"
            stroke="#161006"
            strokeWidth="5"
            paintOrder="stroke fill"
            fontSize="54"
            fontWeight="800"
            letterSpacing="3"
            fontFamily="Cinzel, Georgia, serif"
          >
            SHERU BHAI
          </text>
          <text
            x="10"
            y="154"
            fill="url(#goldBar)"
            stroke="#161006"
            strokeWidth="4"
            paintOrder="stroke fill"
            fontSize="36"
            fontWeight="700"
            letterSpacing="11"
            fontFamily="Cinzel, Georgia, serif"
          >
            GAME
          </text>
        </svg>

        {/* Updated Description Text */}
        <p className="text-xs sm:text-sm md:text-base font-semibold text-[#f5e9cf] leading-snug max-w-md hud-text-shadow tracking-wide">
          Arbon kharbon, trillion, billion, ghrop-ghrop millions, ghrop-ghrop trillion dollars Game
        </p>

        {/* Primary CTA Button */}
        <div className="pt-1">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-6 sm:px-8 py-3 sm:py-4 rounded-xl bg-[#f5c64c] hover:bg-[#ffd566] active:scale-[0.97] text-[#140e04] font-display font-extrabold text-sm sm:text-base md:text-lg tracking-wider transition-all cursor-pointer shadow-[0_8px_28px_rgba(245,198,76,0.45)] border border-[#fff2b2] whitespace-nowrap"
          >
            PLAY AS SHERU BHAI
          </button>
        </div>
      </div>

      {/* Control Hint Line */}
      <div className="w-full text-left md:text-center text-[10px] sm:text-xs text-[#e4dac4]/85 hud-text-shadow tracking-wide mt-2 shrink-0">
        WASD Move &amp; Drive · Shift Sprint / Nitro · Space Jump / Drift · E Enter Vehicle · F Cash Rain · P Gold Phone
      </div>
    </div>
  );
};
