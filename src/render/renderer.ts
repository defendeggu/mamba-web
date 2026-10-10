import { Cell, type GameSnapshot, GameState, type Grid, type Vec2 } from '../engine';
import { activePalette } from './palette';

export interface Renderer {
  resize(cssWidth: number, cssHeight: number): void;
  draw(snapshot: GameSnapshot, dtMs: number): void;
  destroy(): void;
}

/** Cells per second the smoothed render position chases the logical one. */
const SMOOTHING = 22;
/** Beyond this many cells a move is a teleport (respawn, level load), so snap. */
const SNAP_DISTANCE = 3;

interface Smoothed {
  x: number;
  y: number;
}

export function createRenderer(canvas: HTMLCanvasElement): Renderer {
  const context2d = canvas.getContext('2d', { alpha: false });
  if (!context2d) throw new Error('2D canvas context unavailable');
  // Hoisted function declarations below would otherwise see the pre-narrowed type.
  const ctx: CanvasRenderingContext2D = context2d;

  let cssWidth = canvas.clientWidth || 800;
  let cssHeight = canvas.clientHeight || 500;
  let dpr = 1;

  let lastGrid: Grid | null = null;
  const playerPos: Smoothed = { x: 0, y: 0 };
  const snakePositions: Smoothed[] = [];
  let elapsed = 0;
  let palette = activePalette();

  /**
   * Only the backing store is set here. The display size comes from CSS, which
   * keeps the canvas out of layout entirely - setting an explicit pixel size
   * here let it grow its own container and resize itself forever.
   */
  function resize(nextWidth: number, nextHeight: number): void {
    cssWidth = Math.max(1, nextWidth);
    cssHeight = Math.max(1, nextHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    const width = Math.round(cssWidth * dpr);
    const height = Math.round(cssHeight * dpr);
    if (canvas.width === width && canvas.height === height) return;

    canvas.width = width;
    canvas.height = height;
  }

  function approach(current: Smoothed, targetX: number, targetY: number, dtSeconds: number): void {
    const dx = targetX - current.x;
    const dy = targetY - current.y;

    if (Math.abs(dx) > SNAP_DISTANCE || Math.abs(dy) > SNAP_DISTANCE) {
      current.x = targetX;
      current.y = targetY;
      return;
    }

    const t = Math.min(1, dtSeconds * SMOOTHING);
    current.x += dx * t;
    current.y += dy * t;
  }

  function draw(snapshot: GameSnapshot, dtMs: number): void {
    const dtSeconds = Math.min(dtMs, 100) / 1000;
    elapsed += dtSeconds;
    // Re-read per frame so a theme switch shows up without recreating the renderer.
    palette = activePalette();

    const { grid, player, state } = snapshot;

    if (grid !== lastGrid) {
      lastGrid = grid;
      playerPos.x = player.x;
      playerPos.y = player.y;
      snakePositions.length = 0;
    }

    const cell = Math.max(
      2,
      Math.floor(Math.min((cssWidth * dpr) / grid.width, (cssHeight * dpr) / grid.height)),
    );
    const boardWidth = cell * grid.width;
    const boardHeight = cell * grid.height;
    const originX = Math.floor(((cssWidth * dpr) - boardWidth) / 2);
    const originY = Math.floor(((cssHeight * dpr) - boardHeight) / 2);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(originX, originY);

    drawCells(grid, cell);
    drawSnakes(snapshot, cell, dtSeconds);
    drawPlayer(snapshot, cell, dtSeconds, state);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /**
   * One path per cell state, filled once. Batching this way keeps a 60x38 board
   * at four fill calls instead of ~2300.
   */
  function drawCells(grid: Grid, cell: number): void {
    const paths: Record<number, Path2D> = {
      [Cell.OPEN]: new Path2D(),
      [Cell.FILLED]: new Path2D(),
      [Cell.SOLID]: new Path2D(),
      [Cell.TRAIL]: new Path2D(),
    };

    for (let y = 0; y < grid.height; y++) {
      for (let x = 0; x < grid.width; x++) {
        const value = grid.cells[y * grid.width + x] as Cell;
        paths[value]?.rect(x * cell, y * cell, cell, cell);
      }
    }

    ctx.fillStyle = palette.open;
    ctx.fill(paths[Cell.OPEN] as Path2D);

    ctx.fillStyle = palette.solid;
    ctx.fill(paths[Cell.SOLID] as Path2D);

    ctx.fillStyle = palette.filled;
    ctx.fill(paths[Cell.FILLED] as Path2D);

    const pulse = 0.65 + 0.35 * Math.sin(elapsed * 9);
    ctx.fillStyle = palette.trail;
    ctx.globalAlpha = pulse;
    ctx.fill(paths[Cell.TRAIL] as Path2D);
    ctx.globalAlpha = 1;
  }

  function drawSnakes(snapshot: GameSnapshot, cell: number, dtSeconds: number): void {
    const { snakes } = snapshot;

    while (snakePositions.length < snakes.length) {
      const head = snakes[snakePositions.length]?.body[0] as Vec2 | undefined;
      snakePositions.push({ x: head?.x ?? 0, y: head?.y ?? 0 });
    }
    snakePositions.length = snakes.length;

    for (let s = 0; s < snakes.length; s++) {
      const snake = snakes[s];
      const smoothed = snakePositions[s];
      if (!snake || !smoothed) continue;

      const head = snake.body[0] as Vec2;
      approach(smoothed, head.x, head.y, dtSeconds);

      for (let i = snake.body.length - 1; i >= 1; i--) {
        const seg = snake.body[i] as Vec2;
        const t = i / snake.body.length;
        const radius = cell * (0.42 - 0.16 * t);
        ctx.fillStyle = palette.snakeBody;
        ctx.globalAlpha = 0.5 + 0.5 * (1 - t);
        circle((seg.x + 0.5) * cell, (seg.y + 0.5) * cell, radius);
      }
      ctx.globalAlpha = 1;

      const cx = (smoothed.x + 0.5) * cell;
      const cy = (smoothed.y + 0.5) * cell;
      ctx.fillStyle = palette.snakeHead;
      circle(cx, cy, cell * 0.48);

      ctx.fillStyle = palette.snakeEye;
      const eye = cell * 0.13;
      circle(cx + snake.dx * cell * 0.16, cy - cell * 0.12, eye);
      circle(cx + snake.dx * cell * 0.16, cy + cell * 0.12, eye);
    }
  }

  function drawPlayer(
    snapshot: GameSnapshot,
    cell: number,
    dtSeconds: number,
    state: GameState,
  ): void {
    const { player } = snapshot;
    approach(playerPos, player.x, player.y, dtSeconds);

    const cx = (playerPos.x + 0.5) * cell;
    const cy = (playerPos.y + 0.5) * cell;
    const radius = cell * 0.36;

    if (state === GameState.Dying) {
      // Flash on death so the cause is visible before the respawn.
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(elapsed * 18));
      ctx.fillStyle = palette.spiderDanger;
    } else {
      ctx.fillStyle = palette.spider;
    }

    ctx.strokeStyle = state === GameState.Dying ? palette.spiderDanger : palette.spiderLeg;
    ctx.lineWidth = Math.max(1, cell * 0.09);
    ctx.lineCap = 'round';

    const wiggle = Math.sin(elapsed * 14) * 0.18;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + wiggle * (i % 2 === 0 ? 1 : -1);
      const reach = radius * 1.9;
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach);
    }
    ctx.stroke();

    circle(cx, cy, radius);
    ctx.globalAlpha = 1;
  }

  function circle(x: number, y: number, radius: number): void {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.5, radius), 0, Math.PI * 2);
    ctx.fill();
  }

  resize(cssWidth, cssHeight);

  return {
    resize,
    draw,
    destroy(): void {
      lastGrid = null;
      snakePositions.length = 0;
    },
  };
}
