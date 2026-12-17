import { useState } from 'react'
import { useAuthSession } from '../features/auth/useAuthSession'
import { usePermission } from '../features/commercial/commercial.hooks'
import CompanyProfile from '../features/company/CompanyProfile'
import CompanyPreferences from '../features/company/CompanyPreferences'
import OrganizationBrowser from '../features/company/OrganizationBrowser'
import './SalesPage.css'
import './CommercialPage.css'
import '../features/access/access.css'
import '../features/company/company.css'

export default function CompanyPage() {
  const allowed = usePermission('CONFIGURACION.GESTIONAR'), session = useAuthSession()!
  return <section className="commercial-page company-page"><header className="sales-heading"><div><p className="sales-eyebrow">ADMINISTRACIÓN</p><h1>Empresa</h1><p>Administra los datos de tu empresa, sus sucursales, almacenes y preferencias.</p></div></header>{allowed ? <CompanyWorkspace key={JSON.stringify([session.accessToken, session.user.empresa.id, session.user.id])} /> : <p role="alert" className="commercial-notice">No tienes acceso a la configuración de la empresa.</p>}</section>
}
function CompanyWorkspace() {
  const [section, setSection] = useState('profile')
  return <><nav className="access-tabs" aria-label="Secciones de empresa">{[{ key: 'profile', label: 'Datos generales' }, { key: 'branches', label: 'Sucursales' }, { key: 'warehouses', label: 'Almacenes' }, { key: 'settings', label: 'Preferencias' }].map(tab => <button type="button" className="sales-button sales-button--secondary" key={tab.key} aria-pressed={section === tab.key} onClick={() => setSection(tab.key)}>{tab.label}</button>)}</nav>{section === 'profile' ? <CompanyProfile /> : section === 'settings' ? <CompanyPreferences /> : <OrganizationBrowser key={section} kind={section === 'branches' ? 'branches' : 'warehouses'} />}</>
}
