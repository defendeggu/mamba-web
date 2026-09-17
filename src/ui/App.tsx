import { useCallback, useRef, useState } from 'react';
import { useGame } from '../react/useGame';
import { useSwipe } from '../react/useSwipe';
import { MobileControls } from '../react/MobileControls';
import { createAudio } from '../audio/audio';
import type { GameEvent } from '../engine';
import { Hud } from './Hud';
import { Overlay } from './Overlay';

export function App() {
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

  const { hud, command, pushInput } = useGame(canvasRef, {}, handleEvents);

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
        <Overlay hud={hud} command={command} />
      </div>

      <MobileControls onPress={pushInput} />
    </div>
  );
}
