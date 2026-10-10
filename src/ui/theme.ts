import { type Theme, isTheme, palettes } from '../render/palette';

const THEME_KEY = 'mamba.theme';

export const THEME_LABELS: Record<Theme, string> = {
  dark: 'Dunkel',
  light: 'Hell',
  retro: 'Retro',
};

export function rememberedTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return isTheme(stored) ? stored : 'dark';
  } catch {
    return 'dark';
  }
}

/**
 * Switches CSS (via data-theme) and, through activePalette, the canvas
 * renderers, which pick the palette up on their next frame.
 */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', palettes[theme].background);

  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Private mode or blocked storage - the choice lasts for this visit only.
  }
}
