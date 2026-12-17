import {isSaleId} from './sales.query.ts'
import type {SaleDetailData,SaleFinancialData,SaleListItem,SalesQuery,SalesResponse} from './sales.types'

const error=()=>new Error('La respuesta de ventas está incompleta o no corresponde a la consulta.')
function object(value:unknown):Record<string,unknown>{if(!value||typeof value!=='object'||Array.isArray(value))throw error();return value as Record<string,unknown>}
function id(value:unknown){if(typeof value!=='string'||!isSaleId(value))throw error();return value}
function text(value:unknown,max=180,empty=false){if(typeof value!=='string'||(!empty&&!value.trim())||value.length>max)throw error();return value}
function nullable(value:unknown,max=180){return value===null?null:text(value,max,true)}
function date(value:unknown){const result=text(value,40);if(!/^\d{4}-\d{2}-\d{2}T/.test(result)||!Number.isFinite(Date.parse(result)))throw error();return result}
function amount(value:unknown){if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>999999999999.99)throw error();return value}
function boolean(value:unknown){if(typeof value!=='boolean')throw error();return value}
function array(value:unknown){if(!Array.isArray(value)||value.length>10000)throw error();return value}
function unique(rows:{id:string}[]){if(new Set(rows.map(row=>row.id)).size!==rows.length)throw error()}
function choice(value:unknown,values:string[]){const result=text(value,40);if(!values.includes(result))throw error();return result}
function location(value:unknown){const row=object(value);return{id:id(row.id),codigo:text(row.codigo,80),nombre:text(row.nombre)}}
function customer(value:unknown){const row=object(value);return{...location(row),...(row.email===undefined?{}:{email:nullable(row.email,254)}),...(row.telefono===undefined?{}:{telefono:nullable(row.telefono,30)})}}
function paymentMethod(value:unknown){const row=object(value);return{...location(row),es_efectivo:boolean(row.es_efectivo)}}
function saleHeader(value:unknown){const row=object(value);return{id:id(row.id),folio:text(row.folio,50),fecha:date(row.fecha),estado:choice(row.estado,['COMPLETADA','CANCELADA']),condicion_pago:choice(row.condicion_pago,['CONTADO','CREDITO'])}}
function listRow(value:unknown):SaleListItem{const row=object(value),user=object(row.usuario);return{...saleHeader(row),subtotal:amount(row.subtotal),descuento:amount(row.descuento),impuesto:amount(row.impuesto),total:amount(row.total),sucursal:location(row.sucursal),almacen:location(row.almacen),cliente:row.cliente===null?null:customer(row.cliente),usuario:{id:id(user.id),username:text(user.username,100),nombre:text(user.nombre,100),apellido:nullable(user.apellido,100)}}}

export function parseSalesList(value:unknown,query:SalesQuery):SalesResponse{
  const response=object(value),paging=object(response.pagination),rows=array(response.data).map(listRow)
  if(response.ok!==true||paging.page!==query.page||paging.limit!==query.limit||!Number.isSafeInteger(paging.total)||Number(paging.total)<0||paging.totalPages!==Math.ceil(Number(paging.total)/query.limit)||rows.length>query.limit||rows.length>Number(paging.total))throw error()
  unique(rows);return{ok:true,data:rows,pagination:{page:query.page,limit:query.limit,total:Number(paging.total),totalPages:Number(paging.totalPages)}}
}
export function parseSaleDetail(value:unknown,expectedId:string):SaleDetailData{
  const response=object(value),row=object(response.data),base=listRow(row),company=object(row.empresa),returns=object(row.devoluciones)
  if(response.ok!==true||base.id!==expectedId)throw error()
  const details=array(row.detalles).map(value=>{const line=object(value),product=object(line.producto),quantity=amount(line.cantidad),percentage=amount(line.descuento_porcentaje),tax=amount(line.tasa_impuesto);if(quantity<=0||percentage>100||id(line.producto_id)!==id(product.id))throw error();return{...line,id:id(line.id),producto_id:id(line.producto_id),descripcion:nullable(line.descripcion,10000),cantidad:quantity,precio_unitario:amount(line.precio_unitario),descuento_porcentaje:percentage,tasa_impuesto:tax,subtotal_linea:amount(line.subtotal_linea),descuento_importe:amount(line.descuento_importe),impuesto_importe:amount(line.impuesto_importe),total_linea:amount(line.total_linea),producto:{...product,id:id(product.id),sku:text(product.sku,80),codigo_barras:nullable(product.codigo_barras,80),nombre:text(product.nombre)}}})
  const payments=array(row.pagos).map(value=>{const payment=object(value);return{...payment,id:id(payment.id),monto:amount(payment.monto),referencia:nullable(payment.referencia,250),fecha:date(payment.fecha),metodo_pago:paymentMethod(payment.metodo_pago)}})
  unique(details);unique(payments)
  if(!details.length||!payments.length||!Number.isSafeInteger(returns.total_devoluciones)||Number(returns.total_devoluciones)<0||boolean(returns.tiene_devoluciones)!==(Number(returns.total_devoluciones)>0))throw error()
  const session=row.sesion_caja===null?null:object(row.sesion_caja)
  return{...base,observaciones:nullable(row.observaciones,10000),empresa:{id:id(company.id),nombre:company.nombre===null?'Empresa '+id(company.id):text(company.nombre)},detalles:details,pagos:payments,devoluciones:{tiene_devoluciones:returns.tiene_devoluciones as boolean,total_devoluciones:Number(returns.total_devoluciones),total_devuelto:amount(returns.total_devuelto)},sesion_caja:session?{id:id(session.id),estado:choice(session.estado,['ABIERTA','CERRADA']),fecha_apertura:date(session.fecha_apertura),fecha_cierre:session.fecha_cierre===null?null:date(session.fecha_cierre),caja:location(session.caja)}:null}
}
export function parseSaleFinancial(value:unknown,expectedId:string):SaleFinancialData{
  const response=object(value),row=object(response.data),sale=saleHeader(row.venta),summary=object(row.resumen),cash=object(row.efectivo)
  if(response.ok!==true||sale.id!==expectedId)throw error()
  const methods=array(row.metodos_pago).map(value=>{const method=object(value);return{metodo_pago:paymentMethod(method.metodo_pago),monto_original:amount(method.monto_original),monto_devuelto:amount(method.monto_devuelto),monto_revertido_cancelacion:amount(method.monto_revertido_cancelacion),monto_neto:amount(method.monto_neto)}})
  unique(methods.map(row=>({id:row.metodo_pago.id})))
  let credit:SaleFinancialData['credito']=null
  if(row.credito!==null){const entry=object(row.credito),client=entry.cliente===null?null:object(entry.cliente);if(client&&(!Number.isSafeInteger(client.dias_credito)||Number(client.dias_credito)<0))throw error();credit={monto_original:amount(entry.monto_original),monto_devuelto:amount(entry.monto_devuelto),monto_neto_post_devoluciones:amount(entry.monto_neto_post_devoluciones),cliente:client?{...customer(client),limite_credito:amount(client.limite_credito),dias_credito:Number(client.dias_credito)}:null,cuentas_por_cobrar_integrado:boolean(entry.cuentas_por_cobrar_integrado)}}
  return{venta:sale,resumen:{total_venta:amount(summary.total_venta),total_pagos_registrados:amount(summary.total_pagos_registrados),total_devuelto:amount(summary.total_devuelto),total_revertido_cancelacion:amount(summary.total_revertido_cancelacion),total_neto_venta:amount(summary.total_neto_venta),total_neto_pagos:amount(summary.total_neto_pagos),estado_financiero:choice(summary.estado_financiero,['VIGENTE','CANCELADA','DEVUELTA_TOTAL','DEVUELTA_PARCIAL'])},metodos_pago:methods,efectivo:{ingresado:amount(cash.ingresado),devuelto:amount(cash.devuelto),revertido_cancelacion:amount(cash.revertido_cancelacion),neto:amount(cash.neto)},credito:credit}
}
