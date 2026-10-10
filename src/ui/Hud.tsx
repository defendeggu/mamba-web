import type { ReactNode } from 'react';
import type { HudState } from '../react/useGame';

const WARNING_SECONDS = 5;

export function Hud({
  hud,
  muted,
  onToggleMute,
}: {
  hud: HudState;
  muted: boolean;
  onToggleMute: () => void;
}) {
  const progress = Math.min(100, (hud.fillPercent / hud.targetPercent) * 100);
  const urgent = hud.seconds <= WARNING_SECONDS;

  return (
    <header className="hud">
      <div className="hud__group">
        <Stat label="Punkte" value={hud.score.toLocaleString('de-CH')} />
        <Stat label="Level" value={hud.level} />
        <Stat label="Leben" value={<Lives count={hud.lives} />} />
      </div>

      <div className="hud__progress" aria-label="Eroberte Flaeche">
        <div className="hud__progress-bar">
          <div className="hud__progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <span className="hud__progress-label">
          {hud.fillPercent}% / {hud.targetPercent}%
        </span>
      </div>

      <div className={`hud__timer${urgent ? ' hud__timer--urgent' : ''}`}>
        <span className="stat__label">Netz</span>
        <span className="hud__timer-value">{hud.seconds}s</span>
      </div>

      <button
        type="button"
        className="hud__mute"
        onClick={onToggleMute}
        aria-pressed={muted}
        aria-label={muted ? 'Ton einschalten' : 'Ton ausschalten'}
      >
        <span aria-hidden="true">{muted ? '\u{1F507}' : '\u{1F50A}'}</span>
      </button>
    </header>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="stat">
      <span className="stat__label">{label}</span>
      <span className="stat__value">{value}</span>
    </div>
  );
}

function Lives({ count }: { count: number }) {
  const lives = Math.max(0, count);
  if (lives === 0) return <>—</>;

  return (
    <span className="lives" role="img" aria-label={`${lives} Leben`}>
      {Array.from({ length: lives }, (_, i) => (
        <SpiderIcon key={i} />
      ))}
    </span>
  );
}

// Mirrors drawPlayer in the renderer, in cell units: body radius 0.36, legs reach 1.9x that.
// Colours come from CSS so they follow the theme.
const SPIDER_RADIUS = 0.36;
const SPIDER_LEGS = Array.from({ length: 8 }, (_, i) => {
  const angle = (i / 8) * Math.PI * 2;
  const reach = SPIDER_RADIUS * 1.9;
  return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach };
});

function SpiderIcon() {
  return (
    <svg className="lives__spider" viewBox="-0.75 -0.75 1.5 1.5" aria-hidden="true">
      <g className="lives__legs" strokeWidth={0.09} strokeLinecap="round">
        {SPIDER_LEGS.map((leg, i) => (
          <line key={i} x1={0} y1={0} x2={leg.x} y2={leg.y} />
        ))}
      </g>
      <circle className="lives__body" r={SPIDER_RADIUS} />
    </svg>
  );
}
