import { connectApi } from '../services/api/connect'
import { createAccountService } from './services/accountService'

/** Los clientes tienen su propia entrada: nada de aquí sirve para entrar al aplicativo de los trabajadores. */
export const { api, onSessionExpired } = connectApi({ sessionPath: '/api/portal/auth' })
export const accountService = createAccountService(api)
