import BranchUsers from './BranchUsers'
import { useCallback, useState } from 'react'
import { useAuthSession } from '../auth/useAuthSession'
import { useRemoteResource } from '../../hooks/useRemoteResource'
import { useSafeMutation } from '../quotations/useSafeMutation'
import QueryFeedback from '../commercial/QueryFeedback'
import Pagination from '../commercial/Pagination'
import AccessMutationGate from '../access/AccessMutationGate'
import AccessSwitch from '../access/AccessSwitch'
import BranchPicker from './BranchPicker'
import { companyService } from './company.service'
import { organizationInput, parseOrg } from './company.logic'
import type { OrgKind, OrganizationRow } from './company.logic'

export default function OrganizationBrowser({ kind }: { kind: OrgKind }) {
  const company = useAuthSession()!.user.empresa.id, singular = kind === 'branches' ? 'sucursal' : 'almacén'
  const [search, setSearch] = useState(''), [active, setActive] = useState(''), [filters, setFilters] = useState({ query: '', active: '' }), [page, setPage] = useState(1)
  const [members,setMembers]=useState<OrganizationRow|null>(null)
  const [editing, setEditing] = useState<OrganizationRow | 'new' | null>(null), [notice, setNotice] = useState('')
  const load = useCallback((token: string, signal: AbortSignal) => companyService.organization(token, kind, company, page, filters.query, filters.active, signal), [company, kind, page, filters])
  const resource = useRemoteResource(`company-org:${kind}:${company}:${page}:${JSON.stringify(filters)}`, true, load)
  return <>
    {notice && <p role="status" className="commercial-notice">{notice}</p>}
    <section className="commercial-panel">
      <div className="company-section-heading"><h2>{kind === 'branches' ? 'Sucursales' : 'Almacenes'}</h2><button type="button" className="sales-button" onClick={() => { setEditing('new'); setNotice('') }}>Crear {singular}</button></div>
      <form className="company-filters" onSubmit={event => { event.preventDefault(); setPage(1); setFilters({ query: search.trim(), active }) }}>
        <label>Buscar por código o nombre<input maxLength={120} value={search} onChange={event => setSearch(event.target.value)} /></label>
        <label>Estado<select value={active} onChange={event => setActive(event.target.value)}><option value="">Todos</option><option value="true">Activos</option><option value="false">Inactivos</option></select></label>
        <button type="submit" className="sales-button sales-button--secondary">Aplicar filtros</button><button type="button" className="sales-button sales-button--secondary" onClick={resource.refresh}>Actualizar listado</button>
      </form>
      <QueryFeedback resource={resource} />
      {resource.data && <><div className="company-table-scroll"><table className="company-table"><caption className="sales-sr-only">{kind === 'branches' ? 'Sucursales de la empresa' : 'Almacenes de la empresa'}</caption><thead><tr><th>Código</th><th>Nombre</th>{kind === 'warehouses' && <th>Sucursal</th>}<th>Estado</th><th>Acciones</th></tr></thead><tbody>{resource.data.items.map(row => <tr key={row.id}><td>{row.codigo}</td><td>{row.nombre}</td>{kind === 'warehouses' && <td>{row.sucursal?.nombre ?? 'Sucursal ' + row.sucursal_id}</td>}<td>{row.activo ? 'Activo' : 'Inactivo'}</td><td><button type="button" className="sales-button sales-button--secondary" aria-label={`Editar ${singular} ${row.nombre}`} onClick={() => { setEditing(row); setNotice('') }}>Editar</button>{kind==='branches'&&<button type="button" className="sales-button sales-button--secondary" onClick={()=>setMembers(row)}>Usuarios de {row.nombre}</button>}</td></tr>)}</tbody></table></div>{!resource.data.items.length && <p>No hay resultados con estos filtros.</p>}<Pagination {...resource.data} onChange={setPage} /></>}
    </section>
    {members&&kind==='branches'&&<BranchUsers key={members.id} branch={members} onClose={()=>setMembers(null)}/>}
    {editing && <OrganizationForm key={kind + ':' + (editing === 'new' ? 'new' : JSON.stringify(editing))} kind={kind} row={editing === 'new' ? null : editing} company={company} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setNotice(`${kind === 'branches' ? 'Sucursal guardada.' : 'Almacén guardado.'}`); resource.refresh() }} />}
  </>
}

function OrganizationForm({ kind, row, company, onClose, onSaved }: { kind: OrgKind; row: OrganizationRow | null; company: string; onClose: () => void; onSaved: () => void }) {
  const singular = kind === 'branches' ? 'sucursal' : 'almacén', mutation = useSafeMutation()
  const [draft, setDraft] = useState<Record<string, string>>({ codigo: row?.codigo ?? '', nombre: row?.nombre ?? '', telefono: row?.telefono ?? '', email: row?.email ?? '', direccion: row?.direccion ?? '', descripcion: row?.descripcion ?? '' })
  const [branch, setBranch] = useState<OrganizationRow | null>(null), [active, setActive] = useState(row?.activo ?? true), [error, setError] = useState('')
  function review() {
    try {
      const body = organizationInput(kind, { ...draft, sucursal_id: branch?.id ?? '' }, active, !!row)
      if (row && Object.entries(body).every(([key, value]) => row[key as keyof OrganizationRow] === value)) throw Error('No hay cambios para guardar.')
      if (kind === 'warehouses' && !row && (!branch?.activo || branch.empresa_id !== company)) throw Error('Selecciona una sucursal activa de esta empresa.')
      setError('')
      mutation.propose({ path: `/organization/${kind}${row ? '/' + row.id : ''}`, method: row ? 'PATCH' : 'POST', body, label: `${row ? 'Guardar' : 'Crear'} ${singular}`, review: <><p>{String(body.codigo)} · {String(body.nombre)}</p>{kind === 'warehouses' && <p>Sucursal: {row?.sucursal?.nombre ?? branch?.nombre ?? row?.sucursal_id}</p>}<p>Estado: {active ? 'Activo' : 'Inactivo'}</p><p>Se guardarán los datos del formulario para la empresa actual. La API puede impedir una desactivación si existen operaciones pendientes o existencias.</p></>, check: value => {
        const saved = parseOrg(value, kind, company)
        if (row && saved.id !== row.id || Object.entries(body).some(([key, value]) => saved[key as keyof OrganizationRow] !== value)) throw Error('La respuesta no confirma los datos de organización.')
        return saved
      }, success: onSaved })
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Revisa los datos.') }
  }
  return <><AccessMutationGate label="Revisar cambio de empresa">{mutation.gate}</AccessMutationGate><section className="commercial-panel" aria-label={`${row ? 'Editar' : 'Crear'} ${singular}`}><h2>{row ? 'Editar' : 'Crear'} {singular}</h2>
    <fieldset className="company-fields" disabled={mutation.blocked}><legend className="sales-sr-only">Datos de {singular}</legend>
      <label>Código<input value={draft.codigo} maxLength={30} onChange={event => setDraft({ ...draft, codigo: event.target.value })} /></label><label>Nombre<input value={draft.nombre} maxLength={120} onChange={event => setDraft({ ...draft, nombre: event.target.value })} /></label>
      {kind === 'branches' ? <><label>Teléfono<input value={draft.telefono} maxLength={30} onChange={event => setDraft({ ...draft, telefono: event.target.value })} /></label><label>Correo electrónico<input type="email" value={draft.email} maxLength={180} onChange={event => setDraft({ ...draft, email: event.target.value })} /></label><label className="company-wide">Dirección<textarea value={draft.direccion} maxLength={2000} onChange={event => setDraft({ ...draft, direccion: event.target.value })} /></label></> : <label className="company-wide">Descripción<textarea value={draft.descripcion} maxLength={2000} onChange={event => setDraft({ ...draft, descripcion: event.target.value })} /></label>}
      {row && <div className="company-toggle company-wide"><span>Estado de {singular}</span><AccessSwitch label={`Estado de ${singular}`} checked={active} disabled={mutation.blocked} onChange={() => setActive(value => !value)} /></div>}
    </fieldset>
    {kind === 'warehouses' && (!row ? <fieldset disabled={mutation.blocked} className="company-picker-fieldset"><legend className="sales-sr-only">Asignación de sucursal</legend><BranchPicker selected={branch} onSelect={setBranch} /></fieldset> : <p>Sucursal: {row.sucursal?.nombre ?? row.sucursal_id}. La sucursal no se cambia al editar un almacén.</p>)}
    {error && <p role="alert" className="commercial-error">{error}</p>}
    <div className="commercial-actions"><button type="button" className="sales-button" disabled={mutation.blocked} onClick={review}>Revisar {singular}</button><button type="button" className="sales-button sales-button--secondary" disabled={mutation.blocked} onClick={onClose}>Cerrar formulario</button></div>
  </section></>
}
