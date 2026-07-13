import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/env/server', () => ({
  serverEnv: { TWILIO_ACCOUNT_SID: 'ACtest', TWILIO_AUTH_TOKEN: 'token-test' },
}))
vi.mock('@/lib/env/public', () => ({
  publicEnv: { NEXT_PUBLIC_APP_URL: 'https://app.test' },
}))
vi.mock('@/lib/db/pedidos', () => ({
  getPedidoEsperandoPago: vi.fn(),
}))
vi.mock('@/lib/services/comprobantes', () => ({
  COMPROBANTE_MAX_SIZE: 5 * 1024 * 1024,
  COMPROBANTE_ALLOWED_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
  procesarComprobante: vi.fn(),
}))
vi.mock('@/lib/mensajes', () => ({
  getMensaje: vi.fn(async (clave: string) =>
    clave === 'msg_wa_comprobante_recibido' ? 'Recibido {nombre} #{pedido}' : 'Error {link}'
  ),
  renderMensaje: vi.fn((template: string, vars: Record<string, string>) =>
    template.replace(/\{(\w+)\}/g, (orig, k: string) => (k in vars ? vars[k] : orig))
  ),
}))
vi.mock('@/lib/observability/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}))

import { manejarComprobanteEntrante } from './comprobante-whatsapp'
import { getPedidoEsperandoPago } from '@/lib/db/pedidos'
import { procesarComprobante } from '@/lib/services/comprobantes'

const TELEFONO = '+51999888777'
const PEDIDO_ID = 'a1b2c3d4-0000-0000-0000-000000000000'
const MEDIA_URL = `https://api.twilio.com/2010-04-01/Accounts/ACtest/Messages/MM1/Media/ME1`

function paramsConMedia(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    NumMedia: '1',
    MediaUrl0: MEDIA_URL,
    MediaContentType0: 'image/jpeg',
    ...overrides,
  }
}

const fetchMock = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('fetch', fetchMock)
  vi.mocked(getPedidoEsperandoPago).mockResolvedValue({
    data: { id: PEDIDO_ID, cliente_nombre: 'María' },
    error: null,
  })
  vi.mocked(procesarComprobante).mockResolvedValue({ data: { path: PEDIDO_ID }, error: null })
  fetchMock.mockResolvedValue({
    ok: true,
    arrayBuffer: async () => new ArrayBuffer(1024),
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('manejarComprobanteEntrante', () => {
  it('retorna null si el mensaje no trae media', async () => {
    const res = await manejarComprobanteEntrante(TELEFONO, { NumMedia: '0' })
    expect(res).toBeNull()
    expect(getPedidoEsperandoPago).not.toHaveBeenCalled()
  })

  it('retorna null si el teléfono no tiene pedido esperando pago', async () => {
    vi.mocked(getPedidoEsperandoPago).mockResolvedValue({ data: null, error: null })
    const res = await manejarComprobanteEntrante(TELEFONO, paramsConMedia())
    expect(res).toBeNull()
    expect(procesarComprobante).not.toHaveBeenCalled()
  })

  it('responde el mensaje de error si el tipo de media no es imagen soportada', async () => {
    const res = await manejarComprobanteEntrante(
      TELEFONO,
      paramsConMedia({ MediaContentType0: 'application/pdf' })
    )
    expect(res).toBe(`Error https://app.test/pedido/${PEDIDO_ID}/comprobante`)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rechaza URLs de media que no sean https de api.twilio.com (SSRF)', async () => {
    const res = await manejarComprobanteEntrante(
      TELEFONO,
      paramsConMedia({ MediaUrl0: 'https://evil.example.com/media' })
    )
    expect(res).toMatch(/^Error /)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('responde el mensaje de error si la descarga falla', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 })
    const res = await manejarComprobanteEntrante(TELEFONO, paramsConMedia())
    expect(res).toMatch(/^Error /)
    expect(procesarComprobante).not.toHaveBeenCalled()
  })

  it('responde el mensaje de error si la imagen supera el tamaño máximo', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(6 * 1024 * 1024),
    })
    const res = await manejarComprobanteEntrante(TELEFONO, paramsConMedia())
    expect(res).toMatch(/^Error /)
    expect(procesarComprobante).not.toHaveBeenCalled()
  })

  it('responde el mensaje de error si el procesamiento falla', async () => {
    vi.mocked(procesarComprobante).mockResolvedValue({
      data: null,
      error: 'La imagen no es válida',
    })
    const res = await manejarComprobanteEntrante(TELEFONO, paramsConMedia())
    expect(res).toMatch(/^Error /)
  })

  it('camino feliz: descarga con basic auth, procesa y confirma con nombre y pedido corto', async () => {
    const res = await manejarComprobanteEntrante(TELEFONO, paramsConMedia())

    expect(res).toBe('Recibido María #A1B2C3D4')
    expect(procesarComprobante).toHaveBeenCalledWith(PEDIDO_ID, expect.any(Buffer))

    // GET con auth + DELETE best-effort del media en Twilio
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const [getUrl, getInit] = fetchMock.mock.calls[0]
    expect(String(getUrl)).toBe(MEDIA_URL)
    expect(getInit.headers.Authorization).toMatch(/^Basic /)
    const [, deleteInit] = fetchMock.mock.calls[1]
    expect(deleteInit.method).toBe('DELETE')
  })

  it('el fallo del DELETE del media no rompe la confirmación', async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: true, arrayBuffer: async () => new ArrayBuffer(1024) })
      .mockRejectedValueOnce(new Error('network'))
    const res = await manejarComprobanteEntrante(TELEFONO, paramsConMedia())
    expect(res).toBe('Recibido María #A1B2C3D4')
  })
})
