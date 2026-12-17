import { record,identifier,text } from '../quotations/document.logic.ts'
export type AddressKind='customers'|'suppliers'
export const addressFields=[['calle','Calle',180],['numero_exterior','Número exterior',30],['numero_interior','Número interior',30],['colonia','Colonia',120],['municipio','Municipio',120],['estado','Estado o provincia',120],['codigo_postal','Código postal',15],['pais','País',80]]as const
export function addressInput(kind:AddressKind,draft:Record<string,string>,principal:boolean){
  const types=['FISCAL',kind==='customers'?'ENVIO':'ENTREGA','OTRA'];if(!types.includes(draft.tipo))throw Error('Tipo de domicilio inválido.')
  const result:Record<string,string|boolean|null>={tipo:draft.tipo,es_principal:principal}
  for(const[key,,max]of addressFields){const value=text(draft[key]??'',max,key!=='pais');result[key]=value||null}
  if(!addressFields.some(([key])=>key!=='pais'&&result[key]))throw Error('Introduce al menos un dato del domicilio.')
  return result
}
export function parseAddress(value:unknown,kind:AddressKind,parentId:string){const row=record(value);identifier(row.id);if(row[kind==='customers'?'cliente_id':'proveedor_id']!==parentId||typeof row.es_principal!=='boolean'||!['FISCAL',kind==='customers'?'ENVIO':'ENTREGA','OTRA'].includes(String(row.tipo)))throw Error('Domicilio incompatible con el registro.');for(const[key,,max]of addressFields){if(row[key]===null&&key!=='pais')continue;text(row[key],max,key!=='pais')}return row}
