/** Si no se pudo abrir, qué pasó y cómo intentarlo otra vez. */
export function LoadProblem({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  if (!error) return null
  return (
    <div role="alert">
      <p>{error}</p>
      <button type="button" className="btn" onClick={onRetry}>
        Intentar de nuevo
      </button>
    </div>
  )
}
