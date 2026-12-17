import { apiRequest } from '../../services/api'
import { getData } from '../quotations/document.service'
import { record } from '../quotations/document.logic'
import { barcodeInput, parseDeveloperAccess, parseDeveloperStatus, parseProbeResult } from './developer.logic'

export const developerService = {
  async access(token: string, signal: AbortSignal) { return parseDeveloperAccess(await getData('/developer/access', token, signal)) },
  async status(token: string, signal: AbortSignal) { return parseDeveloperStatus(await getData('/developer/status', token, signal)) },
  async check(token: string, barcode: string, signal: AbortSignal) {
    const response = record(await apiRequest('/developer/ecommerce/check', { token, signal, method: 'POST', body: { barcode: barcodeInput(barcode) } }))
    if (response.ok !== true) throw Error('La API no confirmó la comprobación.')
    return parseProbeResult(response.data)
  },
}
