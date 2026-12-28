import { API_URL, connectApi } from '../services/api/connect'
import { createAccountService } from './services/accountService'
import { createProductsService } from './services/productsService'

/** Los clientes tienen su propia entrada: nada de aquí sirve para entrar al aplicativo de los trabajadores. */
export const { api, onSessionExpired } = connectApi({ sessionPath: '/api/portal/auth' })
export const accountService = createAccountService(api)
export const productsService = createProductsService(api, API_URL)
