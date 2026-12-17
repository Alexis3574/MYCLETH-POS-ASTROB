import { useCallback, useState } from 'react'
import { useAuthSession } from '../auth/useAuthSession'
import { useRemoteResource } from '../../hooks/useRemoteResource'
import Pagination from '../commercial/Pagination'
import QueryFeedback from '../commercial/QueryFeedback'
import { companyService } from './company.service'
import type { OrganizationRow } from './company.logic'

export default function BranchPicker({ selected, onSelect }: { selected: OrganizationRow | null; onSelect: (branch: OrganizationRow) => void }) {
  const company = useAuthSession()!.user.empresa.id
  const [search, setSearch] = useState(''), [query, setQuery] = useState(''), [page, setPage] = useState(1)
  const load = useCallback((token: string, signal: AbortSignal) => companyService.organization(token, 'branches', company, page, query, 'true', signal), [company, page, query])
  const resource = useRemoteResource(`company-branch-picker:${company}:${page}:${query}`, true, load)
  return <section className="company-picker" aria-label="Seleccionar sucursal del almacén">
    <h3>Sucursal del almacén</h3>
    <p>{selected ? `Seleccionada: ${selected.codigo} · ${selected.nombre}` : 'Selecciona una sucursal activa.'}</p>
    <form className="commercial-actions" onSubmit={event => { event.preventDefault(); setQuery(search.trim()); setPage(1) }}>
      <label>Buscar sucursal<input value={search} maxLength={120} onChange={event => setSearch(event.target.value)} /></label>
      <button type="submit" className="sales-button sales-button--secondary">Buscar sucursal</button>
    </form>
    <QueryFeedback resource={resource} />
    {resource.data && <><div className="company-picker-options">{resource.data.items.map(branch => <button type="button" key={branch.id} className="sales-button sales-button--secondary" aria-pressed={selected?.id === branch.id} onClick={() => onSelect(branch)}>{branch.codigo} · {branch.nombre}</button>)}</div>{!resource.data.items.length && <p>No hay sucursales activas en esta búsqueda.</p>}<Pagination {...resource.data} onChange={setPage} /></>}
  </section>
}
