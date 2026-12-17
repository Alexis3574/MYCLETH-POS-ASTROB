export interface ConnectionConfiguration { baseUrl: string; apiKey: string; timeoutMs: number; syncEnabled: boolean }
export function connectionConfiguration(config: ConnectionConfiguration) {
  let target: string | null = null, valid = false;
  try {
    const url = new URL(config.baseUrl);
    valid = ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash;
    if (valid) target = url.origin;
  } catch { /* No se devuelve la URL ni el error original. */ }
  return { target, configurationValid: valid, credentialsConfigured: !!config.apiKey.trim(), syncEnabled: config.syncEnabled };
}
export type ProbeState = 'OK' | 'NOT_CONFIGURED' | 'HTTP_ERROR' | 'NETWORK_ERROR' | 'TIMEOUT' | 'INVALID_RESPONSE';
export interface ProbeResult { state: ProbeState; checkedAt: string; latencyMs: number; httpStatus: number | null; found: boolean | null; target: string | null; method: 'GET' }
async function limitedJson(response: Response) {
  if (!response.headers.get('content-type')?.toLowerCase().includes('application/json') || !response.body) { await response.body?.cancel(); throw Error('Invalid response'); }
  const reader = response.body.getReader(), chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 131072) { await reader.cancel(); throw Error('Response limit'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
}
export async function probeEcommerce(barcode: string, config: ConnectionConfiguration, fetcher: typeof fetch = fetch): Promise<ProbeResult> {
  const started = performance.now(), safe = connectionConfiguration(config);
  const finish = (state: ProbeState, httpStatus: number | null = null, found: boolean | null = null): ProbeResult => ({ state, checkedAt: new Date().toISOString(), latencyMs: Math.round(performance.now() - started), httpStatus, found, target: safe.target, method: 'GET' });
  if (!safe.configurationValid || !safe.credentialsConfigured) return finish('NOT_CONFIGURED');
  const url = new URL(config.baseUrl);
  url.pathname = url.pathname.replace(/\/+$/, '') + '/products';
  url.searchParams.set('barcode', barcode);
  const timeout = Number.isFinite(config.timeoutMs) && config.timeoutMs > 0 ? Math.min(8000, Math.max(1000, config.timeoutMs)) : 5000;
  try {
    // Ruta de consulta ya utilizada por product.client.ts. Nunca envía ajustes ni sigue redirecciones.
    const response = await fetcher(url, { method: 'GET', headers: { Accept: 'application/json', 'X-API-KEY': config.apiKey }, credentials: 'omit', redirect: 'manual', signal: AbortSignal.timeout(timeout) });
    if (!response.ok) { await response.body?.cancel(); return finish('HTTP_ERROR', response.status); }
    let value: unknown;
    try { value = await limitedJson(response); } catch (error) {
      if (error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name)) return finish('TIMEOUT', response.status);
      return finish('INVALID_RESPONSE', response.status);
    }
    if (!value || typeof value !== 'object' || !('success' in value) || value.success !== true || !('data' in value) || !Array.isArray(value.data)) return finish('INVALID_RESPONSE', response.status);
    const found = value.data.some(item => item && typeof item === 'object' && (item.barcode === barcode || Array.isArray(item.variations) && item.variations.some((variation: { barcode?: unknown } | null) => variation?.barcode === barcode)));
    return finish('OK', response.status, found);
  } catch (error) { return finish(error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name) ? 'TIMEOUT' : 'NETWORK_ERROR'); }
}
