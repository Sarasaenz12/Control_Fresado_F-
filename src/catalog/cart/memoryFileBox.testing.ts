// Solo para las pruebas: los archivos en memoria, porque ahí no hay base de datos del navegador.
import type { CaseFile, FileBox } from './cartStorage'

export function memoryFileBox(items: CaseFile[] = []): FileBox & { items: CaseFile[] } {
  const box = {
    items,
    load: async () => [...box.items],
    save: async (item: CaseFile) => void box.items.push(item),
    remove: async (id: string) => void (box.items = box.items.filter((i) => i.id !== id)),
    clear: async () => void (box.items = []),
  }
  return box
}
