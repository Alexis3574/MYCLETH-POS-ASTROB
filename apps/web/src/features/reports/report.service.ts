import { apiRequest, apiRequestBlob } from '../../services/api'
import { parseReport, reportPath } from './report.logic'
import type { ReportKind, ReportQuery } from './report.types'

export const reportService = {
  async list(token: string, kind: ReportKind, query: ReportQuery, signal?: AbortSignal) {
    return parseReport(await apiRequest<unknown>(reportPath(kind, query), { token, signal }), kind, query)
  },
  csv(token: string, kind: ReportKind, query: ReportQuery, signal?: AbortSignal) {
    return apiRequestBlob(reportPath(kind, query, true), { token, signal })
  },
}
