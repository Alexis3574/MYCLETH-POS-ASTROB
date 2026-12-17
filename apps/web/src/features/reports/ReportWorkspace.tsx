import { pageSizeFor } from '../company/runtime.cache'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiHttpError } from '../../services/api'
import { clearAuthSession, getAuthSession } from '../auth/auth.session'
import { useAuthSession } from '../auth/useAuthSession'
import { useRemoteResource } from '../../hooks/useRemoteResource'
import QueryFeedback from '../commercial/QueryFeedback'
import Pagination from '../commercial/Pagination'
import ReportFilters from './ReportFilters'
import { reportCatalog } from './report.catalog'
import { emptyReportFilters, exportLimit, normalizedFilters, reportCell } from './report.logic'
import { reportService } from './report.service'
import type { ReportKind, ReportQuery } from './report.types'

export default function ReportWorkspace({ kind }: { kind: ReportKind }) {
  const session = useAuthSession(), token = session?.accessToken
  const [query, setQuery] = useState<ReportQuery>(() => ({ filters: emptyReportFilters(), page: 1, limit: pageSizeFor(token??'') }))
  const [draft, setDraft] = useState(emptyReportFilters)
  const [download, setDownload] = useState<{ key: string; status: string; message: string } | null>(null)
  const controller = useRef<AbortController | null>(null)
  const key = JSON.stringify([kind, query, token])
  const load = useCallback((access: string, signal: AbortSignal) => reportService.list(access, kind, query, signal), [kind, query])
  const resource = useRemoteResource('report:' + key, !!token, load)
  useEffect(() => () => { controller.current?.abort() }, [key])
  const currentDownload = download?.key === key ? download : null
  const busy = currentDownload?.status === 'loading'
  const dirty = JSON.stringify(normalizedFilters(kind, draft)) !== JSON.stringify(query.filters)
  const result = resource.status === 'success' ? resource.data : null
  const definition = reportCatalog[kind]
  async function exportCsv() {
    if (!token || !result || dirty || busy || result.pagination.total === 0 || result.pagination.total > exportLimit) return
    controller.current?.abort()
    const request = new AbortController(); controller.current = request
    setDownload({ key, status: 'loading', message: 'Preparando CSV…' })
    try {
      // Congelar el periodo resuelto evita cambiar el día al exportar cerca de medianoche.
      const filters = { ...query.filters, ...(result.periodo ? { fecha_desde: result.periodo.fecha_desde, fecha_hasta: result.periodo.fecha_hasta } : {}) }
      const blob = await reportService.csv(token, kind, { ...query, filters }, request.signal)
      if (request.signal.aborted || getAuthSession()?.accessToken !== token) return
      const url = URL.createObjectURL(blob), anchor = document.createElement('a')
      anchor.href = url; anchor.download = 'reporte-' + kind + '.csv'; document.body.append(anchor)
      try { anchor.click() } finally { anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000) }
      setDownload({ key, status: 'success', message: 'Descarga CSV solicitada. Incluye todos los resultados del filtro, hasta 3,000 registros.' })
    } catch (cause) {
      if (request.signal.aborted || getAuthSession()?.accessToken !== token) return
      if (cause instanceof ApiHttpError && cause.status === 401) { clearAuthSession(); return }
      setDownload({ key, status: 'error', message: cause instanceof Error ? cause.message : 'No se pudo descargar el reporte.' })
    }
  }
  return <>
    <ReportFilters kind={kind} draft={draft} onDraft={setDraft} onApply={filters => { setDraft(filters); setQuery({ ...query, filters, page: 1 }) }} onReset={() => { setDraft(emptyReportFilters()); setQuery({ filters: emptyReportFilters(), page: 1, limit: query.limit }) }} />
    {dirty && <p className="commercial-notice">Hay filtros sin aplicar. Los resultados corresponden a la última consulta; aplica los filtros antes de exportar.</p>}
    <QueryFeedback resource={resource} />
    {result && <section className="commercial-panel report-results" aria-label="Resultados del reporte">
      <div className="report-toolbar"><div><h2>{definition.label}</h2><p className="sales-muted">{result.data.length} visibles de {result.pagination.total} registros · Moneda: {result.moneda ?? 'No definida'}</p></div>
        <button type="button" className="sales-button" onClick={exportCsv} disabled={busy || dirty || result.pagination.total === 0 || result.pagination.total > exportLimit}>{busy ? 'Preparando CSV…' : 'Descargar CSV'}</button></div>
      <p className="report-period">{result.periodo ? <>Periodo aplicado: {result.periodo.fecha_desde} al {result.periodo.fecha_hasta} · {result.periodo.zona_horaria}</> : 'Estado actual de existencias'} · {result.sucursal_id ? 'Sucursal ID ' + result.sucursal_id : 'Sucursales autorizadas'}</p>
      {result.pagination.total > exportLimit && <p className="commercial-notice">La exportación admite hasta 3,000 registros. Ajusta los filtros para descargar.</p>}
      {currentDownload && <p role={currentDownload.status === 'error' ? 'alert' : 'status'} className={currentDownload.status === 'error' ? 'commercial-error' : 'commercial-notice'}>{currentDownload.message}</p>}
      {result.data.length ? <div className="sales-table-scroll report-scroll" tabIndex={0} role="region" aria-label="Tabla desplazable del reporte"><table className="sales-table">
        <caption className="sales-sr-only">{definition.label}, página {query.page}. Los importes pertenecen a cada registro.</caption>
        <thead><tr>{definition.columns.map(column => <th scope="col" key={column.key} className={['money', 'quantity', 'cost'].includes(column.kind) ? 'sales-number' : ''}>{column.label}</th>)}</tr></thead>
        <tbody>{result.data.map((row, index) => <tr key={String(row.id ?? row.producto_id) + ':' + index}>{definition.columns.map(column => <td key={column.key} className={['money', 'quantity', 'cost'].includes(column.kind) ? 'sales-number' : ''}>{reportCell(row[column.key], column, result.periodo?.zona_horaria)}</td>)}</tr>)}</tbody>
      </table></div> : <div className="sales-empty"><h3>Sin resultados en esta página</h3><p>Ajusta los filtros o vuelve a la página anterior.</p></div>}
      <div className="report-pagination"><Pagination page={query.page} size={query.limit} total={result.pagination.total} onChange={page => setQuery({ ...query, page })} />
        <label>Por página<select value={query.limit} onChange={event => setQuery({ ...query, page: 1, limit: Number(event.target.value) })}>{[...new Set([pageSizeFor(token??''),20,50,100])].sort((a,b)=>a-b).map(size => <option key={size}>{size}</option>)}</select></label></div>
    </section>}
  </>
}
