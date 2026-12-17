import { reportCatalog, reportKinds } from './report.catalog.ts'
import type { ReportColumn, ReportFilters, ReportKind, ReportPage, ReportQuery, ReportRow } from './report.types'

export const exportLimit = 3000
export function emptyReportFilters(): ReportFilters { return { fecha_desde: '', fecha_hasta: '', sucursal_id: '', almacen_id: '', producto_id: '', proveedor_id: '', sesion_caja_id: '', folio: '', estado: '', condicion_pago: '', tipo: '' } }
export function reportPermissions(codes: readonly string[]): ReportKind[] { return codes.includes('REPORTES.VER') ? reportKinds.filter(kind => codes.includes(reportCatalog[kind].permission)) : [] }
export function reportId(value: unknown): value is string { return typeof value === 'string' && /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n }
export function calendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const time = Date.parse(value + 'T00:00:00.000Z')
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
}
export function normalizedFilters(kind: ReportKind, values: ReportFilters): ReportFilters {
  const filters = emptyReportFilters()
  for (const key of reportCatalog[kind].filters) filters[key] = values[key].trim()
  return filters
}
export function validateReportQuery(kind: ReportKind, { filters, page, limit }: ReportQuery): string | null {
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000 || !Number.isInteger(limit) || limit < 1 || limit > 100) return 'La paginación no es válida.'
  const selected = normalizedFilters(kind, filters)
  for (const key of reportCatalog[kind].filters) {
    const value = selected[key]
    if (!value) continue
    if (key.endsWith('_id') && !reportId(value)) return 'Los identificadores deben ser enteros positivos dentro del rango BIGINT.'
    if (key.startsWith('fecha_') && !calendarDate(value)) return 'Introduce fechas de calendario válidas.'
  }
  if (selected.fecha_desde && selected.fecha_hasta) {
    const days = (Date.parse(selected.fecha_hasta) - Date.parse(selected.fecha_desde)) / 86400000
    if (days < 0 || days > 365) return 'El periodo debe estar ordenado y no superar 366 días, incluidos los extremos.'
  }
  if (selected.folio.length > 50 || selected.condicion_pago.length > 20) return 'El folio admite 50 caracteres y la condición de pago 20.'
  if (selected.estado && !reportCatalog[kind].states?.includes(selected.estado)) return 'Selecciona un estado válido para este reporte.'
  if (selected.tipo && !reportCatalog[kind].movements?.includes(selected.tipo)) return 'Selecciona un movimiento válido para este reporte.'
  return null
}
export function reportPath(kind: ReportKind, query: ReportQuery, csv = false): `/${string}` {
  const error = validateReportQuery(kind, query)
  if (error) throw new Error(error)
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(normalizedFilters(kind, query.filters))) if (value) params.set(key, value)
  if (!csv) { params.set('page', String(query.page)); params.set('limit', String(query.limit)) }
  return `/reports/${kind}${csv ? '/export.csv' : ''}${params.size ? '?' + params : ''}`
}
function record(value: unknown): Record<string, unknown> { if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Contrato de Reportes no válido.'); return value as Record<string, unknown> }
function integer(value: unknown, min: number) { return typeof value === 'number' && Number.isSafeInteger(value) && value >= min }
function decimal(value: unknown, scale: number) { return typeof value === 'string' && new RegExp('^-?\\d+\\.\\d{' + scale + '}$').test(value) }
function rowValue(value: unknown, col: ReportColumn): boolean {
  if (value === null) return col.nullable === true
  if (col.kind === 'id') return reportId(value)
  if (col.kind === 'boolean') return typeof value === 'boolean'
  if (col.kind === 'money' || col.kind === 'quantity' || col.kind === 'cost') return decimal(value, col.kind === 'money' ? 2 : col.kind === 'cost' ? 4 : 3)
  if (col.kind === 'date') return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value) && calendarDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value))
  return typeof value === 'string'
}
export function parseReport(value: unknown, kind: ReportKind, query: ReportQuery): ReportPage {
  const envelope = record(value), result = record(envelope.data), pagination = record(result.pagination)
  if (envelope.ok !== true || result.tipo !== kind || !Array.isArray(result.data) || result.total_exportacion !== null ||
    !(result.moneda === null || typeof result.moneda === 'string' && /^[A-Z]{3}$/.test(result.moneda)) || result.sucursal_id !== (query.filters.sucursal_id || null)) throw new Error('La respuesta no corresponde al reporte solicitado.')
  if (pagination.page !== query.page || pagination.limit !== query.limit || !integer(pagination.total, 0) || !integer(pagination.total_pages, 0) ||
    pagination.total_pages !== Math.ceil(Number(pagination.total) / query.limit) || result.data.length !== Math.max(0, Math.min(query.limit, Number(pagination.total) - (query.page - 1) * query.limit))) throw new Error('La paginación del reporte no es coherente.')
  if (kind === 'existencias') { if (result.periodo !== null) throw new Error('Existencias debe representar el estado actual.') }
  else {
    const period = record(result.periodo)
    if (!calendarDate(period.fecha_desde) || !calendarDate(period.fecha_hasta) || typeof period.zona_horaria !== 'string') throw new Error('El periodo del reporte no es válido.')
    try { new Intl.DateTimeFormat('es-MX', { timeZone: period.zona_horaria }).format() } catch { throw new Error('La zona horaria del reporte no es válida.') }
    if (period.fecha_desde > period.fecha_hasta || (Date.parse(period.fecha_hasta) - Date.parse(period.fecha_desde)) / 86400000 > 365 ||
      query.filters.fecha_desde && period.fecha_desde !== query.filters.fecha_desde || query.filters.fecha_hasta && period.fecha_hasta !== query.filters.fecha_hasta) throw new Error('El periodo recibido no coincide con la consulta.')
  }
  const rows: ReportRow[] = result.data.map(value => {
    const row = record(value), selected: ReportRow = {}
    for (const column of reportCatalog[kind].columns) { if (!rowValue(row[column.key], column)) throw new Error('El reporte contiene datos incompatibles.'); selected[column.key] = row[column.key] as string | boolean | null }
    if (kind === 'ventas' || kind === 'compras') if (!reportCatalog[kind].states?.includes(String(row.estado))) throw new Error('Estado de documento incompatible.')
    if (kind === 'inventario' || kind === 'caja') if (!reportCatalog[kind].movements?.includes(String(row.tipo))) throw new Error('Movimiento incompatible.')
    return selected
  })
  return { ...result, data: rows } as unknown as ReportPage
}
export function exactDecimal(value: string): string {
  const [whole, fraction] = value.split('.')
  const negative = whole.startsWith('-')
  return (negative ? '−' : '') + new Intl.NumberFormat('es-MX').format(BigInt(negative ? whole.slice(1) : whole)) + '.' + fraction
}
export function reportCell(value: string | boolean | null, column: ReportColumn, timeZone = 'UTC'): string {
  if (value === null) return '—'
  if (typeof value === 'boolean') return value ? 'Sí' : 'No'
  if (['money', 'quantity', 'cost'].includes(column.kind)) return exactDecimal(value)
  if (column.kind === 'date') return new Intl.DateTimeFormat('es-MX', { timeZone, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
  const labels: Record<string, string> = { BORRADOR: 'Borrador', COMPLETADA: 'Completada', RECIBIDA: 'Recibida', CANCELADA: 'Cancelada', CONTADO: 'Contado', CREDITO: 'Crédito', ENTRADA: 'Entrada', SALIDA: 'Salida', AJUSTE_POSITIVO: 'Ajuste positivo', AJUSTE_NEGATIVO: 'Ajuste negativo' }
  return ['estado', 'tipo', 'condicion_pago'].includes(column.key) ? labels[value] ?? value : value
}
