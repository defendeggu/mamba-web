import { useCallback, useRef, useState } from 'react';
import { useGame } from '../react/useGame';
import { useSwipe } from '../react/useSwipe';
import { MobileControls } from '../react/MobileControls';
import { createAudio } from '../audio/audio';
import { type GameEvent, type Grid, type LevelConfig, levelFromLayout } from '../engine';
import { Footer } from './Footer';
import { Hud } from './Hud';
import { Overlay } from './Overlay';
import { LevelEditor, gridFromHash } from './LevelEditor';

type View =
  | { kind: 'game'; level: LevelConfig | null; nonce: number }
  | { kind: 'editor'; grid: Grid | null };

export function App() {
  const [view, setView] = useState<View>(() => {
    const shared = gridFromHash();
    return shared ? { kind: 'editor', grid: shared } : { kind: 'game', level: null, nonce: 0 };
  });

  if (view.kind === 'editor') {
    return (
      <LevelEditor
        initialGrid={view.grid ?? undefined}
        onPlay={(layout) =>
          setView({ kind: 'game', level: levelFromLayout(layout), nonce: Date.now() })
        }
        onExit={() => setView({ kind: 'game', level: null, nonce: Date.now() })}
      />
    );
  }

  return (
    // Remounting is what swaps the level: the Game instance is created once
    // per mount, so a new board needs a new component instance.
    <GameView
      key={`${view.level?.name ?? 'standard'}-${view.nonce}`}
      level={view.level}
      onOpenEditor={() => setView({ kind: 'editor', grid: null })}
    />
  );
}

function GameView({
  level,
  onOpenEditor,
}: {
  level: LevelConfig | null;
  onOpenEditor: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  const [audio] = useState(createAudio);
  const [muted, setMuted] = useState(false);

  const handleEvents = useCallback(
    (events: GameEvent[]) => {
      audio.handle(events);
    },
    [audio],
  );

  const [options] = useState(() => (level ? { level } : {}));
  const { hud, command, pushInput } = useGame(canvasRef, options, handleEvents);

  useSwipe(boardRef, pushInput);

  const toggleMute = useCallback(() => {
    setMuted((wasMuted) => {
      audio.setMuted(!wasMuted);
      return !wasMuted;
    });
  }, [audio]);

  return (
    <div className="app">
      <Hud hud={hud} muted={muted} onToggleMute={toggleMute} />

      <div className="board" ref={boardRef}>
        <canvas ref={canvasRef} className="board__canvas" />
        <Overlay hud={hud} command={command} onOpenEditor={onOpenEditor} />
      </div>

      <MobileControls onPress={pushInput} />
      <Footer />
    </div>
  );
}
