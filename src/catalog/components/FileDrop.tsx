import { useState } from 'react'
import { CASE_ACCEPT } from '../domain/caseFiles'

interface FileDropProps {
  /** Por qué alguno no sirve. */
  rejected: string[]
  disabled?: boolean
  onFiles: (files: File[]) => void
  /** Si no se dicen, son los archivos del caso. */
  title?: string
  hint?: string
  accept?: string
  multiple?: boolean
}

/** Donde se sueltan o se eligen archivos. */
export function FileDrop({
  rejected,
  disabled,
  onFiles,
  title = 'Elegir archivos',
  hint = 'STL, PLY, OBJ, ZIP, PDF o fotos · hasta 100 MB cada uno',
  accept = CASE_ACCEPT,
  multiple = true,
}: FileDropProps) {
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
        <strong>{title}</strong>
        <span>{hint}</span>
        <input
          type="file"
          multiple={multiple}
          disabled={disabled}
          accept={accept}
          aria-label={title}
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
