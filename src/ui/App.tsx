import { useRef } from 'react';
import { useGame } from '../react/useGame';
import { Hud } from './Hud';
import { Overlay } from './Overlay';

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { hud, command } = useGame(canvasRef);

  return (
    <div className="app">
      <Hud hud={hud} />
      <div className="board">
        <canvas ref={canvasRef} className="board__canvas" />
        <Overlay hud={hud} command={command} />
      </div>
    </div>
  );
}
