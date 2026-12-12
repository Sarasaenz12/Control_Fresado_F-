import React, { useState } from 'react'
import { Eye, EyeOff, Lock, Mail, ShieldCheck, CheckCircle2, Disc3, ClipboardCheck, BarChart3 } from 'lucide-react'
import { login, requestReset } from '../services/auth'
import { Alert, Button, Field, Modal } from '../components/ui'
import { Logo } from '../components/domain'
import { DEMO_USER } from '../data/seed'
import { isEmail } from '../domain/email'
import { focusOnMount } from '../components/focus'
import { brand } from '../theme/brand'

export function Login({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [fieldErr, setFieldErr] = useState<{ email?: string; password?: string }>({})
  const [reset, setReset] = useState(false)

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
      onLogin()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid min-h-full lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-brand p-12 text-white lg:flex lg:flex-col">
        <Logo light />
        <div className="my-auto max-w-md">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-[#A99CF8]" />
            Acceso privado del laboratorio
          </p>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">
            Cada disco, cada fresado, <span className="text-[#A99CF8]">verificado.</span>
          </h1>
          <p className="mt-4 text-white/70">{brand.tagline}. Centraliza órdenes, verificaciones, discos y estadísticas en un solo lugar.</p>
          <div className="mt-10 grid grid-cols-3 gap-3">
            {[
              [ClipboardCheck, 'Verificación guiada'],
              [Disc3, 'Trazabilidad por disco'],
              [BarChart3, 'Reportes al instante'],
            ].map(([I, t]: any) => (
              <div key={t} className="rounded-2xl bg-white/[0.07] p-4">
                <I className="mb-3 h-5 w-5 text-[#A99CF8]" />
                <p className="text-sm font-medium">{t}</p>
              </div>
            ))}
          </div>
        </div>
        <svg className="pointer-events-none absolute -bottom-40 -right-40 h-[520px] w-[520px] opacity-[0.08]" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="96" fill="none" stroke="#fff" strokeWidth="2" />
          <circle cx="100" cy="100" r="70" fill="none" stroke="#fff" strokeWidth="2" />
          <circle cx="100" cy="100" r="44" fill="none" stroke="#fff" strokeWidth="2" />
          {[...Array(10)].map((_, i) => (
            <circle key={i} cx={100 + 83 * Math.cos(i * 0.628)} cy={100 + 83 * Math.sin(i * 0.628)} r="7" fill="#fff" />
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
            <div className="flex justify-end">
              <button type="button" onClick={() => setReset(true)} className="text-xs font-semibold text-accent-600 hover:underline">
                ¿Olvidaste tu contraseña?
              </button>
            </div>
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
              Ingresar
            </Button>
          </div>
          <div className="mt-8 rounded-xl border border-dashed border-line p-3 text-xs text-ink-2">
            <p className="font-semibold text-ink">Acceso de demostración</p>
            <p className="mt-1">
              Correo: <code className="font-semibold">{DEMO_USER.email}</code>
              <br />
              Contraseña: <code className="font-semibold">{DEMO_USER.password}</code>
            </p>
            <button
              type="button"
              onClick={() => {
                setEmail(DEMO_USER.email)
                setPassword(DEMO_USER.password)
              }}
              className="mt-2 font-semibold text-accent-600 hover:underline"
            >
              Completar automáticamente
            </button>
          </div>
        </form>
      </div>
      <ResetModal open={reset} onClose={() => setReset(false)} initial={email} />
    </div>
  )
}

function ResetModal({ open, onClose, initial }: { open: boolean; onClose: () => void; initial: string }) {
  const [email, setEmail] = useState(initial)
  const [state, setState] = useState<'idle' | 'loading' | 'sent'>('idle')
  const [err, setErr] = useState('')
  const send = async () => {
    setErr('')
    setState('loading')
    try {
      await requestReset(email)
      setState('sent')
    } catch (e) {
      setErr((e as Error).message)
      setState('idle')
    }
  }
  const close = () => {
    onClose()
    setTimeout(() => setState('idle'), 300)
  }
  return (
    <Modal
      open={open}
      onClose={close}
      title="Recuperar contraseña"
      size="sm"
      footer={
        state === 'sent' ? (
          <Button variant="primary" onClick={close}>
            Entendido
          </Button>
        ) : (
          <>
            <Button onClick={close}>Cancelar</Button>
            <Button variant="primary" loading={state === 'loading'} onClick={send}>
              Enviar enlace
            </Button>
          </>
        )
      }
    >
      {state === 'sent' ? (
        <div className="py-4 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-ok" />
          <p className="mt-3 font-semibold">Revisa tu correo</p>
          <p className="mt-1 text-sm text-ink-2">
            Si <b>{email}</b> corresponde a la cuenta autorizada, recibirás un enlace para restablecer la contraseña.{' '}
            <span className="text-ink-3">(Simulado: no se envía ningún correo.)</span>
          </p>
        </div>
      ) : (
        <>
          <p className="mb-4 text-sm text-ink-2">Te enviaremos un enlace para crear una nueva contraseña.</p>
          <Field label="Correo electrónico" error={err}>
            <input ref={focusOnMount} type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" placeholder="nombre@vantia.lab" />
          </Field>
        </>
      )}
    </Modal>
  )
}
