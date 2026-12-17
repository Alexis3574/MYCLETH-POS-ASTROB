import { useDeveloperAccess } from '../developer/useDeveloperAccess'
import AccessMutationGate from '../access/AccessMutationGate'
import { useCallback, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuthSession } from '../auth/useAuthSession'
import { usePermission } from '../commercial/commercial.hooks'
import { useRemoteResource } from '../../hooks/useRemoteResource'
import QueryFeedback from '../commercial/QueryFeedback'
import { accessService } from '../users/access.service'
import { parseRole, roleInput } from '../users/access.logic'
import type { ManagedRole } from '../users/access.logic'
import { record } from '../quotations/document.logic'
import { useSafeMutation } from '../quotations/useSafeMutation'
import AccessSwitch from '../access/AccessSwitch'
import { accessPath } from '../access/access.logic'
import '../purchases/purchases.css'
import '../quotations/workflows.css'

export default function RolesWorkspace() { const auth = useAuthSession(); return auth ? <Roles key={auth.accessToken} /> : null }
function Roles() {
  const developerAccess = useDeveloperAccess()
  const auth = useAuthSession()!, location = useLocation(), allowed = usePermission('USUARIOS.VER'), canWrite = usePermission('USUARIOS.GESTIONAR') && developerAccess.allowed
  const [revision, setRevision] = useState(0), [selected, setSelected] = useState(''), [editing, setEditing] = useState<ManagedRole | 'new' | null>(null), [notice, setNotice] = useState('')
  const mutation = useSafeMutation(), load = useCallback((token: string, signal: AbortSignal) => accessService.roles(token, signal), [])
  const roles = useRemoteResource('roles:' + revision, allowed, load), role = roles.data?.find(row => row.id === selected), ownRole = auth.user.roles.some(row => row.id === selected)
  function success() { setNotice('Rol actualizado.'); setRevision(value => value + 1); setEditing(null) }
  function removeRole() {
    if (!canWrite || ownRole || !role || mutation.blocked) return
    mutation.propose({ path: `/roles/${role.id}`, method: 'DELETE', label: 'Eliminar rol', review: <><p><strong>{role.nombre}</strong></p><p>La eliminación es permanente. Solo se pueden eliminar roles sin usuarios ni permisos asignados.</p></>, check: value => { const result = record(value); if (result.id !== role.id) throw new Error('El rol confirmado no coincide.'); return result }, success: () => { setSelected(''); success() } })
  }
  return <section><div className="access-subheading"><div><h2>Roles</h2><p className="sales-muted">Organiza los accesos que comparten varios usuarios.</p></div>{canWrite && <button type="button" className="sales-button" disabled={mutation.blocked} onClick={() => setEditing('new')}>Crear rol</button>}</div>
    {!allowed ? <p role="alert">No tienes permiso para consultar roles.</p> : <>{notice && <p role="status" className="commercial-notice">{notice}</p>}<AccessMutationGate>{mutation.gate}</AccessMutationGate><QueryFeedback resource={roles} />
      <p className="sales-muted">La edición de roles y permisos globales está reservada a la cuenta de desarrollo autorizada.</p><section className="commercial-panel"><label>Rol a consultar<select value={selected} disabled={mutation.blocked} onChange={event => { setSelected(event.target.value); setEditing(null); setNotice('') }}><option value="">Selecciona un rol</option>{roles.data?.map(row => <option key={row.id} value={row.id}>{row.nombre} · {row.activo ? 'Activo' : 'Inactivo'}</option>)}</select></label>
        <div className="commercial-actions"><button type="button" className="sales-button sales-button--secondary" disabled={mutation.blocked} onClick={() => setRevision(value => value + 1)}>Actualizar roles</button></div>
        {role && <div className="access-role-summary"><h3>{role.nombre}</h3><p>{role.descripcion || 'Sin descripción'} · {role.activo ? 'Activo' : 'Inactivo'}</p><p>Usuarios asignados: {role.usuarios_asignados ?? 'Sin información'} · Permisos asignados: {role.permisos_asignados ?? 'Sin información'}</p>
          {ownRole ? <p className="commercial-notice">Este rol participa en tu sesión. Para modificarlo utiliza otra sesión administradora.</p> : canWrite && <div className="commercial-actions"><button type="button" className="sales-button sales-button--secondary" disabled={mutation.blocked} onClick={() => setEditing(role)}>Editar rol</button><button type="button" className="sales-button sales-button--secondary" disabled={mutation.blocked} onClick={removeRole}>Eliminar rol</button></div>}
          <Link className="access-role-link" to={accessPath('permissions', location.search, '', role.id)}>Administrar permisos de {role.nombre}</Link>
        </div>}
      </section>
      {editing && canWrite && <RoleForm key={editing === 'new' ? 'new' : editing.id} role={editing === 'new' ? undefined : editing} disabled={mutation.blocked} onCancel={() => setEditing(null)} onReview={body => {
        const id = editing === 'new' ? null : editing.id
        if (mutation.blocked || id && auth.user.roles.some(row => row.id === id)) return
        mutation.propose({ path: id ? `/roles/${id}` : '/roles', method: id ? 'PATCH' : 'POST', body, label: id ? 'Confirmar edición de rol' : 'Confirmar alta de rol', review: <><p><strong>{body.nombre}</strong> · {body.activo ? 'Activo' : 'Inactivo'}</p><p>{body.descripcion || 'Sin descripción'}</p><p>El estado y los permisos del rol afectan a todos los usuarios que lo tengan asignado.</p></>, check: value => { const result = parseRole(value); if (result.codigo !== body.codigo || result.nombre !== body.nombre || result.activo !== body.activo || result.descripcion !== body.descripcion || id && result.id !== id) throw new Error('El rol confirmado no coincide con los cambios.'); return result }, success })
      }} />}
    </>}
  </section>
}
function RoleForm({ role, disabled, onReview, onCancel }: { role?: ManagedRole; disabled: boolean; onReview: (body: ReturnType<typeof roleInput>) => void; onCancel: () => void }) {
  const [values, setValues] = useState(() => ({ codigo: role?.codigo ?? 'ROL_' + crypto.randomUUID().replaceAll('-', ''), nombre: role?.nombre ?? '', descripcion: role?.descripcion ?? '', activo: role?.activo ?? true })), [error, setError] = useState('')
  return <section className="commercial-panel"><h3>{role ? 'Editar rol' : 'Nuevo rol'}</h3><fieldset className="workflow-fields" disabled={disabled}><legend>Datos del rol</legend>
    <label>Nombre del rol<input value={values.nombre} maxLength={100} onChange={event => setValues({ ...values, nombre: event.target.value })} /></label>
    <label>Descripción del rol<textarea value={values.descripcion} maxLength={10000} onChange={event => setValues({ ...values, descripcion: event.target.value })} /></label>
    <p>Estado del rol</p><AccessSwitch checked={values.activo} label="Estado del rol" disabled={disabled} onChange={() => setValues({ ...values, activo: !values.activo })} />
    {error && <p role="alert" className="commercial-error">{error}</p>}<div className="commercial-actions"><button type="button" className="sales-button sales-button--secondary" onClick={onCancel}>Cerrar formulario de rol</button><button type="button" className="sales-button" onClick={() => { try { onReview(roleInput(values)); setError('') } catch (cause) { setError(cause instanceof Error ? cause.message : 'Revisa los datos del rol.') } }}>Revisar rol</button></div>
  </fieldset></section>
}
