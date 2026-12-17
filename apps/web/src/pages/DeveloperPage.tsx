import { useEffect, useRef, useState } from 'react'
import { useAuthSession } from '../features/auth/useAuthSession'
import { clearAuthSession, getAuthSession } from '../features/auth/auth.session'
import { ApiHttpError } from '../services/api'
import { useDeveloperAccess } from '../features/developer/useDeveloperAccess'
import { developerService } from '../features/developer/developer.service'
import { barcodeInput, probeLabels } from '../features/developer/developer.logic'
import type { DeveloperStatus, ProbeResult } from '../features/developer/developer.logic'
import { useRemoteResource } from '../hooks/useRemoteResource'
import QueryFeedback from '../features/commercial/QueryFeedback'
import './SalesPage.css'
import './CommercialPage.css'
import '../features/developer/developer.css'

export default function DeveloperPage() {
  const access = useDeveloperAccess(), session = useAuthSession()!
  return <section className="commercial-page developer-page"><header className="sales-heading"><div><p className="sales-eyebrow">DESARROLLO</p><h1>Diagnóstico de conexiones</h1><p>Comprueba la API del POS y sus conexiones desde tu cuenta de desarrollo.</p></div></header><QueryFeedback resource={access} />{access.status === 'success' && !access.allowed && <p role="alert" className="commercial-notice">Este apartado está reservado a la cuenta de desarrollo autorizada.</p>}{access.allowed && <DeveloperWorkspace key={session.accessToken} />}</section>
}
function DeveloperWorkspace() {
  const resource = useRemoteResource('developer-status', true, developerService.status)
  return <><div className="commercial-actions"><button type="button" className="sales-button sales-button--secondary" disabled={resource.status === 'loading'} onClick={resource.refresh}>Actualizar estado de conexiones</button></div><QueryFeedback resource={resource} />{resource.data && <><p className="sales-muted">Última consulta: {new Date(resource.data.checkedAt).toLocaleString('es-MX')}</p><div className="developer-cards"><section className="commercial-panel"><h2>API del POS</h2><strong className="developer-ok">Disponible</strong><p>La API respondió con tu sesión autenticada.</p></section><section className="commercial-panel"><h2>PostgreSQL</h2><strong className={resource.data.database.state === 'AVAILABLE' ? 'developer-ok' : 'developer-error'}>{resource.data.database.state === 'AVAILABLE' ? 'Conexión disponible' : 'Conexión no disponible'}</strong><p>Consulta de lectura · {resource.data.database.latencyMs} ms</p></section><section className="commercial-panel"><h2>E-commerce</h2><p>Destino: <strong>{resource.data.ecommerce.target ?? 'Sin destino válido'}</strong></p><p>Credencial: {resource.data.ecommerce.credentialsConfigured ? 'Configurada' : 'Pendiente'}</p><p>Sincronización automática: {resource.data.ecommerce.syncEnabled ? 'Habilitada en configuración' : 'Deshabilitada en configuración'}</p><p className="sales-muted">La configuración no demuestra que el servicio externo o su proceso de sincronización estén funcionando. Usa la comprobación manual.</p></section></div><EcommerceCheck key={JSON.stringify(resource.data.ecommerce)} status={resource.data} /></>}</>
}
function EcommerceCheck({ status }: { status: DeveloperStatus }) {
  const session = useAuthSession()!, [barcode, setBarcode] = useState(''), [proposal, setProposal] = useState<string | null>(null), [result, setResult] = useState<ProbeResult | null>(null), [error, setError] = useState(''), [running, setRunning] = useState(false)
  const request = useRef<AbortController | null>(null), lock = useRef(false), reviewRef = useRef<HTMLElement>(null)
  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => { if (proposal) { reviewRef.current?.focus(); reviewRef.current?.scrollIntoView({ block: 'nearest' }) } }, [proposal])
  function review() { try { setProposal(barcodeInput(barcode)); setError(''); setResult(null) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Revisa el código.') } }
  async function confirm() {
    if (!proposal || lock.current || getAuthSession()?.accessToken !== session.accessToken) return
    lock.current = true; setRunning(true); setError(''); setResult(null)
    const controller = new AbortController(); request.current = controller
    try { const value = await developerService.check(session.accessToken, proposal, controller.signal); if (!controller.signal.aborted && getAuthSession()?.accessToken === session.accessToken) setResult(value) }
    catch (cause) { if (!controller.signal.aborted && getAuthSession()?.accessToken === session.accessToken) { if (cause instanceof ApiHttpError && cause.status === 401) clearAuthSession(); else setError(cause instanceof Error ? cause.message : 'No se pudo completar la comprobación.') } }
    finally { lock.current = false; if (!controller.signal.aborted) { setRunning(false); setProposal(null) } }
  }
  const configured = status.ecommerce.configurationValid && status.ecommerce.credentialsConfigured
  return <section className="commercial-panel" aria-label="Comprobación de E-commerce"><h2>Comprobar E-commerce</h2><p>Consulta un producto por código de barras para verificar la conexión y la credencial configurada en el servidor.</p>{!configured && <p role="status" className="commercial-notice">Completa el destino y la credencial en la configuración local del servidor para habilitar esta comprobación.</p>}<form className="developer-check-form" onSubmit={event => { event.preventDefault(); review() }}><label>Código de barras para comprobar<input value={barcode} maxLength={80} disabled={!configured || running || !!proposal} onChange={event => setBarcode(event.target.value)} /></label><button type="submit" className="sales-button" disabled={!configured || running || !!proposal}>Revisar comprobación</button></form>
    {proposal && <section ref={reviewRef} tabIndex={-1} className="developer-confirmation" aria-label="Confirmar comprobación de E-commerce"><h3>Revisar consulta</h3><p>Destino: {status.ecommerce.target}</p><p>Código de barras: {proposal}</p><p>Se enviará una consulta GET de productos desde el servidor. No modifica existencias ni sigue redirecciones. El servicio externo puede registrar la consulta.</p><div className="commercial-actions"><button type="button" className="sales-button sales-button--secondary" disabled={running} onClick={() => setProposal(null)}>Volver sin comprobar</button><button type="button" className="sales-button" disabled={running} onClick={confirm}>{running ? 'Comprobando…' : 'Confirmar comprobación'}</button></div></section>}
    {error && <p role="alert" className="commercial-error">{error}</p>}{result && <section className="developer-result" aria-live="polite" aria-label="Resultado de E-commerce"><h3 className={result.state === 'OK' ? 'developer-ok' : 'developer-error'}>{probeLabels[result.state]}</h3><p>{new Date(result.checkedAt).toLocaleString('es-MX')} · {result.latencyMs} ms{result.httpStatus !== null ? ' · HTTP ' + result.httpStatus : ''}</p>{result.state === 'OK' && <p>{result.found ? 'Se encontró un producto con ese código.' : 'El servicio respondió correctamente; no se encontró un producto con ese código.'}</p>}<p>El resultado corresponde a esta consulta. No demuestra que las operaciones de escritura o la sincronización automática estén disponibles.</p></section>}
  </section>
}
