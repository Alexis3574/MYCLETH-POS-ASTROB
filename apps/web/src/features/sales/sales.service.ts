import { apiRequest } from '../../services/api'
import { isSaleId, salesSearch } from './sales.query'
import {parseSalesList,parseSaleDetail,parseSaleFinancial} from './sales.parse'
import type {SalesQuery} from './sales.types'
function salePath(id:string):`/${string}`{if(!isSaleId(id))throw new Error('El identificador de la venta no es válido.');return `/sales/${id}`}
export const salesService={
 async list(token:string,query:SalesQuery,signal:AbortSignal){return parseSalesList(await apiRequest(`/sales${salesSearch(query)}`,{token,signal}),query)},
 async detail(token:string,id:string,signal:AbortSignal){return parseSaleDetail(await apiRequest(salePath(id),{token,signal}),id)},
 async financial(token:string,id:string,signal:AbortSignal){return parseSaleFinancial(await apiRequest(`${salePath(id)}/financial-summary`,{token,signal}),id)},
}
