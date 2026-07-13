'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { PIN_AUTH_PATH } from '@/lib/constants'
import { Logo } from '@/components/shared/Logo'

interface PinLoginFormProps {
  redirectTo: string
}

export function PinLoginForm({ redirectTo }: PinLoginFormProps) {
  const router = useRouter()
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const res = await fetch(PIN_AUTH_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    })

    setLoading(false)

    if (res.ok) {
      router.push(redirectTo)
    } else {
      const data: unknown = await res.json().catch(() => ({}))
      const message =
        typeof data === 'object' && data !== null && 'error' in data
          ? String((data as { error: unknown }).error)
          : 'Error al verificar PIN'
      setError(message)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full max-w-sm flex-col gap-4 p-6">
      <div className="mb-2 flex justify-center">
        <Logo size={72} />
      </div>
      <h1 className="text-center text-xl font-semibold">Acceso al Dashboard</h1>
      <input
        type="password"
        value={pin}
        onChange={(e) => setPin(e.target.value)}
        placeholder="Ingresa el PIN"
        className="bg-background rounded-md border px-3 py-2 text-center text-lg tracking-widest"
        autoFocus
        required
      />
      {error && <p className="text-destructive text-center text-sm">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="bg-primary text-primary-foreground cursor-pointer rounded-md px-4 py-2 disabled:opacity-50"
      >
        {loading ? 'Verificando…' : 'Entrar'}
      </button>
    </form>
  )
}
