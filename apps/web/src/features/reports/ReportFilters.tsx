import { useState } from 'react'
import type { FormEvent } from 'react'
import { filterLabels, reportCatalog } from './report.catalog'
import { emptyReportFilters, normalizedFilters, validateReportQuery } from './report.logic'
import type { ReportFilters as Filters, ReportKind } from './report.types'

export default function ReportFilters({ kind, draft, onDraft, onApply, onReset }: { kind: ReportKind; draft: Filters; onDraft: (value: Filters) => void; onApply: (value: Filters) => void; onReset: () => void }) {
  const [error, setError] = useState<string | null>(null)
  const definition = reportCatalog[kind]
  function submit(event: FormEvent) {
    event.preventDefault()
    const filters = normalizedFilters(kind, draft), issue = validateReportQuery(kind, { filters, page: 1, limit: 20 })
    setError(issue)
    if (!issue) onApply(filters)
  }
  return <form className="commercial-panel report-filters" onSubmit={submit} noValidate aria-label="Filtros del reporte">
    {definition.filters.map(name => <label key={name} htmlFor={'report-' + name}>{filterLabels[name]}
      {name === 'estado' || name === 'tipo' ? <select id={'report-' + name} value={draft[name]} onChange={event => onDraft({ ...draft, [name]: event.target.value })}>
        <option value="">Todos</option>{(name === 'estado' ? definition.states : definition.movements)?.map(value => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
      </select> : <input id={'report-' + name} type={name.startsWith('fecha_') ? 'date' : 'text'} inputMode={name.endsWith('_id') ? 'numeric' : undefined} maxLength={name.endsWith('_id') ? 19 : name === 'folio' ? 50 : name === 'condicion_pago' ? 20 : undefined} placeholder={name.endsWith('_id') ? 'Todos · ID opcional' : name === 'condicion_pago' ? 'Ej. CONTADO o CREDITO' : undefined} value={draft[name]} onChange={event => onDraft({ ...draft, [name]: event.target.value })} />}
    </label>)}
    <div className="commercial-actions report-filter-actions"><button className="sales-button" type="submit">Aplicar filtros</button><button className="sales-button sales-button--secondary" type="button" onClick={() => { setError(null); onDraft(emptyReportFilters()); onReset() }}>Limpiar</button></div>
    {error && <p role="alert" className="commercial-error report-wide">{error}</p>}
    <p className="sales-muted report-wide">{kind === 'existencias' ? 'Existencias actuales: este reporte no admite un periodo histórico.' : 'Sin fechas, el servidor consulta los últimos 30 días en la zona horaria de la empresa. El periodo admite hasta 366 días.'} Los identificadores son opcionales; el servidor limita los resultados a las sucursales autorizadas.</p>
  </form>
}
