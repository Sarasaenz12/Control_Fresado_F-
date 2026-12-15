import { useMemo } from 'react'
import { useApp } from '../../store/store'
import { stockByReference } from '../../domain/inventory'

export const useStockMap = () => {
  const { s } = useApp()
  return useMemo(() => stockByReference(s), [s])
}
