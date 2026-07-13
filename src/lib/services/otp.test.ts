import { vi, describe, it, expect, beforeEach } from 'vitest'
import { createHmac } from 'crypto'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/env/server', () => ({
  serverEnv: { WA_SESSION_SECRET: 'test-secret' },
}))
vi.mock('@/lib/db/otp', () => ({
  crearCodigo: vi.fn(),
  eliminarCodigo: vi.fn(),
  getCodigoVigente: vi.fn(),
  marcarUsado: vi.fn(),
  incrementarIntentos: vi.fn(),
  contarSolicitudesRecientes: vi.fn(),
}))
vi.mock('@/lib/whatsapp', () => ({
  sendWhatsApp: vi.fn(),
  sendWhatsAppContent: vi.fn(),
}))
vi.mock('@/lib/mensajes', () => ({
  getMensaje: vi.fn().mockResolvedValue('Tu código es {codigo}'),
  renderMensaje: vi.fn((t: string, v: Record<string, string>) => t.replace('{codigo}', v.codigo)),
}))
vi.mock('@/lib/observability/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}))

import { generarYEnviarCodigo, verificarCodigo } from './otp'
import {
  crearCodigo,
  eliminarCodigo,
  getCodigoVigente,
  marcarUsado,
  incrementarIntentos,
  contarSolicitudesRecientes,
} from '@/lib/db/otp'
import { sendWhatsApp } from '@/lib/whatsapp'
import type { Database } from '@/types/database'

type OtpRow = Database['public']['Tables']['otp_codigos']['Row']

const TELEFONO = '+51999888777'

// Mismo HMAC que hashCodigo() en otp.ts (secret mockeado arriba)
function hashDeTest(codigo: string): string {
  return createHmac('sha256', 'test-secret').update(codigo).digest('hex')
}

function otpRowBase(overrides: Partial<OtpRow> = {}): OtpRow {
  return {
    id: 'otp-1',
    telefono: TELEFONO,
    cliente_id: 'cliente-1',
    codigo_hash: hashDeTest('123456'),
    expira_at: new Date(Date.now() + 7 * 60 * 1000).toISOString(),
    intentos: 0,
    usado_at: null,
    created_at: new Date().toISOString(),
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('generarYEnviarCodigo', () => {
  function mockConteos(en60s: number, en15min: number, enDia: number) {
    vi.mocked(contarSolicitudesRecientes)
      .mockResolvedValueOnce({ data: en60s, error: null })
      .mockResolvedValueOnce({ data: en15min, error: null })
      .mockResolvedValueOnce({ data: enDia, error: null })
  }

  it('persiste el código hasheado (nunca en claro) y lo envía por WhatsApp', async () => {
    vi.mocked(crearCodigo).mockResolvedValue({ data: otpRowBase(), error: null })
    mockConteos(1, 1, 1)
    vi.mocked(sendWhatsApp).mockResolvedValue({ data: { sid: 'SM123' }, error: null })

    const { error } = await generarYEnviarCodigo(TELEFONO, 'cliente-1')

    expect(error).toBeNull()
    const guardado = vi.mocked(crearCodigo).mock.calls[0][0]
    expect(guardado.codigoHash).toMatch(/^[0-9a-f]{64}$/) // SHA-256 hex, no el código
    const enviado = vi.mocked(sendWhatsApp).mock.calls[0][1]
    expect(enviado).toMatch(/\d{6}/) // el mensaje sí lleva el código en claro
    expect(hashDeTest(enviado.match(/\d{6}/)![0])).toBe(guardado.codigoHash)
  })

  it('bloquea por cooldown de 60s y elimina el código insertado', async () => {
    vi.mocked(crearCodigo).mockResolvedValue({ data: otpRowBase(), error: null })
    mockConteos(2, 2, 2)

    const { error } = await generarYEnviarCodigo(TELEFONO)

    expect(error).toMatch(/esperar/)
    expect(eliminarCodigo).toHaveBeenCalledWith('otp-1')
    expect(sendWhatsApp).not.toHaveBeenCalled()
  })

  it('bloquea al superar el límite diario', async () => {
    vi.mocked(crearCodigo).mockResolvedValue({ data: otpRowBase(), error: null })
    mockConteos(1, 3, 9)

    const { error } = await generarYEnviarCodigo(TELEFONO)

    expect(error).toMatch(/límite diario/)
    expect(eliminarCodigo).toHaveBeenCalledWith('otp-1')
  })
})

describe('verificarCodigo', () => {
  it('acepta el código correcto y lo marca usado', async () => {
    vi.mocked(getCodigoVigente).mockResolvedValue({ data: otpRowBase(), error: null })
    vi.mocked(marcarUsado).mockResolvedValue({ data: true, error: null })

    const { ok, clienteId } = await verificarCodigo(TELEFONO, '123456')

    expect(ok).toBe(true)
    expect(clienteId).toBe('cliente-1')
    expect(marcarUsado).toHaveBeenCalledWith('otp-1')
  })

  it('rechaza código incorrecto e incrementa intentos', async () => {
    vi.mocked(getCodigoVigente).mockResolvedValue({ data: otpRowBase(), error: null })
    vi.mocked(incrementarIntentos).mockResolvedValue({ data: 1, error: null })

    const { ok, error } = await verificarCodigo(TELEFONO, '000000')

    expect(ok).toBe(false)
    expect(error).toBe('Código incorrecto.')
    expect(incrementarIntentos).toHaveBeenCalledWith('otp-1')
    expect(marcarUsado).not.toHaveBeenCalled()
  })

  it('rechaza cuando no hay código vigente', async () => {
    vi.mocked(getCodigoVigente).mockResolvedValue({ data: null, error: null })

    const { ok, error } = await verificarCodigo(TELEFONO, '123456')

    expect(ok).toBe(false)
    expect(error).toMatch(/incorrecto o expirado/)
  })

  it('bloquea el código tras 5 intentos fallidos aunque llegue el correcto', async () => {
    vi.mocked(getCodigoVigente).mockResolvedValue({
      data: otpRowBase({ intentos: 5 }),
      error: null,
    })

    const { ok, error } = await verificarCodigo(TELEFONO, '123456')

    expect(ok).toBe(false)
    expect(error).toMatch(/bloqueado/i)
    expect(marcarUsado).not.toHaveBeenCalled()
  })

  it('rechaza si otra solicitud concurrente ya reclamó el código (CAS)', async () => {
    vi.mocked(getCodigoVigente).mockResolvedValue({ data: otpRowBase(), error: null })
    vi.mocked(marcarUsado).mockResolvedValue({ data: false, error: null })

    const { ok, error } = await verificarCodigo(TELEFONO, '123456')

    expect(ok).toBe(false)
    expect(error).toBe('Código ya utilizado.')
  })
})
