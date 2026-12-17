import { identifier, record } from '../quotations/document.logic.ts'

export interface Company { id: string; razon_social: string; nombre_comercial: string | null; rfc: string | null; telefono: string | null; email: string | null; direccion: string | null; moneda: string; zona_horaria: string; activo: boolean }
export interface OrganizationRow { id: string; empresa_id?: string; sucursal_id?: string; codigo: string; nombre: string; activo: boolean; telefono?: string | null; email?: string | null; direccion?: string | null; descripcion?: string | null; sucursal?: { id: string; nombre: string; activo: boolean } }
export type OrgKind = 'branches' | 'warehouses'
export type SettingKey = 'ventas' | 'inventario' | 'comprobantes' | 'interfaz'
export type SettingValue = Record<string, string | number | boolean>
export interface Setting { id: string | null; clave: SettingKey; valor: SettingValue; personalizado: boolean; actualizado_en: string | null }
const text = (value: unknown, max: number, nullable = false): string | null => { if (value === null && nullable) return null; if (typeof value !== 'string' || value.length > max) throw Error('Texto de configuración no válido.'); return value }
export function parseCompany(value: unknown, companyId: string): Company {
  const row = record(value)
  if (identifier(row.id) !== companyId || typeof row.activo !== 'boolean') throw Error('La empresa recibida no corresponde a la sesión.')
  for (const [key, max] of [['razon_social',180],['nombre_comercial',180],['rfc',20],['telefono',30],['email',180],['direccion',2000],['moneda',3],['zona_horaria',80]] as const) text(row[key], max, !['razon_social','moneda','zona_horaria'].includes(key))
  return row as unknown as Company
}
export function parseOrg(value: unknown, kind: OrgKind, companyId: string): OrganizationRow {
  const row = record(value); identifier(row.id); text(row.codigo,30); text(row.nombre,120)
  if (typeof row.activo !== 'boolean') throw Error('Estado de organización no válido.')
  if (kind === 'branches') { if (identifier(row.empresa_id) !== companyId) throw Error('Sucursal de otra empresa.'); for (const key of ['telefono','email','direccion']) text(row[key], key === 'direccion' ? 2000 : key === 'email' ? 180 : 30, true) }
  else { identifier(row.sucursal_id); text(row.descripcion,2000,true); if (row.sucursal) { const branch=record(row.sucursal);if(identifier(branch.id)!==row.sucursal_id||typeof branch.nombre!=='string'||typeof branch.activo!=='boolean')throw Error('Sucursal de almacén incompatible.'); if(branch.empresa_id!==undefined&&branch.empresa_id!==companyId)throw Error('Almacén de otra empresa.') } }
  return row as unknown as OrganizationRow
}
export function parseOrgPage(value: unknown, kind: OrgKind, companyId: string, page: number, size=25) {
  const data=record(value)
  if(!Array.isArray(data.items)||data.page!==page||data.pageSize!==size||!Number.isSafeInteger(data.total)||Number(data.total)<0||data.items.length>size)throw Error('Paginación de organización no válida.')
  const items=data.items.map(row=>parseOrg(row,kind,companyId));if(new Set(items.map(row=>row.id)).size!==items.length)throw Error('Registros duplicados.')
  return{items,page,size,total:Number(data.total)}
}
export function companyInput(current: Company, draft: Record<string,string>) {
  const result: Record<string,string|null>={}
  for(const [key,max,nullable]of [['razon_social',180,false],['nombre_comercial',180,false],['rfc',20,true],['telefono',30,true],['email',180,true],['direccion',2000,true],['moneda',3,false],['zona_horaria',80,false]]as const){
    let value=draft[key].trim();if(key==='moneda')value=value.toUpperCase();if(key==='email')value=value.toLowerCase()
    if(value===(current[key]??''))continue
    if(value.length>max||!nullable&&!value)throw Error('Revisa '+key.replaceAll('_',' ')+'.')
    if(key==='email'&&value&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))throw Error('El correo no es válido.')
    if(key==='moneda'&&!/^[A-Z]{3}$/.test(value))throw Error('La moneda debe tener tres letras, por ejemplo MXN.')
    if(key==='zona_horaria'){try{new Intl.DateTimeFormat('es-MX',{timeZone:value}).format()}catch{throw Error('La zona horaria no es válida.')}}
    result[key]=value||null
  }
  if(!Object.keys(result).length)throw Error('No hay cambios para guardar.')
  return result
}
export function organizationInput(kind:OrgKind,draft:Record<string,string>,active:boolean,editing:boolean){
  const codigo=draft.codigo.trim().toUpperCase(),nombre=draft.nombre.trim()
  if(!codigo||codigo.length>30||!nombre||nombre.length>120)throw Error('Código y nombre son obligatorios, de hasta 30 y 120 caracteres.')
  const body:Record<string,string|boolean|null>={codigo,nombre,...(editing?{activo:active}:{})}
  for(const [key,max]of kind==='branches'?[['telefono',30],['email',180],['direccion',2000]]as const:[['descripcion',2000]]as const){const value=(draft[key]??'').trim();if(value.length>max)throw Error('El campo '+key+' supera el límite.');if(key==='email'&&value&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))throw Error('El correo no es válido.');if(value||editing)body[key]=value?(key==='email'?value.toLowerCase():value):null}
  if(kind==='warehouses'&&!editing)body.sucursal_id=identifier(draft.sucursal_id)
  return body
}
export const settingDefinitions: Record<SettingKey,{label:string;fields:Record<string,{label:string;type:'boolean'|'number'|'text'|'page';min?:number;max?:number}>}>={
  ventas:{label:'Ventas',fields:{confirmar_antes_de_cobrar:{label:'Confirmar antes de cobrar',type:'boolean'},mostrar_resumen_impuestos:{label:'Mostrar resumen de impuestos',type:'boolean'},solicitar_cliente_en_venta:{label:'Solicitar cliente en la venta',type:'boolean'}}},
  inventario:{label:'Inventario',fields:{mostrar_alertas_stock_bajo:{label:'Mostrar alertas de stock bajo',type:'boolean'},umbral_stock_bajo:{label:'Umbral de stock bajo',type:'number',min:0,max:1000000}}},
  comprobantes:{label:'Comprobantes',fields:{mostrar_rfc:{label:'Mostrar RFC',type:'boolean'},mostrar_direccion:{label:'Mostrar dirección',type:'boolean'},leyenda_ticket:{label:'Leyenda del ticket',type:'text',max:300}}},
  interfaz:{label:'Interfaz',fields:{pagina_inicial:{label:'Página inicial',type:'page'},elementos_por_pagina:{label:'Elementos por página',type:'number',min:10,max:100},mostrar_sugerencias:{label:'Mostrar sugerencias',type:'boolean'}}},
}
export function settingInput(key:SettingKey,raw:Record<string,unknown>):SettingValue{
  const definition=settingDefinitions[key],result:SettingValue={}
  if(Object.keys(raw).some(name=>!(name in definition.fields)))throw Error('Preferencia desconocida.')
  for(const [name,field]of Object.entries(definition.fields)){
    const value=raw[name]
    if(field.type==='boolean'){if(typeof value!=='boolean')throw Error('Revisa '+field.label+'.');result[name]=value}
    else if(field.type==='number'){if(typeof value!=='number'||!Number.isInteger(value)||value<(field.min??0)||value>(field.max??1000000))throw Error('Revisa '+field.label+'.');result[name]=value}
    else if(field.type==='page'){if(value!=='ventas'&&value!=='dashboard')throw Error('Página inicial no válida.');result[name]=value}
    else{if(typeof value!=='string'||value.trim().length>(field.max??300))throw Error('Revisa '+field.label+'.');result[name]=value.trim()}
  }
  return result
}
export function parseSetting(value:unknown,expected?:SettingKey):Setting{
  const row=record(value),key=String(row.clave)as SettingKey
  if(!(key in settingDefinitions)||expected&&key!==expected||typeof row.personalizado!=='boolean'||!(row.id===null||typeof row.id==='string')||!(row.actualizado_en===null||typeof row.actualizado_en==='string'&&Number.isFinite(Date.parse(row.actualizado_en))))throw Error('Preferencia recibida no válida.')
  if(row.id!==null)identifier(row.id)
  if(row.personalizado!==(row.id!==null))throw Error('Estado de preferencia incompatible.')
  return{...row,clave:key,valor:settingInput(key,record(row.valor))}as unknown as Setting
}
