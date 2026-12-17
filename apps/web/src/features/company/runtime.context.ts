import {createContext,useContext} from 'react'
import {runtimeDefaults} from './runtime.logic'
import type {RuntimeConfiguration,RuntimePreferences} from './runtime.logic'
export interface RuntimeState{preferences:RuntimePreferences;configuration:RuntimeConfiguration|null;ready:boolean;status:string;error:string|null;refresh:()=>void}
export const RuntimeContext=createContext<RuntimeState>({preferences:runtimeDefaults,configuration:null,ready:false,status:'idle',error:null,refresh:()=>{}})
export function useRuntimePreferences(){return useContext(RuntimeContext)}
