import { publicEnv } from '@/lib/env/public'

// ─── App ─────────────────────────────────────────────────────────────────────
export const APP_NAME = publicEnv.NEXT_PUBLIC_APP_NAME ?? 'Sistema de Delivery'

// Zona horaria del negocio (Perú). Se usa al formatear fechas/horas para
// que siempre muestren hora de Lima sin importar dónde corre el código (navegador
// del cliente o servidor en UTC).
export const TIMEZONE_LIMA = 'America/Lima'

// ─── Ubicación del local ──────────────────────────────────────────────────────
export const LOCAL_LAT = publicEnv.NEXT_PUBLIC_LOCAL_LAT
export const LOCAL_LNG = publicEnv.NEXT_PUBLIC_LOCAL_LNG
export const LOCAL_NOMBRE = publicEnv.NEXT_PUBLIC_LOCAL_NOMBRE
export const LOCAL_DIRECCION = publicEnv.NEXT_PUBLIC_LOCAL_DIRECCION

// ─── Rutas públicas (DEFAULT-DENY en proxy) ──────────────────────────────────
// 🛡️  CONVENCIÓN DE SEGURIDAD — leer antes de agregar páginas nuevas.
//
//     El proxy requiere sesión por DEFAULT. Solo las rutas listadas acá
//     (o que empiecen con un prefijo de PUBLIC_ROUTE_PREFIXES) son accesibles
//     sin autenticación. Cualquier ruta nueva sin entrada acá queda protegida
//     automáticamente — modo de falla seguro.
//
//     ✅ Default-deny (lo que hacemos): olvidar agregar /dashboard-nuevo a una
//        lista → usuarios redirigidos a /login (bug UX visible, fix de 1 línea).
//     ❌ Default-allow (lo que NO hacemos): olvidar proteger /dashboard-nuevo
//        → dashboard expuesto sin auth (incidente de seguridad silencioso).
//
//     Ver ADR-012 y la clasificación completa de rutas en MIGRATION-PLAN.md §2.4.

export const PUBLIC_ROUTES = [
  '/',
  '/login',
  '/register',
  '/callback',
  '/forgot-password',
  '/reset-password',
  '/api/auth/pin',
  '/api/delivery/calcular',
] as const

// Prefijos: cualquier path que empiece con uno de estos es público.
// - /api/webhooks → verificación de firma propia (Twilio)
// - /tienda → catálogo público (ADR-035); el teléfono se verifica en el checkout
//   (sesión WA del bot u OTP) y /api/pedidos/crear lo exige server-side
// - /ajuste, /pedido → protegidas por UUID del pedido
// - /api/pedidos → crear + acciones públicas por UUID (estado, ajuste, cancelar).
//   Las acciones de staff (confirmar-stock, etc.) las intercepta ANTES el gate PIN
//   del proxy — nunca llegan a esta clasificación.
export const PUBLIC_ROUTE_PREFIXES = [
  '/api/health',
  '/api/webhooks',
  '/tienda',
  '/ajuste',
  '/pedido',
  '/api/pedidos',
] as const

export const LOGIN_PATH = '/login' as const
export const DEFAULT_AUTH_REDIRECT = '/dashboard' as const

// ─── Gate PIN: rutas de staff exigen JWT de dashboard (ADR-026) ──────────────
export const PIN_GATED_PREFIXES = ['/dashboard', '/api/dashboard', '/api/motorizados'] as const
// Acciones de staff bajo /api/pedidos/<uuid>/<action> — matchean por sufijo.
// ⚠️ 'cancelar' NO va acá: la usa el cliente final desde /ajuste/[id] (MIGRATION-PLAN §1).
export const PIN_GATED_PEDIDO_ACTIONS = [
  'confirmar-stock',
  'validar-pago',
  'problema-stock',
  'entregar',
  'comprobante-signed-url',
] as const

// ─── Rutas de la tienda ───────────────────────────────────────────────────────
export const TIENDA_PATH = '/tienda' as const
export const CARRITO_PATH = '/tienda/carrito' as const
export const CHECKOUT_PATH = '/tienda/checkout' as const
export const CONFIRMACION_PATH = '/tienda/confirmacion' as const
export const LOGIN_CLIENTE_PATH = '/tienda/login' as const
export const REGISTRO_CLIENTE_PATH = '/tienda/registro' as const
export const MIS_PEDIDOS_PATH = '/tienda/mis-pedidos' as const

// ─── Cookies de sesión WhatsApp-first (MVP-7) ─────────────────────────────────
export const WA_SESSION_COOKIE = 'wa_session' as const
export const WA_PHONE_COOKIE = 'wa_phone' as const

// Ventana en la que el bot NO reenvía la bienvenida a un mismo teléfono (ADR-034).
// Igual a la vigencia del JWT de sesión WA ('4h' en wa-session.ts): mientras el
// último link enviado siga siendo válido, el bot guarda silencio — desde 2026-10-01
// Meta cobra cada mensaje de servicio (~$0.02 en Perú).
export const BIENVENIDA_SILENCIO_HORAS = 4 as const

// ─── Dashboard ────────────────────────────────────────────────────────────────
export const DASHBOARD_SESSION_COOKIE = 'dashboard_session' as const
export const DASHBOARD_PATH = '/dashboard' as const
export const HISTORIAL_PATH = '/dashboard/historial' as const
export const ADMIN_PATH = '/dashboard/admin' as const
export const PIN_AUTH_PATH = '/api/auth/pin' as const

// ─── Storage ──────────────────────────────────────────────────────────────────
// Bucket privado sin policies — solo service_role (ADR-025 original)
export const COMPROBANTES_BUCKET = 'comprobantes' as const

// ─── localStorage keys ────────────────────────────────────────────────────────
export const CART_STORAGE_KEY = 'delivery_carrito' as const
export const AJUSTE_STORAGE_KEY = 'delivery_ajuste_checkout' as const

// ─── Teléfono ─────────────────────────────────────────────────────────────────
// Código de país de Perú. El checkout pide solo los 9 dígitos locales y antepone
// esto al enviar — la DB y Twilio siempre trabajan con E.164 (+51XXXXXXXXX).
export const PERU_PHONE_PREFIX = '+51' as const

// ─── Modal "No hay stock" — frases rápidas para el campo mensaje ─────────────
export const MENSAJES_RAPIDOS_STOCK = [
  'No nos llegó el insumo hoy.',
  'Se nos agotó por la demanda.',
  'Producto del día agotado.',
] as const

// ─── Roles de organización (multi-tenancy — solo aplica si está activada) ────
// Orden jerárquico: owner > admin > member
export const ORG_ROLES = ['owner', 'admin', 'member'] as const
export type OrgRole = (typeof ORG_ROLES)[number]
