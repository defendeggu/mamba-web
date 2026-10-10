import { useEffect, useState } from 'react';
import { type ScoreRow, fetchTopScores } from '../api/scores';
import { THEME_LABELS } from './theme';

export function Highscores({
  highlightId,
  limit = 10,
}: {
  highlightId?: number | undefined;
  limit?: number | undefined;
}) {
  const [scores, setScores] = useState<ScoreRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchTopScores(limit, controller.signal)
      .then(setScores)
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : 'Bestenliste nicht erreichbar');
      });

    return () => controller.abort();
  }, [limit, highlightId]);

  if (error !== null) return <p className="panel__lead">{error}</p>;
  if (scores === null) return <p className="panel__lead">Bestenliste wird geladen...</p>;
  if (scores.length === 0) return <p className="panel__lead">Noch keine Eintraege. Sei der Erste.</p>;

  return (
    <ol className="scores">
      {scores.map((row, index) => (
        <li key={row.id} className={`scores__row${row.id === highlightId ? ' scores__row--me' : ''}`}>
          <span className="scores__rank">{index + 1}</span>
          <span className="scores__name">{row.name}</span>
          <span className="scores__theme">{row.theme ? THEME_LABELS[row.theme] : '–'}</span>
          <span className="scores__level">Lv {row.level}</span>
          <span className="scores__points">{row.score.toLocaleString('de-CH')}</span>
        </li>
      ))}
    </ol>
  );
}
