import { useState } from 'react'
import { toApiError } from '../../../services/api/errors'
import { FileDrop } from '../../components/FileDrop'
import { checkFiles } from '../../domain/caseFiles'
import { fileLabel, type MyOrder } from '../../domain/myOrders'
import type { OrdersService } from '../../services/ordersService'

/** Los archivos de la orden, y subir los que faltaron. Suben apenas se eligen, uno por uno. */
export function OrderFiles({ order, service, onChange }: { order: MyOrder; service: OrdersService; onChange: () => void }) {
  const [problems, setProblems] = useState<string[]>([])
  const [progress, setProgress] = useState<string | null>(null)
  const upload = async (chosen: File[]) => {
    const { accepted, rejected } = checkFiles(chosen, order.files.length)
    const failed = [...rejected]
    setProblems(failed)
    for (const [i, file] of accepted.entries()) {
      const label = `Subiendo ${i + 1} de ${accepted.length}`
      setProgress(label)
      try {
        await service.addFile(order.id, file, (percent) => setProgress(`${label} · ${percent} %`))
      } catch (cause) {
        failed.push(`«${file.name}» no subió. ${toApiError(cause).message}`)
      }
    }
    setProblems(failed)
    setProgress(null)
    if (accepted.length > 0) onChange()
  }
  // De una cancelada solo queda ver lo que había.
  if (order.cancellation && order.files.length === 0) return null
  return (
    <section className="box" aria-labelledby="files">
      <h2 id="files">Archivos</h2>
      {order.files.length > 0 ? (
        <ul className="bullets" aria-label="Archivos de tu orden">
          {order.files.map((file) => (
            <li key={file.id}>{fileLabel(file)}</li>
          ))}
        </ul>
      ) : (
        <p className="help">Todavía no has subido archivos.</p>
      )}
      {!order.cancellation && (
        <div className="add-files">
          <p className="help">¿Te faltó alguno? Súbelo aquí.</p>
          <FileDrop rejected={problems} disabled={progress !== null} onFiles={(files) => void upload(files)} />
          <p className="uploading" role="status">
            {progress}
          </p>
        </div>
      )}
    </section>
  )
}
