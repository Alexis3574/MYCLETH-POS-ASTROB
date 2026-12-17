import type {RequestHandler} from 'express';
import {settingKeys,parseSettingValue,type SettingKey} from './company-settings.schema.js';
interface Actor{empresaId:bigint;userId:bigint}
interface PublicCompany{nombre_comercial:string|null;razon_social:string;rfc:string|null;direccion:string|null;moneda:string;zona_horaria:string}
export function runtimeSettingsPayload(settings:unknown,company:PublicCompany){
  if(!Array.isArray(settings)||settings.length!==settingKeys.length)throw Error('Invalid runtime settings');
  const preferencias:Record<string,unknown>={},seen=new Set<string>();
  for(const raw of settings){if(!raw||typeof raw!=='object'||!('clave'in raw)||typeof raw.clave!=='string'||!settingKeys.includes(raw.clave as SettingKey)||seen.has(raw.clave)||!('valor'in raw))throw Error('Invalid runtime category');seen.add(raw.clave);preferencias[raw.clave]=parseSettingValue(raw.clave as SettingKey,raw.valor);}
  const receipt=preferencias.comprobantes as {mostrar_rfc:boolean;mostrar_direccion:boolean};
  if(!company.moneda||!/^[A-Z]{3}$/.test(company.moneda)||!company.razon_social||typeof company.zona_horaria!=='string')throw Error('Invalid company header');
  new Intl.DateTimeFormat('es-MX',{timeZone:company.zona_horaria}).format();
  return{preferencias,comprobante:{empresa:company.nombre_comercial||company.razon_social,rfc:receipt.mostrar_rfc?company.rfc:null,direccion:receipt.mostrar_direccion?company.direccion:null,moneda:company.moneda,zona_horaria:company.zona_horaria}};
}
export function createRuntimeSettingsHandler(load:(actor:Actor)=>Promise<{settings:unknown;company:PublicCompany|null}>):RequestHandler{
  return async(req,res)=>{
    res.setHeader('Cache-Control','private, no-store');
    if(!req.auth){res.status(401).json({ok:false,message:'Autenticación requerida.'});return;}
    if(Object.keys(req.query).length){res.status(400).json({ok:false,message:'La lectura operativa no acepta filtros ni otra empresa.'});return;}
    try{const{settings,company}=await load({empresaId:req.auth.empresaId,userId:req.auth.userId});if(!company){res.status(403).json({ok:false,message:'La empresa no está disponible.'});return;}res.json({ok:true,data:runtimeSettingsPayload(settings,company)});}
    catch{res.status(503).json({ok:false,message:'No se pudo cargar la configuración operativa de la empresa.'});}
  };
}
