import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../ui/App';

/**
 * jsdom has no canvas and no Path2D, so the renderer gets a recording stub.
 * This verifies the React <-> engine wiring and the HUD store, not the pixels.
 */
function installCanvasStubs(): { calls: string[] } {
  const calls: string[] = [];

  const context = new Proxy(
    {},
    {
      get(_target, property: string) {
        if (property === 'canvas') return undefined;
        return (...args: unknown[]) => {
          calls.push(property);
          void args;
        };
      },
      set() {
        return true;
      },
    },
  );

  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  );

  vi.stubGlobal(
    'Path2D',
    class {
      rect(): void {}
    },
  );

  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    },
  );

  return { calls };
}

describe('App wiring', () => {
  let rafCallbacks: FrameRequestCallback[] = [];

  beforeEach(() => {
    installCanvasStubs();
    rafCallbacks = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  /** Drives the animation loop by hand, one frame at a time. */
  function pumpFrames(count: number, msPerFrame = 16.67): void {
    let now = performance.now();
    for (let i = 0; i < count; i++) {
      const pending = rafCallbacks;
      rafCallbacks = [];
      now += msPerFrame;
      act(() => {
        for (const cb of pending) cb(now);
      });
    }
  }

  it('shows the menu and starts a run on click', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'MAMBA' })).toBeDefined();

    const start = screen.getByRole('button', { name: /starten/i });
    act(() => start.click());

    // Intro is 1500ms; 120 frames at ~16.7ms comfortably clears it.
    pumpFrames(120);

    expect(screen.queryByRole('button', { name: /starten/i })).toBeNull();
    expect(screen.getByText('Level')).toBeDefined();
  });

  it('counts the web timer down while playing', () => {
    render(<App />);
    act(() => screen.getByRole('button', { name: /starten/i }).click());

    pumpFrames(120);
    const first = screen.getByText(/^\d+s$/).textContent;

    pumpFrames(120);
    const second = screen.getByText(/^\d+s$/).textContent;

    expect(first).not.toBe(second);
    expect(Number.parseInt(second ?? '', 10)).toBeLessThan(Number.parseInt(first ?? '', 10));
  });

  it('routes arrow keys into the simulation', () => {
    render(<App />);
    act(() => screen.getByRole('button', { name: /starten/i }).click());
    pumpFrames(120);

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    });
    pumpFrames(30);

    // The score only moves once a web closes, but the run must still be alive.
    expect(screen.queryByRole('heading', { name: /game over/i })).toBeNull();
  });

  it('leaves keys alone while typing into a text field', () => {
    render(<App />);
    act(() => screen.getByRole('button', { name: /starten/i }).click());
    pumpFrames(120);

    const input = document.createElement('input');
    document.body.appendChild(input);
    try {
      for (const key of ['a', 's', 'w', 'd', 'p', 'ArrowLeft']) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        act(() => {
          input.dispatchEvent(event);
        });
        expect(event.defaultPrevented).toBe(false);
      }
      pumpFrames(5);
      expect(screen.queryByRole('heading', { name: /pause/i })).toBeNull();
    } finally {
      input.remove();
    }
  });

  it('switches to the light theme from the menu and remembers it', () => {
    render(<App />);

    const light = screen.getByRole('button', { name: 'Hell' });
    act(() => light.click());

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('mamba.theme')).toBe('light');
    expect(light.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Dunkel' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
  });

  it('offers the retro theme and restores it on the next visit', () => {
    const { unmount } = render(<App />);
    act(() => screen.getByRole('button', { name: 'Retro' }).click());
    expect(document.documentElement.dataset.theme).toBe('retro');
    unmount();

    render(<App />);
    expect(screen.getByRole('button', { name: 'Retro' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('pauses when the window loses focus', () => {
    render(<App />);
    act(() => screen.getByRole('button', { name: /starten/i }).click());
    pumpFrames(120);

    act(() => window.dispatchEvent(new Event('blur')));
    pumpFrames(5);

    expect(screen.getByRole('heading', { name: /pause/i })).toBeDefined();
  });
});
