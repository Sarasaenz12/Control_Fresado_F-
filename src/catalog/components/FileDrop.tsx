import { useState } from 'react'
import { CASE_ACCEPT } from '../domain/caseFiles'

/** Donde se sueltan o se eligen los archivos del caso. `rejected` dice por qué alguno no sirve. */
export function FileDrop({ rejected, disabled, onFiles }: { rejected: string[]; disabled?: boolean; onFiles: (files: File[]) => void }) {
  const [over, setOver] = useState(false)
  const take = (list: FileList | null) => {
    if (!disabled && list?.length) onFiles([...list])
  }
  return (
    <>
      <label
        className={over ? 'drop over' : 'drop'}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          take(e.dataTransfer.files)
        }}
      >
        <strong>Elegir archivos</strong>
        <span>STL, PLY, OBJ, ZIP, PDF o fotos · hasta 100 MB cada uno</span>
        <input
          type="file"
          multiple
          disabled={disabled}
          accept={CASE_ACCEPT}
          aria-label="Elegir archivos"
          onChange={(e) => {
            take(e.target.files)
            // Para poder elegir otra vez el mismo archivo después de quitarlo.
            e.target.value = ''
          }}
        />
      </label>
      {rejected.map((reason) => (
        <p key={reason} className="err" role="alert">
          {reason}
        </p>
      ))}
    </>
  )
}
