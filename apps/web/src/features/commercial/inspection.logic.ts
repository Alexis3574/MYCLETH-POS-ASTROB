import {identifier,record,text} from '../quotations/document.logic.ts'
import {calendarDate} from '../dashboard/dashboard.logic.ts'
export type InspectionKind='audit'|'sync'
export interface InspectionRow {id:string;date:string;subject:string;status:string;user:string;reference:string|null;before?:unknown;after?:unknown;syncState?:string;attempts?:number;adjustment?:number;branch?:string;product?:string;warehouse?:string;hasError?:boolean}
export const syncLabels:Record<string,string>={PENDIENTE:'Pendiente',PROCESANDO:'En proceso',SINCRONIZADO:'Sincronizado',AGOTADO:'Intentos agotados',REINTENTO_MANUAL:'Reintento autorizado',PROCESANDO_MANUAL:'Reintento en proceso'}
export const tableLabels:Record<string,string>={venta:'Ventas',venta_pago:'Pagos de ventas',devolucion_venta:'Devoluciones',compra:'Compras',compra_pago:'Pagos de compras',cliente:'Clientes',cliente_direccion:'Domicilios de clientes',proveedor:'Proveedores',proveedor_direccion:'Domicilios de proveedores',producto:'Productos',existencia:'Existencias',movimiento_inventario:'Movimientos de inventario',transferencia_almacen:'Traspasos',caja:'Cajas',sesion_caja:'Sesiones de caja',movimiento_caja:'Movimientos de caja',usuario:'Usuarios',usuario_rol:'Roles de usuarios',usuario_sucursal:'Usuarios de sucursales',rol:'Roles',rol_permiso:'Permisos de roles',empresa:'Empresa',sucursal:'Sucursales',almacen:'Almacenes',configuracion_empresa:'Preferencias',cotizacion:'Cotizaciones',orden_venta:'Órdenes de venta',pedido_cliente:'Pedidos',sincronizacion_ecommerce_inventario:'Sincronización'}
export const inspectionDefinitions={audit:{title:'Auditoría',permission:'AUDITORIA.VER',endpoint:'/audit-logs',fields:[['q','Buscar en actividad'],['usuario','Nombre de usuario'],['usuario_id','ID de usuario'],['tabla','Entidad'],['registro_id','ID de registro'],['accion','Acción'],['fecha_desde','Desde (UTC)'],['fecha_hasta','Hasta (UTC)']]},sync:{title:'Sincronización E-commerce',permission:'ECOMMERCE_SYNC.VER',endpoint:'/ecommerce-sync',fields:[['estado','Estado'],['sucursal_id','ID de sucursal'],['sku','SKU'],['fecha_desde','Desde (UTC)'],['fecha_hasta','Hasta (UTC)']]}}as const
const timestamp=(value:unknown)=>{if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))throw Error('Fecha recibida no válida.');return value}
const count=(value:unknown)=>{if(!Number.isSafeInteger(value)||Number(value)<0)throw Error('Conteo recibido no válido.');return Number(value)}
export function inspectionPath(kind:InspectionKind,filters:Record<string,string>,page=1,size=20):`/${string}`{
  const params=new URLSearchParams({page:String(page),[kind==='audit'?'limit':'pageSize']:String(size)}),allowed=new Set<string>(inspectionDefinitions[kind].fields.map(([key])=>key))
  if(!Number.isInteger(size)||size<1||size>100||!Number.isInteger(page)||page<1||page>(kind==='audit'?10000:1000000))throw Error('Página fuera de rango.')
  for(const[key,raw]of Object.entries(filters)){if(!allowed.has(key))throw Error('Filtro desconocido.');const value=raw.trim();if(!value)continue
    if(key.endsWith('_id'))params.set(key,identifier(value))
    else if(key.startsWith('fecha_')){calendarDate(value);params.set(key,kind==='sync'?value+(key==='fecha_desde'?'T00:00:00.000Z':'T23:59:59.999Z'):value)}
    else{if(key==='estado'&&!(Object.hasOwn(syncLabels,value))||key==='accion'&&!['INSERT','UPDATE','DELETE','LOGIN','LOGOUT','OTRA'].includes(value)||key==='tabla'&&!/^[a-z][a-z0-9_]{0,99}$/.test(value)||value.length>(key==='tabla'?100:80))throw Error('Filtro no válido.');params.set(key,value)}
  }
  if(filters.fecha_desde&&filters.fecha_hasta&&filters.fecha_desde>filters.fecha_hasta)throw Error('El rango de fechas está invertido.')
  return `${inspectionDefinitions[kind].endpoint}?${params}`
}
export function redactInspection(value:unknown,depth=0):unknown{
  if(depth>6)return'[Contenido limitado]'
  if(Array.isArray(value))return value.slice(0,100).map(item=>redactInspection(item,depth+1))
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).slice(0,100).map(([key,item])=>[key,/password|contrase|token|secret|api.?key|authorization|cookie|credential|hash/i.test(key)?'[Oculto]':redactInspection(item,depth+1)]))
  return typeof value==='string'?value.slice(0,2000):value
}
export function parseInspectionRow(value:unknown,kind:InspectionKind,id?:string,detail=false):InspectionRow{
  const row=record(value),rowId=identifier(row.id);if(id&&rowId!==id)throw Error('El detalle no corresponde al registro solicitado.')
  if(kind==='audit'){
    const user=record(row.usuario),userId=identifier(row.usuario_id);if(identifier(user.id)!==userId)throw Error('Usuario de auditoría incompatible.');if(row.registro_id!==null)identifier(row.registro_id);if(row.sucursal_id!==null)identifier(row.sucursal_id)
    const action=text(row.accion,30),table=text(row.tabla,100),result:InspectionRow={id:rowId,date:timestamp(row.creado_en),subject:Object.hasOwn(tableLabels,table)?tableLabels[table]:'Otra entidad',status:({INSERT:'Alta',UPDATE:'Cambio',DELETE:'Retiro',LOGIN:'Inicio de sesión',LOGOUT:'Cierre de sesión',OTRA:'Otra actividad'}as Record<string,string>)[action]??'Otra actividad',user:typeof user.username==='string'?text(user.username,80):'Usuario '+userId,reference:row.registro_id as string|null,branch:row.sucursal_id===null?'Sin sucursal':'Sucursal '+String(row.sucursal_id)}
    if(detail){if(!('datos_anteriores'in row)||!('datos_nuevos'in row))throw Error('Detalle de auditoría incompleto.');result.before=redactInspection(row.datos_anteriores);result.after=redactInspection(row.datos_nuevos)}return result
  }
  const movement=record(row.movimiento),product=record(movement.producto),warehouse=record(movement.almacen),branch=record(movement.sucursal),state=text(row.estado,30)
  if(!(Object.hasOwn(syncLabels,state))||identifier(row.movimiento_inventario_id)!==identifier(movement.id)||!Number.isSafeInteger(row.adjustment)||typeof row.tiene_error!=='boolean')throw Error('Evento de sincronización incompatible.')
  for(const entity of[product,warehouse,branch])identifier(entity.id)
  for(const key of['ultimo_intento_en','sincronizado_en'])if(row[key]!==null)timestamp(row[key]);if(row.ecommerce_product_id!==null)identifier(row.ecommerce_product_id)
  return{id:rowId,date:timestamp(row.creado_en),subject:text(row.sku,80),status:syncLabels[state],user:'Proceso de sincronización',reference:identifier(movement.id),syncState:state,attempts:count(row.intentos),adjustment:Number(row.adjustment),hasError:row.tiene_error,branch:text(branch.nombre,120),product:text(product.nombre,180),warehouse:text(warehouse.nombre,120)}
}
export function parseInspectionPage(value:unknown,kind:InspectionKind,page:number,expectedSize=20){const envelope=record(value);if(envelope.ok!==true)throw Error('La API no confirmó la consulta.');const body=kind==='audit'?envelope:record(envelope.data),paging=kind==='audit'?record(body.pagination):body,rows=kind==='audit'?body.data:body.items,size=kind==='audit'?paging.limit:paging.pageSize,total=paging.total
  if(!Array.isArray(rows)||paging.page!==page||size!==expectedSize||rows.length>expectedSize||!(typeof total==='number'&&Number.isSafeInteger(total)&&total>=0||kind==='audit'&&typeof total==='string'&&/^(0|[1-9]\d{0,18})$/.test(total))||BigInt(total as string|number)<BigInt(rows.length))throw Error('Paginación de consulta incompatible.')
  const items=rows.map(value=>parseInspectionRow(value,kind));if(new Set(items.map(row=>row.id)).size!==items.length)throw Error('Registros duplicados.');return{items,page,total:String(total),hasMore:BigInt(total as string|number)>BigInt(page*expectedSize)}
}
export function parseSyncSummary(value:unknown){const row=record(value);if(!Array.isArray(row.estados))throw Error('Resumen de sincronización incompatible.');const total=count(row.total),states=row.estados.map(value=>{const item=record(value),state=text(item.estado,30);if(!(Object.hasOwn(syncLabels,state)))throw Error('Estado de sincronización desconocido.');return{state,label:syncLabels[state],total:count(item.total),attempts:count(item.max_intentos)}});if(new Set(states.map(row=>row.state)).size!==states.length||states.reduce((sum,row)=>sum+row.total,0)!==total)throw Error('Totales de sincronización incompatibles.');return{total,states}}
