'use client'

import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { subirComprobante } from '@/actions/comprobante'

type Props = {
  pedidoId: string
  comprobanteExistenteUrl: string | null
}

export function ComprobanteUpload({ pedidoId, comprobanteExistenteUrl }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(comprobanteExistenteUrl)
  const [status, setStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null
    if (!file) return
    if (previewUrl && previewUrl !== comprobanteExistenteUrl) URL.revokeObjectURL(previewUrl)
    setSelectedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    setStatus('idle')
    setErrorMsg(null)
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!selectedFile) return
    setStatus('uploading')
    const fd = new FormData()
    fd.append('file', selectedFile)
    const result = await subirComprobante(pedidoId, fd)
    if (result.error) {
      setStatus('error')
      setErrorMsg(result.error)
    } else {
      setStatus('success')
    }
  }

  if (status === 'success') {
    return (
      <div className="flex w-full max-w-sm flex-col items-center gap-4 text-center">
        <p className="text-4xl">✅</p>
        <p className="font-semibold">¡Comprobante recibido!</p>
        <p className="text-muted-foreground text-sm">
          Lo estamos revisando. Te avisaremos por WhatsApp cuando tu pedido esté en camino.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full max-w-sm flex-col gap-4">
      {previewUrl ? (
        <div className="overflow-hidden rounded-xl border">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Comprobante" className="w-full object-contain" />
          {comprobanteExistenteUrl && !selectedFile && (
            <p className="bg-amber-50 px-3 py-2 text-center text-xs text-amber-700">
              Ya tienes un comprobante enviado. Puedes reemplazarlo.
            </p>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="border-border flex h-48 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed"
        >
          <span className="text-3xl">📷</span>
          <span className="text-muted-foreground text-sm">Toca para seleccionar la captura</span>
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
      />

      <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
        {previewUrl ? 'Cambiar imagen' : 'Seleccionar imagen'}
      </Button>

      {status === 'error' && (
        <p className="text-destructive text-sm">
          {errorMsg ?? 'Error al subir. Intenta de nuevo.'}
        </p>
      )}

      <Button type="submit" disabled={!selectedFile || status === 'uploading'}>
        {status === 'uploading' ? 'Subiendo…' : 'Enviar comprobante'}
      </Button>
    </form>
  )
}
