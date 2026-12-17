import { parseAuthUser,parseLoginData } from './auth.logic'
import { apiRequest } from '../../services/api'

import type {
  AuthUser,
  LoginCredentials,
  LoginData,
  LoginResponse,
  MeResponse,
} from './auth.types'

export const authService = {
  async login(
    credentials: LoginCredentials,
  ): Promise<LoginData> {
    const response = await apiRequest<LoginResponse>(
      '/auth/login',
      {
        method: 'POST',
        body: credentials,
      },
    )

    if(response.ok!==true)throw Error("La API no confirmó el inicio de sesión.")
    return parseLoginData(response.data,credentials.empresa_id)
  },

  async getMe(
    token: string,
  ): Promise<AuthUser> {
    const response = await apiRequest<MeResponse>(
      '/auth/me',
      { token },
    )

    if(response.ok!==true)throw Error("La API no confirmó la sesión.")
    return parseAuthUser(response.data)
  },
}
