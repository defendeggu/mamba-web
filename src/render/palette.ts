export type Theme = 'dark' | 'light';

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
  },
};

/** The palette for the theme currently applied to the document. */
export function activePalette(): Palette {
  return document.documentElement.dataset.theme === 'light' ? palettes.light : palettes.dark;
}
