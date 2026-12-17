import { useCallback, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useRemoteResource } from '../../hooks/useRemoteResource'
import QueryFeedback from '../commercial/QueryFeedback'
import { accessService } from '../users/access.service'
import type { ManagedRole } from '../users/access.logic'
import AccessSwitch from './AccessSwitch'
import { accessPath, effectivePermissions, groupPermissions, permissionName } from './access.logic'

export default function UserPermissions({ roles, userId, revision }: { roles: ManagedRole[]; userId: string; revision: number }) {
  const [search, setSearch] = useState(''), location = useLocation()
  const load = useCallback(async (token: string, signal: AbortSignal) => {
    const [catalog, assignments] = await Promise.all([
      accessService.permissions(token, signal),
      Promise.all(roles.filter(role => role.activo).map(async role => ({ role, permissions: await accessService.rolePermissions(token, role.id, signal) }))),
    ])
    return effectivePermissions(catalog, assignments)
  }, [roles])
  const resource = useRemoteResource('user-permissions:' + userId + ':' + revision + ':' + JSON.stringify(roles.map(role => [role.id, role.activo])), true, load)
  return <section className="commercial-panel"><h3>Accesos del usuario</h3><p className="sales-muted">Los accesos se obtienen de los roles activos asignados. Para cambiar un acceso, administra el rol que lo concede.</p>
    <QueryFeedback resource={resource} />
    {resource.data && <><label>Buscar acceso<input value={search} onChange={event => setSearch(event.target.value)} /></label>
      {groupPermissions(resource.data, search).map(group => <section className="access-group" key={group.name}><h4>{group.name}</h4><div className="access-permissions">{group.items.map(permission => <article className="access-permission" key={permission.id}><div><strong>{permissionName(permission).label}</strong><p className="sales-muted">{permission.granted ? 'Concedido por:' : 'Sin acceso mediante los roles asignados.'}</p>
        {permission.roles.map(role => <Link className="access-role-link" key={role.id} to={accessPath('permissions', location.search, '', role.id)}>{role.nombre}</Link>)}</div>
        <AccessSwitch checked={permission.granted} label={permissionName(permission).label + ' del usuario'} disabled />
      </article>)}</div></section>)}
      {!groupPermissions(resource.data, search).length && <p>No hay accesos que coincidan con la búsqueda.</p>}
    </>}
  </section>
}
