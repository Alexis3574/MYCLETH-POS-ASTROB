import AccessMutationGate from './AccessMutationGate'
import { useCallback } from 'react'
import { Link, useLocation } from 'react-router'
import { useRemoteResource } from '../../hooks/useRemoteResource'
import QueryFeedback from '../commercial/QueryFeedback'
import { useAuthSession } from '../auth/useAuthSession'
import { usePermission } from '../commercial/commercial.hooks'
import { accessService } from '../users/access.service'
import type { ManagedUser } from '../users/access.logic'
import { record } from '../quotations/document.logic'
import { useSafeMutation } from '../quotations/useSafeMutation'
import AccessSwitch from './AccessSwitch'
import UserPermissions from './UserPermissions'
import { accessPath } from './access.logic'

export default function UserRoles({ user }: { user: ManagedUser }) {
  const auth = useAuthSession()!, location = useLocation(), canWrite = usePermission('USUARIOS.GESTIONAR'), mutation = useSafeMutation()
  const rolesLoad = useCallback((token: string, signal: AbortSignal) => accessService.roles(token, signal), [])
  const assignmentsLoad = useCallback((token: string, signal: AbortSignal) => accessService.userRoles(token, user.id, signal), [user.id])
  const roles = useRemoteResource('user-role-catalog:' + user.id, true, rolesLoad), assignments = useRemoteResource('user-role-assignments:' + user.id, true, assignmentsLoad)
  const sameCompany = user.empresa_id === auth.user.empresa.id, ownUser = user.id === auth.user.id
  const canManage = canWrite && sameCompany && !ownUser
  function change(roleId: string, remove: boolean) {
    const role = roles.data?.find(row => row.id === roleId)
    if (!canManage || mutation.blocked || !role || !assignments.data || !remove && !role.activo) return
    mutation.propose({ path: `/users/${user.id}/roles/${role.id}`, method: remove ? 'DELETE' : 'POST', label: (remove ? 'Retirar' : 'Asignar') + ' rol a ' + user.nombre,
      review: <><p><strong>{role.nombre}</strong> · {user.nombre} (@{user.username})</p><p>{remove ? 'El usuario perderá los accesos concedidos exclusivamente por este rol. Los permisos que reciba de otros roles se conservarán.' : 'El usuario recibirá los permisos de este rol mientras permanezca activo.'}</p></>,
      check: value => { const result = record(value); if (result.usuario_id !== user.id || (remove ? result.rol_id : record(result.rol).id) !== role.id) throw new Error('La asignación confirmada no corresponde a este usuario.'); return result },
      success: () => { assignments.refresh(); roles.refresh() },
    })
  }
  return <><section className="commercial-panel"><h3>Roles del usuario</h3><AccessMutationGate>{mutation.gate}</AccessMutationGate><QueryFeedback resource={roles} /><QueryFeedback resource={assignments} />
    <div className="commercial-actions"><button type="button" className="sales-button sales-button--secondary" onClick={() => { roles.refresh(); assignments.refresh() }}>Actualizar accesos</button></div>
    {ownUser && <p className="commercial-notice">Para cambiar tus propios roles utiliza otra sesión administradora.</p>}
    {!sameCompany && <p className="commercial-notice">La gestión de accesos está disponible para usuarios de la empresa actual.</p>}
    {roles.data && assignments.data && <div className="access-role-list">{roles.data.map(role => {
      const checked = assignments.data!.some(row => row.id === role.id)
      return <article className="access-permission" key={role.id}><div><strong>{role.nombre}</strong><p className="sales-muted">{role.activo ? 'Rol activo' : 'Rol inactivo: no concede accesos'}</p><Link className="access-role-link" to={accessPath('permissions', location.search, '', role.id)}>Ver permisos del rol</Link></div><AccessSwitch checked={checked} assigned label={'Asignar rol ' + role.nombre + ' a ' + user.nombre} disabled={!canManage || mutation.blocked || !checked && !role.activo} onChange={() => change(role.id, checked)} /></article>
    })}</div>}
  </section>
  {(!user.activo || user.bloqueado) && <p className="commercial-notice">Este usuario está inactivo o bloqueado. Sus roles conservan la configuración mostrada, pero no puede utilizar estos accesos.</p>}
  {sameCompany && assignments.data && <UserPermissions roles={assignments.data} userId={user.id} revision={0} />}
  </>
}
