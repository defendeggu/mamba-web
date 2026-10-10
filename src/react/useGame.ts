import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  createGame,
  type DeathCause,
  type Dir,
  type Game,
  type GameCommand,
  type GameEvent,
  type GameOptions,
  GameState,
} from '../engine';
import { createRenderer } from '../render/renderer';

export interface HudState {
  state: GameState;
  level: number;
  score: number;
  lives: number;
  /** Whole seconds left on the web timer - the store only notifies when this changes. */
  seconds: number;
  fillPercent: number;
  targetPercent: number;
  deathCause: DeathCause | null;
}

const INITIAL_HUD: HudState = {
  state: GameState.Menu,
  level: 1,
  score: 0,
  lives: 3,
  seconds: 30,
  fillPercent: 0,
  targetPercent: 75,
  deathCause: null,
};

function hudEquals(a: HudState, b: HudState): boolean {
  return (
    a.state === b.state &&
    a.level === b.level &&
    a.score === b.score &&
    a.lives === b.lives &&
    a.seconds === b.seconds &&
    a.fillPercent === b.fillPercent &&
    a.targetPercent === b.targetPercent &&
    a.deathCause === b.deathCause
  );
}

function createHudStore() {
  let current = INITIAL_HUD;
  const listeners = new Set<() => void>();

  return {
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    get(): HudState {
      return current;
    },
    publish(next: HudState): void {
      if (hudEquals(current, next)) return;
      current = next;
      for (const listener of listeners) listener();
    },
  };
}

const KEY_TO_DIR: Record<string, Dir> = {
  ArrowUp: 0,
  ArrowRight: 1,
  ArrowDown: 2,
  ArrowLeft: 3,
  w: 0,
  d: 1,
  s: 2,
  a: 3,
  W: 0,
  D: 1,
  S: 2,
  A: 3,
};

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

export interface UseGameResult {
  hud: HudState;
  command: (command: GameCommand) => void;
  pushInput: (dir: Dir) => void;
}

export function useGame(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  options: GameOptions = {},
  onEvents?: (events: GameEvent[]) => void,
): UseGameResult {
  // A lazy initializer keeps one Game instance for the component's lifetime
  // without ever touching a ref during render.
  const [game] = useState<Game>(() => createGame(options));
  const [store] = useState(createHudStore);

  // Held in a ref so a changing callback never tears down the animation loop.
  const eventSink = useRef(onEvents);
  useEffect(() => {
    eventSink.current = onEvents;
  }, [onEvents]);

  const hud = useSyncExternalStore(store.subscribe, store.get, store.get);

  const command = useCallback(
    (next: GameCommand) => {
      game.command(next);
    },
    [game],
  );

  const pushInput = useCallback(
    (dir: Dir) => {
      game.pushInput(dir);
    },
    [game],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = createRenderer(canvas);
    const parent = canvas.parentElement ?? canvas;

    // clientWidth/Height is the content box, so the board's border is excluded.
    const syncSize = (): void => renderer.resize(parent.clientWidth, parent.clientHeight);

    const observer = new ResizeObserver(syncSize);
    observer.observe(parent);
    syncSize();

    let frame = 0;
    let previous = performance.now();

    const loop = (now: number): void => {
      const dtMs = now - previous;
      previous = now;

      game.tick(dtMs);

      const events = game.drainEvents();
      if (events.length > 0) eventSink.current?.(events);

      renderer.draw(game.snapshot, dtMs);

      const { snapshot } = game;
      store.publish({
        state: snapshot.state,
        level: snapshot.level,
        score: snapshot.score,
        lives: snapshot.lives,
        seconds: Math.max(0, Math.ceil(snapshot.webTimeLeftMs / 1000)),
        fillPercent: Math.floor(snapshot.fillRatio * 100),
        targetPercent: Math.round(snapshot.targetFill * 100),
        deathCause: snapshot.deathCause,
      });

      frame = requestAnimationFrame(loop);
    };

    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.destroy();
    };
  }, [canvasRef, store, game]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      // Typing a name must not steer the snake or swallow letters like W/A/S/D/P.
      if (isEditable(event.target)) return;

      const dir = KEY_TO_DIR[event.key];
      if (dir !== undefined) {
        event.preventDefault();
        game.pushInput(dir);
        return;
      }

      if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') {
        event.preventDefault();
        game.command(game.snapshot.state === GameState.Paused ? 'resume' : 'pause');
      }
    };

    // Losing focus mid-web would otherwise burn the 30s timer off-screen.
    const onBlur = (): void => game.command('pause');

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', onBlur);
    };
  }, [game]);

  return { hud, command, pushInput };
}
