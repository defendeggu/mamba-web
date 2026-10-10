import { useState } from 'react';
import { rememberName, rememberedName, submitScore } from '../api/scores';
import { Highscores } from './Highscores';
import { rememberedTheme } from './theme';

type Status = 'idle' | 'sending' | 'done' | 'error';

export function ScoreSubmit({ score, level }: { score: number; level: number }) {
  const [name, setName] = useState(rememberedName);
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [entryId, setEntryId] = useState<number | undefined>(undefined);

  async function send(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    setStatus('sending');
    setMessage(null);

    try {
      // The theme can only be changed in the menu, so the current one is the one played in.
      const result = await submitScore({
        name: name.trim(),
        score,
        level,
        theme: rememberedTheme(),
      });
      rememberName(name.trim());
      setEntryId(result.score.id);
      setMessage(`Platz ${result.rank}`);
      setStatus('done');
    } catch (cause: unknown) {
      setMessage(cause instanceof Error ? cause.message : 'Eintragen fehlgeschlagen');
      setStatus('error');
    }
  }

  if (status === 'done') {
    return (
      <div className="submit">
        <p className="panel__lead submit__rank">{message}</p>
        <Highscores highlightId={entryId} />
      </div>
    );
  }

  return (
    <form className="submit" onSubmit={send}>
      <label className="submit__label" htmlFor="player-name">
        In die Bestenliste eintragen
      </label>
      <div className="submit__row">
        <input
          id="player-name"
          className="submit__input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Dein Name"
          minLength={3}
          maxLength={16}
          required
          autoComplete="nickname"
        />
        <button className="button" type="submit" disabled={status === 'sending'}>
          {status === 'sending' ? '...' : 'Eintragen'}
        </button>
      </div>
      {message !== null && <p className="panel__lead panel__lead--danger">{message}</p>}
    </form>
  );
}
