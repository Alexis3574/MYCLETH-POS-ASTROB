import { NavLink, useLocation } from 'react-router'
import { usePermission } from '../features/commercial/commercial.hooks'
import UsersWorkspace from '../features/users/UsersWorkspace'
import RolesWorkspace from '../features/roles/RolesWorkspace'
import PermissionCatalog from '../features/permissions/PermissionCatalog'
import { accessPath } from '../features/access/access.logic'
import './SalesPage.css'
import './CommercialPage.css'
import '../features/access/access.css'

export default function AccessPage({ section = 'users' }: { section?: 'users' | 'roles' | 'permissions' }) {
  const allowed = usePermission('USUARIOS.VER'), location = useLocation()
  return <section className="commercial-page access-page"><header className="sales-heading"><div><p className="sales-eyebrow">ADMINISTRACIÓN</p><h1>Usuarios y accesos</h1><p>Gestiona las personas, sus roles y los permisos de cada rol.</p></div></header>
    {!allowed ? <p role="alert" className="commercial-notice">No tienes acceso a la administración de usuarios.</p> : <>
      <nav className="access-tabs" aria-label="Secciones de usuarios y accesos">{([{ key:'users', label:'Usuarios' }, { key:'roles', label:'Roles' }, { key:'permissions', label:'Permisos' }] as const).map(tab => <NavLink key={tab.key} to={accessPath(tab.key, location.search)} aria-current={tab.key === section ? 'page' : undefined}>{tab.label}</NavLink>)}</nav>
      {section === 'users' ? <UsersWorkspace /> : section === 'roles' ? <RolesWorkspace /> : <PermissionCatalog />}
    </>}
  </section>
}
