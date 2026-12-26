import { Badge } from '../ui'
import { PAYMENT_LABEL, type PaymentStatusApi } from '../../domain/orderListApi'

const TONE = { PENDING: 'mute', PARTIAL: 'warn', PAID: 'ok' } as const

export const PaymentBadge = ({ status }: { status: PaymentStatusApi }) => <Badge tone={TONE[status]}>{PAYMENT_LABEL[status]}</Badge>
