import type { Theme } from '../render/palette';

export interface ScoreRow {
  id: number;
  name: string;
  score: number;
  level: number;
  /** null for entries from before the theme was recorded. */
  theme: Theme | null;
  createdAt: string;
}

export interface SubmitResult {
  score: ScoreRow;
  rank: number;
}

export class ScoreApiError extends Error {}

async function readError(response: Response): Promise<never> {
  let message = `Serverfehler (${response.status})`;
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body.error === 'string') message = body.error;
  } catch {
    // Non-JSON error body; the status-based message stands.
  }
  throw new ScoreApiError(message);
}

export async function fetchTopScores(limit = 20, signal?: AbortSignal): Promise<ScoreRow[]> {
  const response = await fetch(`/api/scores?limit=${limit}`, signal ? { signal } : {});
  if (!response.ok) await readError(response);

  const body = (await response.json()) as { scores?: ScoreRow[] };
  return body.scores ?? [];
}

export async function submitScore(entry: {
  name: string;
  score: number;
  level: number;
  theme: Theme;
}): Promise<SubmitResult> {
  const response = await fetch('/api/scores', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(entry),
  });
  if (!response.ok) await readError(response);

  return (await response.json()) as SubmitResult;
}

const NAME_KEY = 'mamba.playerName';

export function rememberedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function rememberName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // Private mode or blocked storage - the name simply is not remembered.
  }
}
