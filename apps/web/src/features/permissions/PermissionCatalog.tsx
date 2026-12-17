import { useDeveloperAccess } from '../developer/useDeveloperAccess'
import AccessMutationGate from '../access/AccessMutationGate'
import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useAuthSession } from '../auth/useAuthSession'
import { usePermission } from '../commercial/commercial.hooks'
import { useRemoteResource } from '../../hooks/useRemoteResource'
import { accessService } from '../users/access.service'
import { useSafeMutation } from '../quotations/useSafeMutation'
import { record } from '../quotations/document.logic'
import QueryFeedback from '../commercial/QueryFeedback'
import AccessSwitch from '../access/AccessSwitch'
import { groupPermissions, permissionName } from '../access/access.logic'

export default function PermissionCatalog() {
  const session = useAuthSession()
  return session ? <Permissions key={[session.accessToken, session.user.id, session.user.empresa.id].join(':')} /> : null
}
function Permissions() {
  const developerAccess = useDeveloperAccess()
  const auth = useAuthSession()!, allowed = usePermission('USUARIOS.VER'), canWrite = usePermission('USUARIOS.GESTIONAR') && developerAccess.allowed
  const [params, setParams] = useSearchParams(), selected = params.get('rol') ?? ''
  const [search, setSearch] = useState(''), [revision, setRevision] = useState(0), [notice, setNotice] = useState('')
  const mutation = useSafeMutation()
  const rolesLoad = useCallback((token: string, signal: AbortSignal) => accessService.roles(token, signal), [])
  const permissionsLoad = useCallback((token: string, signal: AbortSignal) => accessService.permissions(token, signal), [])
  const roles = useRemoteResource('access-roles:' + revision, allowed, rolesLoad), role = roles.data?.find(row => row.id === selected)
  const assignedLoad = useCallback((token: string, signal: AbortSignal) => accessService.rolePermissions(token, selected, signal), [selected])
  const permissions = useRemoteResource('access-catalog:' + revision, allowed && !!role, permissionsLoad)
  const assigned = useRemoteResource('role-permissions:' + selected + ':' + revision, allowed && !!role, assignedLoad)
  const ownRole = auth.user.roles.some(row => row.id === selected)
  function change(id: string, remove: boolean) {
    const permission = permissions.data?.find(row => row.id === id)
    if (!role || !canWrite || ownRole || mutation.blocked || !permission || !assigned.data || !remove && !role.activo) return
    mutation.propose({ path: `/roles/${role.id}/permissions/${id}`, method: remove ? 'DELETE' : 'POST', label: (remove ? 'Desactivar' : 'Activar') + ' permiso del rol',
      review: <><p><strong>{permissionName(permission).label}</strong> · Rol <strong>{role.nombre}</strong></p><p>Este cambio afecta a todos los usuarios que tengan este rol. Si el rol se comparte entre empresas, también cambia sus accesos.</p><p>{remove ? 'Un usuario conservará el acceso si otro de sus roles activos también se lo concede.' : 'Todos los usuarios del rol recibirán este permiso mientras el rol esté activo.'}</p></>,
      check: value => { const result = record(value); if (result.rol_id !== role.id || (remove ? result.permiso_id : record(result.permiso).id) !== id) throw new Error('El cambio confirmado no corresponde al permiso seleccionado.'); return result },
      success: () => { setRevision(value => value + 1); setNotice('Permiso del rol actualizado. Los accesos del usuario se recalculan al consultar.') },
    })
  }
  return <section><div className="access-subheading"><div><h2>Permisos</h2><p className="sales-muted">Selecciona un rol y activa o desactiva sus accesos.</p></div></div>
    <AccessMutationGate>{mutation.gate}</AccessMutationGate>{notice && <p role="status" className="commercial-notice">{notice}</p>}<QueryFeedback resource={roles} />
    <p className="sales-muted">La edición de roles y permisos globales está reservada a la cuenta de desarrollo autorizada.</p><section className="commercial-panel"><label htmlFor="access-permission-role">Rol<select id="access-permission-role" value={selected} disabled={mutation.blocked || !roles.data} onChange={event => { const next = new URLSearchParams(params); if (event.target.value) next.set('rol', event.target.value); else next.delete('rol'); setParams(next); setSearch(''); setNotice('') }}><option value="">Selecciona un rol</option>{roles.data?.map(row => <option key={row.id} value={row.id}>{row.nombre}{row.activo ? '' : ' · Inactivo'}</option>)}</select></label>
      {selected && roles.data && !role && <p role="alert" className="commercial-error">El rol seleccionado no está disponible.</p>}
      {role && <><p className="commercial-notice">Los permisos se comparten con todos los usuarios de <strong>{role.nombre}</strong>.</p>
        {ownRole && <p className="sales-muted">Este rol forma parte de tu sesión. Utiliza otra sesión administradora para cambiar sus permisos.</p>}
        {!role.activo && <p className="sales-muted">El rol está inactivo y no concede accesos. Actívalo desde Roles para añadir permisos.</p>}
        {!canWrite && <p className="sales-muted">Tu cuenta permite consultar estos accesos.</p>}
        <div className="commercial-actions"><button type="button" className="sales-button sales-button--secondary" onClick={() => setRevision(value => value + 1)}>Actualizar permisos</button></div>
        <label>Buscar permiso<input value={search} onChange={event => setSearch(event.target.value)} /></label>
      </>}
    </section>
    <QueryFeedback resource={permissions} /><QueryFeedback resource={assigned} />
    {role && permissions.data && assigned.data && <section className="commercial-panel" aria-label="Permisos del rol">{groupPermissions(permissions.data, search).map(group => <section className="access-group" key={group.name}><h3>{group.name}</h3><div className="access-permissions">{group.items.map(permission => {
      const checked = assigned.data!.some(row => row.id === permission.id)
      return <article className="access-permission" key={permission.id}><div><strong>{permissionName(permission).label}</strong></div><AccessSwitch checked={checked} label={permissionName(permission).label} disabled={!canWrite || ownRole || mutation.blocked || !checked && !role.activo} onChange={() => change(permission.id, checked)} /></article>
    })}</div></section>)}{!groupPermissions(permissions.data, search).length && <p>No hay permisos que coincidan con la búsqueda.</p>}</section>}
  </section>
}
