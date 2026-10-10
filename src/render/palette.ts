export const THEMES = ['dark', 'light', 'retro'] as const;
export type Theme = (typeof THEMES)[number];

export function isTheme(value: unknown): value is Theme {
  return THEMES.includes(value as Theme);
}

export interface Palette {
  background: string;
  open: string;
  gridLine: string;

  filled: string;
  filledEdge: string;
  solid: string;
  solidEdge: string;

  trail: string;
  trailCore: string;

  spider: string;
  spiderLeg: string;
  spiderDanger: string;

  snakeHead: string;
  snakeBody: string;
  snakeEye: string;

  /** Outline where captured/solid ground meets open ground; null draws none. */
  edge: string | null;
  /**
   * Draw the web as a thin thread of this width (in cells) through its path
   * instead of filling its cells; null fills the cells.
   */
  trailThread: number | null;
  /** Draw snakes as an outlined, striped tube instead of a chain of dots; null for dots. */
  snakeTube: { outline: string; stripe: string } | null;
}

export const palettes: Record<Theme, Palette> = {
  dark: {
    background: '#070b14',
    open: '#0b1120',
    gridLine: '#131c33',

    filled: '#1e40af',
    filledEdge: '#3b82f6',
    solid: '#334155',
    solidEdge: '#475569',

    trail: '#f59e0b',
    trailCore: '#fde68a',

    spider: '#f8fafc',
    spiderLeg: '#cbd5e1',
    spiderDanger: '#f43f5e',

    snakeHead: '#34d399',
    snakeBody: '#10b981',
    snakeEye: '#052e21',

    edge: null,
    trailThread: null,
    snakeTube: null,
  },
  light: {
    background: '#e2e8f0',
    open: '#f8fafc',
    gridLine: '#dbe3ee',

    filled: '#93c5fd',
    filledEdge: '#3b82f6',
    solid: '#94a3b8',
    solidEdge: '#64748b',

    trail: '#ea580c',
    trailCore: '#fdba74',

    spider: '#1e293b',
    spiderLeg: '#475569',
    spiderDanger: '#e11d48',

    snakeHead: '#059669',
    snakeBody: '#10b981',
    snakeEye: '#022c22',

    edge: null,
    trailThread: null,
    snakeTube: null,
  },
  // Windows 3.1 WinMamba: VGA grey and cyan, black outlines.
  retro: {
    background: '#c0c0c0',
    open: '#00ffff',
    gridLine: '#000000',

    filled: '#c0c0c0',
    filledEdge: '#000000',
    solid: '#c0c0c0',
    solidEdge: '#000000',

    trail: '#000000',
    trailCore: '#000000',

    spider: '#ffff00',
    spiderLeg: '#000000',
    spiderDanger: '#ff0000',

    snakeHead: '#ffff00',
    snakeBody: '#00a800',
    snakeEye: '#000000',

    edge: '#000000',
    trailThread: 0.18,
    snakeTube: { outline: '#000000', stripe: '#ffff00' },
  },
};

/** The palette for the theme currently applied to the document. */
export function activePalette(): Palette {
  const theme = document.documentElement.dataset.theme;
  return isTheme(theme) ? palettes[theme] : palettes.dark;
}
