import { saveBlob } from '../../services/download'
import { downloadDocument, type OrderDocumentApi } from '../../services/queries/orderDocuments'

/** Guarda el PDF en el equipo con su nombre original. */
export async function saveDocument(d: OrderDocumentApi) {
  saveBlob(await downloadDocument(d.id), d.name)
}
