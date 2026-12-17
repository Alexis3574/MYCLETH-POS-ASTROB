export type HttpMethod =
  | 'GET'
  | 'POST'
  | 'PUT'
  | 'PATCH'
  | 'DELETE'

export interface ApiRequestOptions {
  method?: HttpMethod
  body?: unknown
  token?: string
  signal?: AbortSignal
  idempotencyKey?: string
}

export class ApiHttpError extends Error {
  readonly status: number
  readonly payload: unknown
  constructor(
    status: number,
    message: string,
    payload: unknown,
  ) {
    super(message)
    this.name = 'ApiHttpError'
    this.status = status
    this.payload = payload
  }
}

function getErrorMessage(
  payload: unknown,
  fallback: string,
): string {
  if (
    payload !== null &&
    typeof payload === 'object' &&
    'message' in payload &&
    typeof payload.message === 'string'
  ) {
    return payload.message
  }

  return fallback
}

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || '/api/v1'
).replace(/\/+$/, '')

async function request(
  path: `/${string}`,
  options: ApiRequestOptions,
  accept: string,
): Promise<Response> {
  const { method = 'GET', body, token, signal, idempotencyKey } = options
  if (idempotencyKey !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) throw new Error('Clave de operación no válida.')

  return fetch(
    `${API_BASE_URL}${path}`,
    {
      method,
      signal,
      headers: {
        Accept: accept,
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
        ...(body !== undefined
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...(token
          ? { Authorization: `Bearer ${token}` }
          : {}),
      },
      ...(body !== undefined
        ? { body: JSON.stringify(body) }
        : {}),
    },
  )

}

export async function apiRequest<T>(
  path: `/${string}`,
  options: ApiRequestOptions = {},
): Promise<T> {
  const response = await request(path, options, 'application/json')
  const payload: unknown =
    await response.json().catch(() => null)

  if (!response.ok) {
    throw new ApiHttpError(
      response.status,
      getErrorMessage(payload, response.statusText),
      payload,
    )
  }

  return payload as T
}

// Exportaciones autenticadas: el resto de clientes conserva su contrato JSON.
export async function apiRequestBlob(
  path: `/${string}`,
  options: Pick<ApiRequestOptions, 'token' | 'signal'> = {},
): Promise<Blob> {
  const response = await request(path, options, 'text/csv')
  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null)
    throw new ApiHttpError(response.status, getErrorMessage(payload, response.statusText), payload)
  }
  if (response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'text/csv') {
    throw new Error('El servidor no devolvió un CSV válido. No se descargó ningún archivo.')
  }
  const blob = await response.blob()
  if (!blob.size) throw new Error('El archivo CSV recibido está vacío.')
  return blob
}
