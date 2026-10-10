import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Cell,
  type Grid,
  countCells,
  createGrid,
  deserializeLevel,
  formatAscii,
  serializeLevel,
} from '../engine';
import { activePalette } from '../render/palette';
import { Footer } from './Footer';

const SIZES = [
  { label: 'Klein', width: 40, height: 26 },
  { label: 'Normal', width: 60, height: 38 },
  { label: 'Gross', width: 76, height: 48 },
] as const;

/** Below this a level has no room to play in - snakes need open cells to spawn. */
const MIN_OPEN_CELLS = 40;

export function LevelEditor({
  initialGrid,
  onPlay,
  onExit,
}: {
  initialGrid?: Grid | undefined;
  onPlay: (layout: string) => void;
  onExit: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The board is a mutable buffer painted cell by cell, not render state.
  // React only tracks the summary it needs to display and redraw on.
  const [initial] = useState(() => initialGrid ?? createGrid(60, 38));
  const gridRef = useRef<Grid>(initial);
  const [stats, setStats] = useState(() => summarise(initial));
  const [tool, setTool] = useState<'wall' | 'erase'>('wall');
  const [copied, setCopied] = useState(false);

  const playable = stats.openCells >= MIN_OPEN_CELLS;

  const paintAt = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      const grid = gridRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const cell = Math.min(rect.width / grid.width, rect.height / grid.height);
      const originX = (rect.width - cell * grid.width) / 2;
      const originY = (rect.height - cell * grid.height) / 2;

      const x = Math.floor((clientX - rect.left - originX) / cell);
      const y = Math.floor((clientY - rect.top - originY) / cell);

      // The border is the player's only safe ground; it stays solid.
      if (x <= 0 || y <= 0 || x >= grid.width - 1 || y >= grid.height - 1) return;

      const index = y * grid.width + x;
      const next = tool === 'wall' ? Cell.SOLID : Cell.OPEN;
      if (grid.cells[index] === next) return;

      grid.cells[index] = next;
      setStats(summarise(grid));
    },
    [tool],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const grid = gridRef.current;
    if (!canvas || !ctx) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);

    const cell = Math.min(canvas.width / grid.width, canvas.height / grid.height);
    const originX = (canvas.width - cell * grid.width) / 2;
    const originY = (canvas.height - cell * grid.height) / 2;

    const palette = activePalette();
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let y = 0; y < grid.height; y++) {
      for (let x = 0; x < grid.width; x++) {
        const value = grid.cells[y * grid.width + x];
        ctx.fillStyle = value === Cell.SOLID ? palette.solid : palette.open;
        ctx.fillRect(originX + x * cell, originY + y * cell, cell - 0.5, cell - 0.5);
      }
    }
  }, [stats]);

  function resize(width: number, height: number): void {
    gridRef.current = createGrid(width, height);
    setStats(summarise(gridRef.current));
  }

  function clear(): void {
    resize(stats.width, stats.height);
  }

  async function share(): Promise<void> {
    const code = serializeLevel(gridRef.current);
    const url = `${location.origin}${location.pathname}#level=${code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: put the code in the address bar so it can be copied.
      location.hash = `level=${code}`;
    }
  }

  return (
    <div className="editor">
      <div className="editor__bar">
        <div className="editor__group" role="group" aria-label="Werkzeug">
          <button
            className={`button button--small${tool === 'wall' ? '' : ' button--ghost'}`}
            onClick={() => setTool('wall')}
            aria-pressed={tool === 'wall'}
          >
            Mauer
          </button>
          <button
            className={`button button--small${tool === 'erase' ? '' : ' button--ghost'}`}
            onClick={() => setTool('erase')}
            aria-pressed={tool === 'erase'}
          >
            Radieren
          </button>
        </div>

        <div className="editor__group" role="group" aria-label="Feldgroesse">
          {SIZES.map((size) => (
            <button
              key={size.label}
              className={`button button--small${
                stats.width === size.width && stats.height === size.height ? '' : ' button--ghost'
              }`}
              onClick={() => resize(size.width, size.height)}
            >
              {size.label}
            </button>
          ))}
        </div>

        <div className="editor__group">
          <button className="button button--small button--ghost" onClick={clear}>
            Leeren
          </button>
          <button className="button button--small button--ghost" onClick={() => void share()}>
            {copied ? 'Link kopiert' : 'Teilen'}
          </button>
        </div>
      </div>

      <div className="editor__canvas-wrap">
        <canvas
          ref={canvasRef}
          className="editor__canvas"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            paintAt(event.clientX, event.clientY);
          }}
          onPointerMove={(event) => {
            if (event.buttons !== 0) paintAt(event.clientX, event.clientY);
          }}
        />
      </div>

      <div className="editor__footer">
        <span className="editor__hint">
          {playable
            ? `${stats.openCells} freie Felder`
            : `Zu wenig Platz - mindestens ${MIN_OPEN_CELLS} freie Felder noetig`}
        </span>
        <div className="editor__group">
          <button className="button button--ghost" onClick={onExit}>
            Zurueck
          </button>
          <button
            className="button"
            onClick={() => onPlay(formatAscii(gridRef.current))}
            disabled={!playable}
          >
            Testen
          </button>
        </div>
      </div>
      <Footer />
    </div>
  );
}

function summarise(grid: Grid): { width: number; height: number; openCells: number } {
  return { width: grid.width, height: grid.height, openCells: countCells(grid, Cell.OPEN) };
}

/** Reads a shared level out of the URL hash, if there is one. */
export function gridFromHash(): Grid | null {
  const match = /(?:^|[#&])level=([A-Za-z0-9_-]+)/.exec(location.hash);
  if (!match?.[1]) return null;

  try {
    return deserializeLevel(match[1]);
  } catch {
    return null;
  }
}
