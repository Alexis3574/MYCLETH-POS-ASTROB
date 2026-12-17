import { forgetRuntime } from '../company/runtime.cache'
import { parseAuthUser,parseLoginData,parseStoredSession } from './auth.logic'
import type {
  AuthUser,
  LoginData,
} from './auth.types'

export interface AuthSession {
  accessToken: string
  user: AuthUser
  expiresAt: number
}

const STORAGE_KEY = 'posmycleth.auth.session.v1'
const MAX_TIMEOUT = 2_147_483_647

const listeners = new Set<() => void>()

function removeStoredSession() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // El almacenamiento puede estar deshabilitado.
  }
}

function readStoredSession(): AuthSession | null {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)

    if (!raw) {
      return null
    }

    return parseStoredSession(JSON.parse(raw))
  } catch {
    removeStoredSession()
    return null
  }
}

let session: AuthSession | null = readStoredSession()

let expirationTimer: ReturnType<typeof setTimeout> | null =
  null

function notifyListeners() {
  for (const listener of listeners) {
    listener()
  }
}

function persistSession() {
  if (typeof window === 'undefined') {
    return
  }

  try {
    if (session) {
      window.sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(session),
      )
    } else {
      removeStoredSession()
    }
  } catch {
    // La sesión continúa funcionando en memoria.
  }
}

function scheduleExpiration() {
  if (expirationTimer !== null) {
    clearTimeout(expirationTimer)
    expirationTimer = null
  }

  if (!session) {
    return
  }

  const remaining = session.expiresAt - Date.now()

  if (remaining <= 0) {
    clearAuthSession()
    return
  }

  expirationTimer = setTimeout(() => {
    if (session && session.expiresAt <= Date.now()) {
      clearAuthSession()
    } else {
      scheduleExpiration()
    }
  }, Math.min(remaining, MAX_TIMEOUT))
}

export function getAuthSession(): AuthSession | null {
  if (session && session.expiresAt <= Date.now()) {
    return null
  }

  return session
}

export function subscribeAuthSession(
  listener: () => void,
): () => void {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

export function setAuthSession(input: LoginData): void {
  let data: LoginData
  try { data=parseLoginData(input) } catch(error) { clearAuthSession(); throw error }
  const expiresIn = Number(data.expires_in)

  if (
    !Number.isFinite(expiresIn) ||
    expiresIn <= 0 ||
    !data.access_token
  ) {
    clearAuthSession()
    return
  }

  session = {
    accessToken: data.access_token,
    user: data.usuario,
    expiresAt: Date.now() + expiresIn * 1000,
  }

  persistSession()
  scheduleExpiration()
  notifyListeners()
}

export function updateAuthSessionUser(user: AuthUser): void {
  const current = getAuthSession()

  if (!current) {
    return
  }

  if(user.id!==current.user.id||user.empresa.id!==current.user.empresa.id){clearAuthSession();throw Error("La identidad recibida no coincide con la sesión.")}
  let validUser: AuthUser
  try { validUser=parseAuthUser(user) } catch(error) { clearAuthSession(); throw error }
  session = {
    ...current,
    user: validUser,
  }

  persistSession()
  notifyListeners()
}

export function clearAuthSession(): void {
  if (expirationTimer !== null) {
    clearTimeout(expirationTimer)
    expirationTimer = null
  }

  if(session)forgetRuntime(session.accessToken)
  session = null

  if (typeof window !== 'undefined') {
    removeStoredSession()
  }

  notifyListeners()
}

scheduleExpiration()
