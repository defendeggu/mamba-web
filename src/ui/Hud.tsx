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
        <Stat label="Leben" value={'●'.repeat(Math.max(0, hud.lives)) || '—'} />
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

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="stat">
      <span className="stat__label">{label}</span>
      <span className="stat__value">{value}</span>
    </div>
  );
}
