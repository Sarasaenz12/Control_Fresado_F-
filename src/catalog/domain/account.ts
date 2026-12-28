// ===== Cuenta de un cliente del catálogo (puro) =====
// Decidido por Sara (28-dic-2026): se pregunta «¿Eres odontólogo?»; al doctor se le exige el ReTHUS. Nombre, correo,
// contraseña, celular, dirección y aceptar la política son obligatorios.

export type ClientType = 'DOCTOR' | 'DENTAL_TECHNICIAN'
export const CLIENT_TYPE_LABEL: Record<ClientType, string> = { DOCTOR: 'Odontólogo', DENTAL_TECHNICIAN: 'Técnico dental' }

/** Lo que el servidor cuenta de quien entró. */
export interface ClientProfile {
  email: string
  emailVerified: boolean
  name: string
  type: ClientType
  rethus: string | null
  address: string | null
  phone: string | null
}

export interface ProfileDraft {
  name: string
  phone: string
  address: string
}

export interface RegistrationDraft extends ProfileDraft {
  type: ClientType
  rethus: string
  email: string
  password: string
  acceptsDataPolicy: boolean
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>

const MIN_RETHUS_DIGITS = 7
const MIN_PHONE_DIGITS = 7
export const MIN_PASSWORD = 10
/** Lo máximo que el servidor distingue. */
const MAX_PASSWORD = 72

export const onlyDigits = (text: string) => text.replace(/\D/g, '')

export const newRegistration = (type: ClientType): RegistrationDraft => ({
  type,
  rethus: '',
  name: '',
  email: '',
  phone: '',
  address: '',
  password: '',
  acceptsDataPolicy: false,
})

export const toProfileDraft = (p: ClientProfile): ProfileDraft => ({ name: p.name, phone: p.phone ?? '', address: p.address ?? '' })

/** Deja solo los campos con problema. */
const found = <T>(errors: FieldErrors<T>) => Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as FieldErrors<T>

export const emailError = (email: string) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? undefined : 'Escribe un correo válido.')

export function passwordError(password: string) {
  if (password.length < MIN_PASSWORD) return `Usa al menos ${MIN_PASSWORD} caracteres.`
  return password.length > MAX_PASSWORD ? `Usa máximo ${MAX_PASSWORD} caracteres.` : undefined
}

function rethusError({ type, rethus }: RegistrationDraft) {
  if (type !== 'DOCTOR') return undefined
  if (!rethus) return 'Escribe tu número de ReTHUS para continuar.'
  return rethus.length < MIN_RETHUS_DIGITS ? `El número debe tener al menos ${MIN_RETHUS_DIGITS} dígitos.` : undefined
}

export const profileErrors = (d: ProfileDraft): FieldErrors<ProfileDraft> =>
  found<ProfileDraft>({
    name: d.name.trim() ? undefined : 'Escribe tu nombre.',
    address: d.address.trim() ? undefined : 'Escribe tu dirección.',
    phone: onlyDigits(d.phone).length >= MIN_PHONE_DIGITS ? undefined : 'Escribe tu celular.',
  })

export const registrationErrors = (d: RegistrationDraft): FieldErrors<RegistrationDraft> =>
  found<RegistrationDraft>({
    ...profileErrors(d),
    rethus: rethusError(d),
    email: emailError(d.email),
    password: passwordError(d.password),
    acceptsDataPolicy: d.acceptsDataPolicy ? undefined : 'Para crear la cuenta debes aceptar la política de datos.',
  })

export const profileBody = (d: ProfileDraft) => ({ name: d.name.trim(), phone: d.phone.trim(), address: d.address.trim() })

export const registrationBody = (d: RegistrationDraft) => ({
  ...profileBody(d),
  type: d.type,
  rethus: d.type === 'DOCTOR' ? d.rethus : null,
  email: d.email.trim().toLowerCase(),
  password: d.password,
  acceptsDataPolicy: true as const,
})
