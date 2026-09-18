import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export interface ScoreEntry {
  name: string;
  score: number;
  level: number;
}

export interface ScoreRow extends ScoreEntry {
  id: number;
  createdAt: string;
}

export interface ScoreStore {
  top(limit: number): ScoreRow[];
  submit(entry: ScoreEntry): ScoreRow;
  /** 1-based position the score would take, for the "you placed Nth" message. */
  rankOf(score: number): number;
  close(): void;
}

export function openScoreStore(file: string): ScoreStore {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });

  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS scores (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT    NOT NULL,
      score      INTEGER NOT NULL,
      level      INTEGER NOT NULL,
      created_at TEXT    NOT NULL DEFAULT (datetime('now'))
    )
  `);
  db.exec('CREATE INDEX IF NOT EXISTS idx_scores_rank ON scores (score DESC, created_at ASC)');

  // Every statement is parameterised; no SQL is ever built from request data.
  const selectTop = db.prepare(`
    SELECT id, name, score, level, created_at AS createdAt
    FROM scores
    ORDER BY score DESC, created_at ASC
    LIMIT ?
  `);
  const insert = db.prepare('INSERT INTO scores (name, score, level) VALUES (?, ?, ?)');
  const selectById = db.prepare(`
    SELECT id, name, score, level, created_at AS createdAt FROM scores WHERE id = ?
  `);
  const countBetter = db.prepare('SELECT COUNT(*) AS n FROM scores WHERE score > ?');

  return {
    top(limit: number): ScoreRow[] {
      return selectTop.all(limit) as unknown as ScoreRow[];
    },

    submit(entry: ScoreEntry): ScoreRow {
      const result = insert.run(entry.name, entry.score, entry.level);
      return selectById.get(result.lastInsertRowid) as unknown as ScoreRow;
    },

    rankOf(score: number): number {
      const row = countBetter.get(score) as unknown as { n: number };
      return row.n + 1;
    },

    close(): void {
      db.close();
    },
  };
}
