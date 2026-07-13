/**
 * Tipos del módulo de billing — provider-agnostic.
 *
 * Sirven como contrato entre la app y cualquier proveedor de pagos (Culqi, Niubiz,
 * Stripe, Mercado Pago). Implementar `PaymentProvider` por cada proveedor en
 * `providers/<nombre>.ts` cuando se active el módulo "Pagos Perú".
 *
 * Sin implementación todavía — ver `README.md` y la skill `billing-peru`.
 */

export type PaymentStatus =
  | 'pending'
  | 'processing'
  | 'succeeded'
  | 'failed'
  | 'refunded'
  | 'canceled'

/** Moneda ISO 4217 — añadir más según se necesite */
export type Currency = 'PEN' | 'USD'

export interface PaymentIntent {
  /** ID interno de la app (no del proveedor) */
  id: string
  /** Monto en la unidad menor de la moneda (céntimos para PEN/USD) */
  amount: number
  currency: Currency
  status: PaymentStatus
  /** ID que devuelve el proveedor — para reconciliación */
  providerRef: string
  /** Identificador del proveedor: 'culqi', 'niubiz', 'stripe', etc. */
  providerName: string
  /** Metadata libre (orderId, organizationId, customerEmail, etc.) */
  metadata: Record<string, string>
  createdAt: string
}

export interface CreatePaymentInput {
  amount: number
  currency: Currency
  description: string
  customerEmail: string
  metadata?: Record<string, string>
}

export interface CreatePaymentResult {
  /** URL a la que redirigir al usuario, o token para usar con SDK del proveedor */
  checkoutUrl?: string
  checkoutToken?: string
  intent: PaymentIntent
}

/**
 * Contrato que toda integración de pagos debe implementar.
 *
 * No implementar como clase — preferir un objeto literal o factory:
 *
 * ```ts
 * // src/lib/billing/providers/culqi.ts
 * export const culqiProvider: PaymentProvider = {
 *   name: 'culqi',
 *   createPayment: async (input) => { ... },
 *   verifyWebhook: async (req) => { ... },
 *   refund: async (intentId) => { ... },
 * }
 * ```
 */
export interface PaymentProvider {
  name: string
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>
  verifyWebhook(rawBody: string, signature: string): Promise<PaymentIntent | null>
  refund(intentId: string): Promise<{ ok: boolean; error?: string }>
}

// ─── Facturación electrónica (SUNAT — solo Perú) ────────────────────────────

/** Tipos de comprobante de SUNAT */
export type ComprobanteTipo = 'boleta' | 'factura' | 'nota_credito' | 'nota_debito'

export interface DocumentoIdentidad {
  /** DNI (8 dígitos) para boleta, RUC (11 dígitos) para factura */
  tipo: 'DNI' | 'RUC' | 'CE' | 'PASAPORTE'
  numero: string
}

export interface ComprobanteInput {
  tipo: ComprobanteTipo
  cliente: {
    documento: DocumentoIdentidad
    nombre: string
    direccion?: string
    email?: string
  }
  items: Array<{
    descripcion: string
    cantidad: number
    /** Precio unitario SIN IGV, en céntimos */
    precioUnitarioSinIgv: number
  }>
  /** Referencia al pago en `payments` o `payment_intents` */
  paymentIntentId?: string
}

export interface Comprobante {
  id: string
  tipo: ComprobanteTipo
  serie: string
  numero: number
  /** PDF generado por el proveedor (Nubefact, Facturalo Perú, etc.) */
  pdfUrl: string
  /** XML firmado para reportar a SUNAT */
  xmlUrl: string
  estado: 'pendiente' | 'aceptado' | 'rechazado' | 'anulado'
  createdAt: string
}
