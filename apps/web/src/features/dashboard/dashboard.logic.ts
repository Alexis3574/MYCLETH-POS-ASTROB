import { record,identifier } from '../quotations/document.logic.ts'
import type { DashboardSummary,DashboardFilters } from './dashboard.types'
export function calendarDate(value:unknown):string{if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value+'T00:00:00Z'))||new Date(value+'T00:00:00Z').toISOString().slice(0,10)!==value)throw Error('Fecha de calendario inválida.');return value}
const count=(value:unknown)=>{if(!Number.isSafeInteger(value)||Number(value)<0)throw Error('Conteo del dashboard inválido.');return Number(value)}
const amount=(value:unknown)=>{if(typeof value!=='string'||!/-?\d+\.\d{2}$/.test(value)||!/^(-?\d{1,38})\.\d{2}$/.test(value))throw Error('Importe del dashboard inválido.');return value}
export function dashboardPath(filters:DashboardFilters):`/${string}`{
  const params=new URLSearchParams()
  for(const name of ['fecha_desde','fecha_hasta']as const)if(filters[name])params.set(name,calendarDate(filters[name]))
  if(filters.sucursal_id)params.set('sucursal_id',identifier(filters.sucursal_id))
  if(filters.fecha_desde&&filters.fecha_hasta){const days=(Date.parse(filters.fecha_hasta)-Date.parse(filters.fecha_desde))/86400000;if(days<0||days>30)throw Error('El periodo no puede superar 31 días ni estar invertido.')}
  return `/dashboard/summary${params.size?'?'+params:''}`
}
export function parseDashboard(value:unknown,filters:DashboardFilters={}):DashboardSummary{
  const row=record(value),period=record(row.periodo),indicators=record(row.indicadores)
  const from=calendarDate(period.fecha_desde),to=calendarDate(period.fecha_hasta),days=(Date.parse(to)-Date.parse(from))/86400000
  if(days<0||days>30||filters.fecha_desde&&filters.fecha_desde!==from||filters.fecha_hasta&&filters.fecha_hasta!==to||typeof period.zona_horaria!=='string'||!(period.moneda===null||typeof period.moneda==='string'&&/^[A-Z]{3}$/.test(period.moneda))||row.sucursal_id!==null&&identifier(row.sucursal_id)!==row.sucursal_id||filters.sucursal_id&&row.sucursal_id!==filters.sucursal_id)throw Error('Periodo o sucursal del dashboard incompatible.')
  new Intl.DateTimeFormat('es-MX',{timeZone:period.zona_horaria}).format()
  if(Object.keys(indicators).some(key=>!['ventas','caja','inventario','ecommerce'].includes(key)))throw Error('Indicadores del dashboard desconocidos.')
  if(indicators.ventas!==undefined){const sales=record(indicators.ventas);count(sales.operaciones);count(sales.devoluciones_registradas);for(const name of ['ventas_brutas','monto_devuelto','ventas_netas','ticket_promedio'])amount(sales[name]);if(!Array.isArray(sales.tendencia_diaria)||sales.tendencia_diaria.length>31)throw Error('Tendencia del dashboard inválida.');const dates=sales.tendencia_diaria.map(value=>{const day=record(value),date=calendarDate(day.fecha);if(date<from||date>to)throw Error('Tendencia fuera del periodo.');for(const key of ['ventas_brutas','devoluciones','ventas_netas'])amount(day[key]);return date});if(new Set(dates).size!==dates.length||dates.some((date,index)=>index>0&&date<=dates[index-1]))throw Error('Fechas de tendencia duplicadas o desordenadas.')}
  for(const [name,fields]of [['caja',['cajas_activas','sesiones_abiertas']],['inventario',['existencias_registradas','bajo_minimo','agotadas']],['ecommerce',['pendientes_o_error']]]as const)if(indicators[name]!==undefined){const group=record(indicators[name]);for(const field of fields)count(group[field])}
  return row as unknown as DashboardSummary
}
