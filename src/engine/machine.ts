import { GameState } from './types';

const TRANSITIONS: Record<GameState, readonly GameState[]> = {
  [GameState.Menu]: [GameState.LevelIntro],
  [GameState.LevelIntro]: [GameState.Playing, GameState.Menu],
  [GameState.Playing]: [
    GameState.Paused,
    GameState.Dying,
    GameState.LevelComplete,
    GameState.Menu,
  ],
  [GameState.Paused]: [GameState.Playing, GameState.Menu],
  [GameState.Dying]: [GameState.LevelIntro, GameState.GameOver, GameState.Menu],
  [GameState.LevelComplete]: [GameState.LevelIntro, GameState.Menu],
  [GameState.GameOver]: [GameState.Menu],
};

export function canTransition(from: GameState, to: GameState): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Only `playing` runs the simulation; everything else is a freeze frame. */
export function isSimulating(state: GameState): boolean {
  return state === GameState.Playing;
}
