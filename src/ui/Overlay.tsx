import { useState } from 'react';
import { DeathCause, type GameCommand, GameState } from '../engine';
import type { HudState } from '../react/useGame';
import type { Theme } from '../render/palette';
import { Highscores } from './Highscores';
import { ScoreSubmit } from './ScoreSubmit';
import { applyTheme, rememberedTheme } from './theme';

const DEATH_MESSAGE: Record<DeathCause, string> = {
  [DeathCause.SnakeHitPlayer]: 'Die Schlange hat dich erwischt.',
  [DeathCause.SnakeHitTrail]: 'Die Schlange hat deinen Faden zerrissen.',
  [DeathCause.SelfIntersect]: 'Du bist in dein eigenes Netz gelaufen.',
  [DeathCause.Timeout]: 'Zu lange kein Netz geschlossen.',
};

export function Overlay({
  hud,
  command,
  onOpenEditor,
}: {
  hud: HudState;
  command: (command: GameCommand) => void;
  onOpenEditor: () => void;
}) {
  switch (hud.state) {
    case GameState.Menu:
      return <MenuPanel hud={hud} command={command} onOpenEditor={onOpenEditor} />;

    case GameState.Paused:
      return (
        <Panel>
          <h2 className="panel__title">Pause</h2>
          <button className="button" onClick={() => command('resume')} autoFocus>
            Weiter
          </button>
        </Panel>
      );

    case GameState.LevelIntro:
      return (
        <Panel transparent>
          <h2 className="panel__title panel__title--soft">Level {hud.level}</h2>
          {hud.deathCause !== null && (
            <p className="panel__lead panel__lead--danger">{DEATH_MESSAGE[hud.deathCause]}</p>
          )}
        </Panel>
      );

    case GameState.LevelComplete:
      return (
        <Panel transparent>
          <h2 className="panel__title panel__title--soft">Level {hud.level} geschafft</h2>
          <p className="panel__lead">{hud.fillPercent}% erobert</p>
        </Panel>
      );

    case GameState.Dying:
      return (
        <Panel transparent>
          {hud.deathCause !== null && (
            <p className="panel__lead panel__lead--danger">{DEATH_MESSAGE[hud.deathCause]}</p>
          )}
        </Panel>
      );

    case GameState.GameOver:
      return (
        <Panel>
          <h2 className="panel__title">Game Over</h2>
          <p className="panel__lead">
            {hud.score.toLocaleString('de-CH')} Punkte in Level {hud.level}
          </p>
          <ScoreSubmit score={hud.score} level={hud.level} />
          <button className="button" onClick={() => command('restart')}>
            Nochmal
          </button>
        </Panel>
      );

    case GameState.Playing:
      return null;
  }
}

function MenuPanel({
  hud,
  command,
  onOpenEditor,
}: {
  hud: HudState;
  command: (command: GameCommand) => void;
  onOpenEditor: () => void;
}) {
  const [showScores, setShowScores] = useState(false);

  return (
    <Panel>
      <h1 className="panel__title">MAMBA</h1>

      {showScores ? (
        <>
          <h2 className="panel__title panel__title--soft">Bestenliste</h2>
          <Highscores />
          <button className="button" onClick={() => setShowScores(false)}>
            Zurueck
          </button>
        </>
      ) : (
        <>
          <p className="panel__lead">
            Spinne Netze durchs offene Feld und schliesse Flaechen ein. Erreiche{' '}
            {hud.targetPercent}%, bevor dich die Schlange erwischt.
          </p>
          <ul className="panel__keys">
            <li>
              <kbd>&larr;</kbd> <kbd>&uarr;</kbd> <kbd>&darr;</kbd> <kbd>&rarr;</kbd> oder{' '}
              <kbd>WASD</kbd> bewegen
            </li>
            <li>
              <kbd>P</kbd> pausieren
            </li>
          </ul>
          <ThemeSwitch />
          <div className="panel__actions">
            <button className="button" onClick={() => command('start')} autoFocus>
              Spiel starten
            </button>
            <button className="button button--ghost" onClick={() => setShowScores(true)}>
              Bestenliste
            </button>
            <button className="button button--ghost" onClick={onOpenEditor}>
              Editor
            </button>
          </div>
          <p className="panel__version">Version {__APP_VERSION__}</p>
        </>
      )}
    </Panel>
  );
}

const THEMES: { value: Theme; label: string }[] = [
  { value: 'dark', label: 'Dunkel' },
  { value: 'light', label: 'Hell' },
  { value: 'retro', label: 'Retro' },
];

function ThemeSwitch() {
  const [theme, setTheme] = useState(rememberedTheme);

  function choose(next: Theme): void {
    applyTheme(next);
    setTheme(next);
  }

  return (
    <div className="theme-switch" role="group" aria-labelledby="theme-switch-label">
      <span id="theme-switch-label" className="theme-switch__label">
        Darstellung
      </span>
      <div className="theme-switch__options">
        {THEMES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className="theme-switch__option"
            aria-pressed={theme === value}
            onClick={() => choose(value)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Panel({ children, transparent }: { children: React.ReactNode; transparent?: boolean }) {
  return (
    <div className={`overlay${transparent ? ' overlay--transparent' : ''}`}>
      <div className="panel">{children}</div>
    </div>
  );
}
