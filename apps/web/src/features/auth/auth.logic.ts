import type { AuthUser, LoginData } from './auth.types'
import { identifier, record, text } from '../quotations/document.logic.ts'
function nullable(value:unknown,max:number){if(value===null)return null;return text(value,max,true)}
export function parseAuthUser(value:unknown):AuthUser{
  const row=record(value),company=record(row.empresa),id=identifier(row.id),companyId=identifier(company.id)
  if(row.activo!==true||row.bloqueado!==false||!Array.isArray(row.roles)||row.roles.length>1000||!Array.isArray(row.permisos)||row.permisos.length>5000)throw Error('La sesión recibida no está activa o es incompatible.')
  const roles=row.roles.map(value=>{const role=record(value);return{id:identifier(role.id),codigo:text(role.codigo,60),nombre:text(role.nombre,100)}})
  const permisos=row.permisos.map(value=>{const permission=record(value);return{id:identifier(permission.id),codigo:text(permission.codigo,120),modulo:text(permission.modulo,80),descripcion:nullable(permission.descripcion,10000)}})
  if(new Set(roles.map(role=>role.id)).size!==roles.length||new Set(permisos.map(permission=>permission.id)).size!==permisos.length||new Set(permisos.map(permission=>permission.codigo)).size!==permisos.length)throw Error('La sesión contiene accesos duplicados.')
  if(row.ultimo_acceso!==null&&(typeof row.ultimo_acceso!=='string'||!Number.isFinite(Date.parse(row.ultimo_acceso))))throw Error('La sesión contiene una fecha incompatible.')
  return{id,empresa:{id:companyId,nombre:company.nombre===null?'Empresa '+companyId:text(company.nombre,180)},username:text(row.username,80),nombre:text(row.nombre,100),apellido:nullable(row.apellido,120),email:nullable(row.email,180),telefono:nullable(row.telefono,30),activo:true,bloqueado:false,ultimo_acceso:row.ultimo_acceso as string|null,roles,permisos}
}
export function parseLoginData(value:unknown,expectedCompany?:string):LoginData{
  const row=record(value),usuario=parseAuthUser(row.usuario)
  if(typeof row.access_token!=='string'||!row.access_token||row.access_token.length>16384||row.token_type!=='Bearer'||!Number.isSafeInteger(row.expires_in)||Number(row.expires_in)<=0||!Number.isSafeInteger(Date.now()+Number(row.expires_in)*1000)||expectedCompany&&usuario.empresa.id!==expectedCompany)throw Error('La API devolvió una sesión incompatible.')
  return{access_token:row.access_token,token_type:'Bearer',expires_in:Number(row.expires_in),usuario}
}
export function parseStoredSession(value:unknown,now=Date.now()){
  const row=record(value)
  if(typeof row.accessToken!=='string'||!row.accessToken||row.accessToken.length>16384||!Number.isSafeInteger(row.expiresAt)||Number(row.expiresAt)<=now)throw Error('La sesión guardada no es válida o ha expirado.')
  return{accessToken:row.accessToken,user:parseAuthUser(row.user),expiresAt:Number(row.expiresAt)}
}
