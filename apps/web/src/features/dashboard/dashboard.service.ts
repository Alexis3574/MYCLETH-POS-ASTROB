import { apiRequest } from '../../services/api'
import { dashboardPath,parseDashboard } from './dashboard.logic'
import { record } from '../quotations/document.logic'
import type { DashboardFilters } from './dashboard.types'
export const dashboardService={async getSummary(token:string,filters:DashboardFilters={},signal?:AbortSignal){const response=record(await apiRequest(dashboardPath(filters),{token,signal}));if(response.ok!==true)throw Error('La API no confirmó el dashboard.');return parseDashboard(response.data,filters)}}
