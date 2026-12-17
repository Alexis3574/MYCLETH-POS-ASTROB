import { useCallback,useState } from 'react'
import { useAuthSession } from '../auth/useAuthSession'
import { getAuthSession,updateAuthSessionUser } from '../auth/auth.session'
import { useRemoteResource } from '../../hooks/useRemoteResource'
import { useSafeMutation } from '../quotations/useSafeMutation'
import AccessMutationGate from '../access/AccessMutationGate'
import QueryFeedback from '../commercial/QueryFeedback'
import { companyService } from './company.service'
import { companyInput,parseCompany } from './company.logic'
import type { Company } from './company.logic'

export default function CompanyProfile(){
  const auth=useAuthSession()!,company=auth.user.empresa.id,[saved,setSaved]=useState(false)
  const load=useCallback((token:string,signal:AbortSignal)=>companyService.company(token,company,signal),[company]),resource=useRemoteResource('company-profile:'+company,true,load)
  return <>{saved&&<p role="status" className="commercial-notice">Datos de empresa guardados.</p>}<QueryFeedback resource={resource}/>{resource.data&&<ProfileForm key={JSON.stringify(resource.data)} company={resource.data} onSaved={()=>{setSaved(true);resource.refresh();window.dispatchEvent(new Event('posmycleth:settings-updated'))}} onRefresh={()=>{setSaved(false);resource.refresh()}}/>}</>
}
function ProfileForm({company,onSaved,onRefresh}:{company:Company;onSaved:()=>void;onRefresh:()=>void}){
  const auth=useAuthSession()!,mutation=useSafeMutation(),[error,setError]=useState('')
  const fields=[['razon_social','Razón social',180],['nombre_comercial','Nombre comercial',180],['rfc','RFC',20],['telefono','Teléfono',30],['email','Correo',180],['direccion','Dirección',2000],['moneda','Moneda',3],['zona_horaria','Zona horaria',80]]as const
  const [draft,setDraft]=useState(()=>Object.fromEntries(fields.map(([key])=>[key,company[key]??''])))
  function review(){try{const body=companyInput(company,draft);setError('');mutation.propose({path:'/organization/company',method:'PATCH',body,label:'Guardar datos de la empresa',review:<><p>Empresa: <strong>{company.nombre_comercial||company.razon_social}</strong></p><ul>{fields.filter(([key])=>key in body).map(([key,label])=><li key={key}>{label}: {body[key]??'Vacío'}</li>)}</ul><p>Moneda y zona horaria afectan las consultas y reportes posteriores.</p></>,check:value=>{const saved=parseCompany(value,company.id);if(Object.entries(body).some(([key,value])=>saved[key as keyof Company]!==value))throw Error('La empresa confirmada no coincide con los cambios.');return saved},success:value=>{const saved=value as Company,current=getAuthSession();if(current?.accessToken===auth.accessToken)updateAuthSessionUser({...current.user,empresa:{...current.user.empresa,nombre:saved.nombre_comercial||saved.razon_social}});onSaved()}})}catch(cause){setError(cause instanceof Error?cause.message:'Revisa los datos.')}}
  return <><AccessMutationGate label="Revisar cambio de empresa">{mutation.gate}</AccessMutationGate><section className="commercial-panel"><h2>Datos de la empresa</h2><fieldset className="company-fields" disabled={mutation.blocked}><legend className="sales-sr-only">Datos generales</legend>{fields.map(([key,label,max])=><label key={key}>{label}{key==='direccion'?<textarea value={draft[key]} maxLength={max} onChange={event=>setDraft({...draft,[key]:event.target.value})}/>:<input type={key==='email'?'email':'text'} value={draft[key]} maxLength={max} placeholder={key==='moneda'?'MXN':key==='zona_horaria'?'America/Mexico_City':undefined} onChange={event=>setDraft({...draft,[key]:event.target.value})}/>}</label>)}</fieldset>{error&&<p role="alert" className="commercial-error">{error}</p>}<div className="commercial-actions"><button type="button" className="sales-button" disabled={mutation.blocked} onClick={review}>Revisar cambios</button><button type="button" className="sales-button sales-button--secondary" onClick={onRefresh}>Actualizar empresa</button></div></section></>
}
