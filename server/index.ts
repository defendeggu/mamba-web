import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import rateLimit from '@fastify/rate-limit';
import { z } from 'zod';
import { resolve } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { THEMES, openScoreStore } from './db.js';

// Both the dev process and the container run from the directory holding
// package.json, so the deployed build can always report its own version.
const { version: VERSION } = JSON.parse(
  readFileSync(resolve(process.cwd(), 'package.json'), 'utf8'),
) as { version: string };

const PORT = Number(process.env['PORT'] ?? 8080);
const HOST = process.env['HOST'] ?? '0.0.0.0';
const DB_FILE = process.env['DB_FILE'] ?? resolve(process.cwd(), 'data/mamba.db');
const STATIC_DIR = resolve(process.cwd(), 'dist');

/**
 * The score is computed client-side and is therefore forgeable. A per-level
 * ceiling keeps the leaderboard free of absurd values; genuine server-side
 * validation would mean replaying the run and is not proportionate here.
 */
const MAX_POINTS_PER_LEVEL = 600_000;
const MAX_LEVEL = 999;

const submitSchema = z.object({
  name: z
    .string()
    .trim()
    // Control characters would corrupt the leaderboard rendering.
    .regex(/^[^\p{C}]+$/u, 'Name enthaelt ungueltige Zeichen')
    .min(3, 'Name ist zu kurz')
    .max(16, 'Name ist zu lang'),
  score: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  level: z.number().int().min(1).max(MAX_LEVEL),
  // Optional so a browser still running an older frontend can keep submitting.
  theme: z.enum(THEMES).optional(),
});

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export function buildServer(dbFile = DB_FILE) {
  const store = openScoreStore(dbFile);
  const app = Fastify({ logger: { level: process.env['LOG_LEVEL'] ?? 'info' } });

  app.register(rateLimit, {
    max: 60,
    timeWindow: '1 minute',
    allowList: [],
  });

  app.get('/api/health', async () => ({ status: 'ok', version: VERSION }));

  app.get('/api/scores', async (request, reply) => {
    const parsed = listQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Ungueltige Anfrage' });
    }
    return { scores: store.top(parsed.data.limit) };
  });

  app.post(
    '/api/scores',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = submitSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: parsed.error.issues[0]?.message ?? 'Ungueltige Eingabe',
        });
      }

      const { name, score, level, theme } = parsed.data;
      if (score > level * MAX_POINTS_PER_LEVEL) {
        return reply.status(422).send({ error: 'Punktzahl ist fuer dieses Level nicht plausibel' });
      }

      const row = store.submit({ name, score, level, theme: theme ?? null });
      return reply.status(201).send({ score: row, rank: store.rankOf(score) });
    },
  );

  if (existsSync(STATIC_DIR)) {
    app.register(fastifyStatic, { root: STATIC_DIR });

    // Single-page app: unknown non-API paths serve the shell.
    app.setNotFoundHandler((request, reply) => {
      if (request.url.startsWith('/api/')) {
        return reply.status(404).send({ error: 'Nicht gefunden' });
      }
      return reply.sendFile('index.html');
    });
  }

  app.addHook('onClose', async () => store.close());
  return app;
}

const isEntryPoint = process.argv[1] !== undefined && import.meta.url.endsWith('index.js');

if (isEntryPoint) {
  const app = buildServer();
  app.listen({ port: PORT, host: HOST }).catch((error: unknown) => {
    app.log.error(error);
    process.exit(1);
  });

  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => {
      void app.close().then(() => process.exit(0));
    });
  }
}
