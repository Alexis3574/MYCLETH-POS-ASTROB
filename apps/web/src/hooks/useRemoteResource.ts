import { useEffect, useState } from 'react'
import { ApiHttpError } from '../services/api'
import { clearAuthSession, getAuthSession } from '../features/auth/auth.session'
import { useAuthSession } from '../features/auth/useAuthSession'

type Status = 'idle' | 'loading' | 'success' | 'forbidden' | 'not-found' | 'error'
interface Result<T> { scopeKey: string; key: string; status: Status; data: T | null; error: string | null }

export function useRemoteResource<T>(
  identity: string, enabled: boolean, load: (token: string, signal: AbortSignal) => Promise<T>, keepPrevious = false,
) {
  const session = useAuthSession()
  const token = session?.accessToken ?? null
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<Result<T> | null>(null)
  const scopeKey = JSON.stringify([identity, token])
  const key = JSON.stringify([identity, token, enabled, revision])

  useEffect(() => {
    if (!enabled || !token) return
    const controller = new AbortController()
    load(token, controller.signal).then((data) => {
      if (!controller.signal.aborted) setResult({ scopeKey, key, status: 'success', data, error: null })
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return
      if (cause instanceof ApiHttpError && cause.status === 401) {
        if (getAuthSession()?.accessToken === token) clearAuthSession()
        return
      }
      const status: Status = cause instanceof ApiHttpError
        ? cause.status === 403 ? 'forbidden' : cause.status === 404 ? 'not-found' : 'error'
        : 'error'
      setResult(previous => ({ scopeKey, key, status, data: keepPrevious && previous?.scopeKey === scopeKey ? previous.data : null, error: cause instanceof Error ? cause.message : 'No se pudo completar la consulta.' }))
    })
    return () => controller.abort()
  }, [key, scopeKey, enabled, token, load, keepPrevious])

  const current: Result<T> = !enabled || !token
    ? { scopeKey, key, status: 'idle', data: null, error: null }
    : result?.key === key ? result : { scopeKey, key, status: 'loading', data: keepPrevious && result?.scopeKey === scopeKey ? result.data : null, error: null }
  return { ...current, refresh: () => setRevision((value) => value + 1) }
}
