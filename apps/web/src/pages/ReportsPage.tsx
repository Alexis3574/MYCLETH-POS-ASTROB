import { useState } from 'react'
import { useAuthSession } from '../features/auth/useAuthSession'
import { reportCatalog } from '../features/reports/report.catalog'
import { reportPermissions } from '../features/reports/report.logic'
import ReportWorkspace from '../features/reports/ReportWorkspace'
import type { ReportKind } from '../features/reports/report.types'
import './SalesPage.css'
import './CommercialPage.css'
import '../features/reports/reports.css'

export default function ReportsPage() {
  const session = useAuthSession(), available = reportPermissions(session?.user.permisos.map(item => item.codigo) ?? [])
  const [selected, setSelected] = useState<ReportKind>('ventas')
  const kind = available.includes(selected) ? selected : available[0]
  return <section className="commercial-page reports-page"><header className="sales-heading"><div><p className="sales-eyebrow">ANÁLISIS OPERATIVO</p><h1>Reportes</h1><p>Consulta la operación por periodo y descarga los resultados en CSV.</p></div></header>
    {!kind ? <div role="alert" className="commercial-notice">Necesitas REPORTES.VER y el permiso de consulta del área correspondiente para ver reportes.</div> : <>
      <div className="commercial-panel report-selector"><label htmlFor="report-kind">Tipo de reporte<select id="report-kind" value={kind} onChange={event => setSelected(event.target.value as ReportKind)}>{available.map(value => <option key={value} value={value}>{reportCatalog[value].label}</option>)}</select></label><p>{reportCatalog[kind].description}</p></div>
      <ReportWorkspace key={[kind, session?.user.empresa.id, session?.user.id, session?.accessToken].join(':')} kind={kind} />
    </>}
  </section>
}
