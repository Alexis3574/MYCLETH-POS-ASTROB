import { record } from '../quotations/document.logic.ts'

export interface DeveloperStatus { checkedAt: string; api: { reachable: true }; database: { state: 'AVAILABLE' | 'UNAVAILABLE'; latencyMs: number }; ecommerce: { target: string | null; configurationValid: boolean; credentialsConfigured: boolean; syncEnabled: boolean } }
export type ProbeState = 'OK' | 'NOT_CONFIGURED' | 'HTTP_ERROR' | 'NETWORK_ERROR' | 'TIMEOUT' | 'INVALID_RESPONSE'
export interface ProbeResult { state: ProbeState; checkedAt: string; latencyMs: number; httpStatus: number | null; found: boolean | null; target: string | null; method: 'GET' }
function timestamp(value: unknown): string { if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw Error('Fecha de diagnóstico no válida.'); return value }
function duration(value: unknown): number { if (!Number.isSafeInteger(value) || Number(value) < 0) throw Error('Duración de diagnóstico no válida.'); return Number(value) }
function origin(value: unknown): string | null {
  if (value === null) return null
  if (typeof value !== 'string') throw Error('Destino de diagnóstico no válido.')
  const url = new URL(value)
  if (!['http:', 'https:'].includes(url.protocol) || url.origin !== value || url.username || url.password) throw Error('Destino de diagnóstico no válido.')
  return value
}
export function parseDeveloperAccess(value: unknown) { const row = record(value); if (typeof row.developer !== 'boolean') throw Error('No se pudo verificar el acceso de desarrollo.'); return row.developer }
export function parseDeveloperStatus(value: unknown): DeveloperStatus {
  const row = record(value), api = record(row.api), database = record(row.database), ecommerce = record(row.ecommerce)
  if (api.reachable !== true || !['AVAILABLE', 'UNAVAILABLE'].includes(String(database.state)) || ['configurationValid', 'credentialsConfigured', 'syncEnabled'].some(key => typeof ecommerce[key] !== 'boolean')) throw Error('Estado de conexión no válido.')
  const target = origin(ecommerce.target)
  if (ecommerce.configurationValid !== (target !== null)) throw Error('Configuración de destino incompatible.')
  return { checkedAt: timestamp(row.checkedAt), api: { reachable: true }, database: { state: database.state as 'AVAILABLE' | 'UNAVAILABLE', latencyMs: duration(database.latencyMs) }, ecommerce: { target, configurationValid: ecommerce.configurationValid as boolean, credentialsConfigured: ecommerce.credentialsConfigured as boolean, syncEnabled: ecommerce.syncEnabled as boolean } }
}
export function barcodeInput(value: string) { const barcode = value.trim(); if (!barcode || barcode.length > 80 || Array.from(barcode).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) throw Error('Introduce un código de barras de hasta 80 caracteres.'); return barcode }
export function parseProbeResult(value: unknown): ProbeResult {
  const row = record(value)
  if (!['OK', 'NOT_CONFIGURED', 'HTTP_ERROR', 'NETWORK_ERROR', 'TIMEOUT', 'INVALID_RESPONSE'].includes(String(row.state)) || row.method !== 'GET' || !(row.found === null || typeof row.found === 'boolean') || !(row.httpStatus === null || Number.isInteger(row.httpStatus) && Number(row.httpStatus) >= 100 && Number(row.httpStatus) <= 599)) throw Error('Resultado de comprobación no válido.')
  if (row.state === 'OK' && (typeof row.found !== 'boolean' || Number(row.httpStatus) < 200 || Number(row.httpStatus) > 299) || row.state !== 'OK' && row.found !== null) throw Error('Resultado de comprobación incompatible.')
  return { state: row.state as ProbeState, checkedAt: timestamp(row.checkedAt), latencyMs: duration(row.latencyMs), httpStatus: row.httpStatus as number | null, found: row.found as boolean | null, target: origin(row.target), method: 'GET' }
}
export const probeLabels: Record<ProbeState, string> = { OK: 'Conexión y credencial verificadas', NOT_CONFIGURED: 'Configuración incompleta', HTTP_ERROR: 'El servicio rechazó la consulta', NETWORK_ERROR: 'No se pudo conectar con el servicio', TIMEOUT: 'Se agotó el tiempo de espera', INVALID_RESPONSE: 'El servicio devolvió una respuesta incompatible' }
