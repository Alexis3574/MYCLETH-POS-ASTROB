import type {RuntimeConfiguration} from './runtime.logic'
const configurations=new Map<string,RuntimeConfiguration>()
export function rememberRuntime(token:string,value:RuntimeConfiguration){if(configurations.size>=4&&!configurations.has(token))configurations.delete(configurations.keys().next().value!);configurations.set(token,value)}
export function pageSizeFor(token:string){return configurations.get(token)?.preferencias.interfaz.elementos_por_pagina??20}
export function forgetRuntime(token:string){configurations.delete(token)}
