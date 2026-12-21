// ===== Usuarios: consultas al servidor (`UsersController` del backend, solo Camila) =====
// No hay borrado: un usuario se desactiva. El servidor impide dejar la app sin una administradora activa y cierra las
// sesiones de quien se desactiva o cambia de contraseña.
import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { Role } from '../auth/authService'

export interface UserApi {
  id: string
  email: string
  name: string
  role: Role
  active: boolean
}

export interface NewUserBody {
  email: string
  name: string
  role: Role
  password: string
}

export interface UserPatch {
  id: string
  name?: string
  role?: Role
  active?: boolean
}

export const userKeys = { all: ['users'] as const }

export const fetchUsers = (): Promise<UserApi[]> => api.unwrap<UserApi[]>(api.client.GET('/api/users') as never)

export const createUser = (body: NewUserBody): Promise<UserApi> => api.unwrap<UserApi>(api.client.POST('/api/users', { body } as never) as never)

export const updateUser = ({ id, ...body }: UserPatch): Promise<UserApi> =>
  api.unwrap<UserApi>(api.client.PATCH('/api/users/{id}', { params: { path: { id } }, body } as never) as never)

export const setUserPassword = ({ id, password }: { id: string; password: string }): Promise<void> =>
  api.unwrap<void>(api.client.PUT('/api/users/{id}/password', { params: { path: { id } }, body: { password } } as never) as never)

export const useUsersQuery = () => useQuery({ queryKey: userKeys.all, queryFn: fetchUsers })

/** Nombre de cada usuario por su id (para leer la bitácora); sin la lista, vacío. */
export const userNames = (users: UserApi[] | undefined): Record<string, string> => Object.fromEntries((users ?? []).map((u) => [u.id, u.name]))

/**
 * Los nombres para la bitácora. Usa la misma consulta (y caché) que la pantalla de usuarios; si no se puede leer la
 * lista (p. ej. sin permiso), la bitácora dice «Usuario no disponible» en vez de mostrar un identificador.
 */
export function useUserNames() {
  const { data } = useUsersQuery()
  return useMemo(() => userNames(data), [data])
}

function useUsersMutation<V, R>(mutationFn: (v: V) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => client.invalidateQueries({ queryKey: userKeys.all }) })
}

export const useCreateUser = () => useUsersMutation(createUser)
export const useUpdateUser = () => useUsersMutation(updateUser)
/** La contraseña no cambia la lista: no invalida nada. */
export const useSetUserPassword = () => useMutation({ mutationFn: setUserPassword })
