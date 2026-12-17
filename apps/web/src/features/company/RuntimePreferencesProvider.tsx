import { rememberRuntime } from './runtime.cache'
import {useEffect} from 'react'
import type {ReactNode} from 'react'
import {useAuthSession} from '../auth/useAuthSession'
import {useRemoteResource} from '../../hooks/useRemoteResource'
import {getData} from '../quotations/document.service'
import {RuntimeContext} from './runtime.context'
import {parseRuntimeConfiguration,runtimeDefaults} from './runtime.logic'
const load=async(token:string,signal:AbortSignal)=>{const value=parseRuntimeConfiguration(await getData('/company-settings/runtime',token,signal));if(!signal.aborted)rememberRuntime(token,value);return value}
export default function RuntimePreferencesProvider({children}:{children:ReactNode}){
  const session=useAuthSession(),resource=useRemoteResource('runtime-preferences',!!session,load,true),refresh=resource.refresh
  useEffect(()=>{window.addEventListener('posmycleth:settings-updated',refresh);return()=>window.removeEventListener('posmycleth:settings-updated',refresh)},[refresh])
  return <RuntimeContext value={{preferences:resource.data?.preferencias??runtimeDefaults,configuration:resource.data,ready:resource.status==='success',status:resource.status,error:resource.error,refresh}}>{children}</RuntimeContext>
}
