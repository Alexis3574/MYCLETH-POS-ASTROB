import { useState } from 'react'
import { usePermission } from '../features/commercial/commercial.hooks'
import CatalogEditor from '../features/commercial/CatalogEditor'
import SupplierBrowser from '../features/suppliers/SupplierBrowser'
import './SalesPage.css'
import './CommercialPage.css'
import '../features/purchases/purchases.css'
export default function SuppliersPage() {
  const canCreate=usePermission("PROVEEDORES.CREAR"),canEdit=usePermission("PROVEEDORES.EDITAR"),[editing,setEditing]=useState<string|null>(null),[revision,setRevision]=useState(0)
  return <section className="commercial-page"><header className="sales-heading"><div><p className="sales-eyebrow">ABASTECIMIENTO</p><h1>Proveedores</h1><p>Consulta datos, contactos, condiciones y domicilios.</p></div></header>{canCreate&&<button type="button" className="sales-button" onClick={()=>setEditing("new")}>Crear proveedor</button>}{editing&&<CatalogEditor kind="suppliers" id={editing} onClose={()=>setEditing(null)} onSaved={()=>{setEditing(null);setRevision(value=>value+1)}}/>}<SupplierBrowser key={revision} onEdit={canEdit?setEditing:undefined}/></section>
}
