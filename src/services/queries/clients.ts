// ===== Clientes: consultas al servidor (`ClientsController` del backend, solo ADMIN) =====
// El cuerpo de respuesta aún no está en el OpenAPI: el tipo `ClientApi` refleja `ClientRecord` del backend.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { ClientApi, ClientBody } from '../../domain/clientsApi'

const clientsKey = ['clients'] as const

export const fetchClients = (): Promise<ClientApi[]> => api.unwrap<ClientApi[]>(api.client.GET('/api/clients') as never)

export const createClient = (body: ClientBody): Promise<ClientApi> => api.unwrap<ClientApi>(api.client.POST('/api/clients', { body } as never) as never)

export const updateClient = (id: string, body: Partial<ClientBody> & { active?: boolean }): Promise<ClientApi> =>
  api.unwrap<ClientApi>(api.client.PATCH('/api/clients/{id}', { params: { path: { id } }, body } as never) as never)

export const useClientsQuery = () => useQuery({ queryKey: clientsKey, queryFn: fetchClients })

/** Agrega (sin `id`) o edita un cliente. Espera a que la lista se vuelva a leer: quien lo eligió ya lo encuentra en ella. */
export function useSaveClient() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, active, ...body }: ClientBody & { id?: string; active?: boolean }) =>
      id ? updateClient(id, { ...body, ...(active !== undefined && { active }) }) : createClient(body),
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: clientsKey }), client.invalidateQueries({ queryKey: ['audit'] })]),
  })
}
