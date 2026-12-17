import type { ManagedPermission, ManagedRole } from '../users/access.logic'

const modules: Record<string, string> = { VENTAS:'Ventas', PRODUCTOS:'Productos', INVENTARIO:'Inventario', CLIENTES:'Clientes', PROVEEDORES:'Proveedores', COMPRAS:'Compras', CAJAS:'Caja', CAJA:'Caja', COTIZACIONES:'Cotizaciones', ORDENES:'Órdenes de venta', PEDIDOS:'Pedidos', USUARIOS:'Usuarios y accesos', REPORTES:'Reportes', AUDITORIA:'Auditoría', CONFIGURACION:'Configuración', ECOMMERCE:'Comercio electrónico', ECOMMERCE_SYNC:'Sincronización de comercio electrónico', SUCURSALES:'Sucursales', ALMACENES:'Almacenes', TRANSFERENCIAS:'Traspasos' }
const actions: Record<string, string> = { VER:'Consultar', CREAR:'Crear', EDITAR:'Editar', GESTIONAR:'Administrar', CANCELAR:'Cancelar', DEVOLVER:'Registrar devoluciones de', CAMBIAR_ESTADO:'Activar y desactivar', AJUSTAR:'Ajustar', TRANSFERIR:'Traspasar', ABRIR:'Abrir', CERRAR:'Cerrar', EXPORTAR:'Exportar', REINTENTAR:'Reintentar', EJECUTAR:'Ejecutar', CONFIGURAR:'Configurar', RECIBIR:'Recibir', PAGAR:'Pagar', ELIMINAR:'Eliminar', ARQUEAR:'Realizar arqueos de' }
function humanize(value: string) { const text = value.replace(/[._-]+/g, ' ').toLocaleLowerCase('es-MX'); return text.charAt(0).toLocaleUpperCase('es-MX') + text.slice(1) }
export function permissionName(permission: ManagedPermission) {
  const [module, ...parts] = permission.codigo.split('.'), action = parts.join('_')
  const group = modules[module] ?? humanize(module || permission.modulo)
  const label = actions[action] ? `${actions[action]} ${group.toLocaleLowerCase('es-MX')}` : `${humanize(action || 'Acceso')} · ${group}`
  return { group, label }
}
export function groupPermissions<T extends ManagedPermission>(permissions: T[], search = '') {
  const query = search.trim().toLocaleLowerCase('es-MX'), groups = new Map<string, T[]>()
  for (const permission of permissions) {
    const name = permissionName(permission)
    if (query && !`${name.group} ${name.label}`.toLocaleLowerCase('es-MX').includes(query)) continue
    groups.set(name.group, [...(groups.get(name.group) ?? []), permission])
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b, 'es')).map(([name, items]) => ({ name, items: items.sort((a, b) => permissionName(a).label.localeCompare(permissionName(b).label, 'es')) }))
}
export interface EffectivePermission extends ManagedPermission { granted: boolean; roles: ManagedRole[] }
export function effectivePermissions(catalog: ManagedPermission[], assignments: { role: ManagedRole; permissions: ManagedPermission[] }[]): EffectivePermission[] {
  const known = new Map(catalog.map(item => [item.id, item]))
  if (known.size !== catalog.length || new Set(catalog.map(item => item.codigo)).size !== catalog.length) throw new Error('El catálogo de accesos contiene duplicados.')
  for (const { role, permissions } of assignments) if (role.activo) for (const permission of permissions) if (known.get(permission.id)?.codigo !== permission.codigo) throw new Error('Las asignaciones cambiaron. Actualiza la consulta de accesos.')
  return catalog.map(permission => {
    const roles = assignments.filter(item => item.role.activo && item.permissions.some(row => row.id === permission.id)).map(item => item.role)
    return { ...permission, granted: roles.length > 0, roles }
  })
}
export function accessPath(section: 'users' | 'roles' | 'permissions', search = '', userId = '', roleId = '') {
  const current = new URLSearchParams(search), next = new URLSearchParams()
  if (current.has('fixture')) next.set('fixture', current.get('fixture')!)
  if (section === 'permissions' && roleId) next.set('rol', roleId)
  return `/access/${section}${section === 'users' && userId ? '/' + encodeURIComponent(userId) : ''}${next.size ? '?' + next : ''}`
}
