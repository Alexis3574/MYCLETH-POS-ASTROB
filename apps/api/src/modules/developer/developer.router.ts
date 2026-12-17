import { Router } from 'express';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { developerGuard, isDeveloper, type DeveloperAccount } from './developer.policy.js';
import { connectionConfiguration, probeEcommerce, type ConnectionConfiguration } from './developer.probe.js';

interface Dependencies { authenticate: RequestHandler; account: () => DeveloperAccount; connection: () => ConnectionConfiguration; ping: () => Promise<void>; fetcher?: typeof fetch; cooldownMs?: number }
export function createDeveloperRouter(dependencies: Dependencies) {
  const router = Router(), running = new Set<string>(), last = new Map<string, number>();
  const barcodeSchema = z.strictObject({ barcode: z.string().trim().min(1).max(80).refine(value => !/[\u0000-\u001f\u007f]/.test(value)) });
  router.use(dependencies.authenticate);
  router.use((_req, res, next) => { res.setHeader('Cache-Control', 'private, no-store'); next(); });
  router.get('/access', (req, res) => { res.json({ ok: true, data: { developer: isDeveloper(req.auth, dependencies.account()) } }); });
  router.use(developerGuard(dependencies.account));
  router.get('/status', async (_req, res) => {
    const started = performance.now();
    let state: 'AVAILABLE' | 'UNAVAILABLE' = 'AVAILABLE';
    try { await dependencies.ping(); } catch { state = 'UNAVAILABLE'; }
    res.json({ ok: true, data: { checkedAt: new Date().toISOString(), api: { reachable: true }, database: { state, latencyMs: Math.round(performance.now() - started) }, ecommerce: connectionConfiguration(dependencies.connection()) } });
  });
  router.post('/ecommerce/check', async (req, res) => {
    const parsed = barcodeSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ ok: false, code: 'DEVELOPER_INPUT', message: 'Introduce un código de barras de hasta 80 caracteres.' }); return; }
    const key = req.auth!.empresaId + ':' + req.auth!.userId, now = Date.now();
    if (running.has(key) || now - (last.get(key) ?? 0) < (dependencies.cooldownMs ?? 10000)) { res.status(429).json({ ok: false, code: 'DEVELOPER_BUSY', message: 'Espera unos segundos antes de repetir la comprobación.' }); return; }
    running.add(key); last.set(key, now);
    try { res.json({ ok: true, data: await probeEcommerce(parsed.data.barcode, dependencies.connection(), dependencies.fetcher) }); }
    finally { running.delete(key); }
  });
  return router;
}
