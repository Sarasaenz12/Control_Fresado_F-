import type { ReactNode } from 'react'
import type { ClientProfile } from '../../domain/account'
import { TO_ACCOUNT } from '../../router'
import { OrderFrame } from '../order/OrderFrame'
import { ResendConfirmation } from '../ResendConfirmation'

/** Sus pedidos y sus pagos se ven con el correo confirmado: así se sabe que son suyos. */
export function ConfirmedOnly({ profile, eyebrow, children }: { profile: ClientProfile; eyebrow: string; children: ReactNode }) {
  if (profile.emailVerified) return children
  return (
    <OrderFrame eyebrow={eyebrow} title="Primero confirma tu correo" lead="Así sabemos que los pedidos son tuyos." back={TO_ACCOUNT}>
      <ResendConfirmation email={profile.email} />
    </OrderFrame>
  )
}
