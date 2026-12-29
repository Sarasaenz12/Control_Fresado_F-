import React, { useState } from 'react'
import { Eye, EyeOff, Lock, Mail, ShieldCheck, Disc3, ClipboardCheck, BarChart3 } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { ApiError } from '../services/api'
import { Alert, Button, Field } from '../components/ui'
import { Logo } from '../components/domain'
import { isEmail } from '../domain/email'
import { brand } from '../theme/brand'

export function Login() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [fieldErr, setFieldErr] = useState<{ email?: string; password?: string }>({})

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const fe: typeof fieldErr = {}
    if (!email.trim()) fe.email = 'Escribe tu correo electrónico.'
    else if (!isEmail(email)) fe.email = 'El formato del correo no es válido.'
    if (!password) fe.password = 'Escribe tu contraseña.'
    setFieldErr(fe)
    setError('')
    if (Object.keys(fe).length) return
    setLoading(true)
    try {
      await login(email, password)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo iniciar sesión. Intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid min-h-full lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden border-r border-line bg-surface p-12 text-white lg:flex lg:flex-col">
        <Logo light />
        <div className="my-auto max-w-md">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-brand" />
            Acceso privado del laboratorio
          </p>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">
            Cada disco, cada fresado, <span className="text-brand">verificado.</span>
          </h1>
          <p className="mt-4 text-white/70">{brand.tagline}. Centraliza órdenes, verificaciones, discos y estadísticas en un solo lugar.</p>
          <div className="mt-10 grid grid-cols-3 gap-3">
            {[
              [ClipboardCheck, 'Verificación guiada'],
              [Disc3, 'Trazabilidad por disco'],
              [BarChart3, 'Reportes al instante'],
            ].map(([I, t]: any) => (
              <div key={t} className="rounded-2xl bg-white/[0.07] p-4">
                <I className="mb-3 h-5 w-5 text-brand" />
                <p className="text-sm font-medium">{t}</p>
              </div>
            ))}
          </div>
        </div>
        <svg className="pointer-events-none absolute -bottom-40 -right-40 h-[520px] w-[520px] opacity-[0.07]" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="96" fill="none" stroke="rgb(var(--brand))" strokeWidth="2" />
          <circle cx="100" cy="100" r="70" fill="none" stroke="rgb(var(--brand))" strokeWidth="2" />
          <circle cx="100" cy="100" r="44" fill="none" stroke="rgb(var(--brand))" strokeWidth="2" />
          {[...Array(10)].map((_, i) => (
            <circle key={i} cx={100 + 83 * Math.cos(i * 0.628)} cy={100 + 83 * Math.sin(i * 0.628)} r="7" fill="rgb(var(--brand))" />
          ))}
        </svg>
      </div>

      <div className="flex items-center justify-center px-5 py-10">
        <form onSubmit={submit} noValidate className="w-full max-w-sm anim-in">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h2 className="text-2xl font-semibold tracking-tight">Iniciar sesión</h2>
          <p className="mt-1 text-sm text-ink-2">Ingresa con tu cuenta autorizada de VANTIA.</p>
          <div className="mt-7 space-y-4">
            {error && (
              <Alert tone="bad" title="No pudimos iniciar sesión">
                {error}
              </Alert>
            )}
            <Field label="Correo electrónico" error={fieldErr.email}>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
                <input
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input h-12 pl-10"
                  placeholder="nombre@vantia.lab"
                />
              </div>
            </Field>
            <Field label="Contraseña" error={fieldErr.password}>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
                <input
                  type={show ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input h-12 pl-10 pr-11"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-ink-3 hover:text-ink"
                >
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>
            <p className="text-xs text-ink-3">¿Olvidaste tu contraseña? Pide a Camila que la restablezca desde Usuarios.</p>
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
              Ingresar
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
