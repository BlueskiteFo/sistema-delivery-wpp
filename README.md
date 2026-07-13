# Sistema de Delivery

Aplicación de delivery para un local con un único punto de venta: catálogo público,
carrito, checkout con verificación por WhatsApp, seguimiento del pedido en tiempo real
y un dashboard interno para que el local gestione todo el ciclo (confirmar stock,
validar pagos, asignar motorizados, marcar entregas).

- **Repo:** https://github.com/BlueskiteFo/sistema-delivery-wpp
- **Demo:** _(agregar acá el dominio de Vercel al desplegar)_

## Qué hace

- **Landing pública** (`/`) con botón directo a WhatsApp y acceso a la tienda.
- **Tienda pública** (`/tienda`) — catálogo por categorías, carrito persistente,
  checkout con selección de dirección en mapa (Google Maps) y cálculo de costo de
  delivery por zona/radio. El pago se paga por Yape/Plin/transferencia (el cliente
  sube el comprobante) o contra entrega (oculto por defecto, reactivable).
- **Acceso por WhatsApp:** un bot (Twilio) le manda al cliente un link firmado a la
  tienda cuando escribe por primera vez; ese link vale como sesión (4 h). Si el
  cliente entra directo por la web sin ese link, el checkout le pide un código OTP
  por WhatsApp para verificar su teléfono. El bot también recibe el comprobante de
  pago como foto directamente en el chat.
- **Seguimiento del pedido** (`/tienda/confirmacion`) — página pública que hace
  polling del estado cada 5 s, sin necesidad de cuenta.
- **Notificaciones automáticas por WhatsApp** en cada cambio de estado del pedido
  (confirmado, en camino, problema de stock, cancelado), con plantillas editables
  desde el dashboard.
- **Dashboard interno** (`/dashboard`, protegido por PIN compartido) — pedidos en
  vivo, historial, y administración de productos, zonas de delivery, motorizados,
  mensajes de WhatsApp y configuración general (todo editable sin tocar código).

### Flujo de un pedido

```
recibido → esperando_pago → pendiente → entregado
              (o directo a "pendiente" si es contra entrega)
```

Si al local le falta stock de algo, el pedido pasa a `problema_stock`: el cliente
recibe un link para ajustar su pedido o cancelarlo, y si no responde en 2 h se
cancela automático.

## Stack

- **Next.js 16** (App Router) — TypeScript strict
- **Supabase** — PostgreSQL + Auth (`@supabase/ssr`)
- **Tailwind CSS v4** + **shadcn/ui** (preset Luma)
- **Zod** — validación en Server Actions, API Routes y webhooks
- **Twilio** — bot y notificaciones de WhatsApp
- **Google Maps JS API** — selección de dirección en el checkout
- **jose** — sesiones JWT (WhatsApp y dashboard)
- **Sentry** — error tracking (opcional)

## Estructura

```
src/
├── actions/        ← Server Actions ("use server")
├── app/
│   ├── tienda/            ← catálogo, carrito, checkout (pública)
│   ├── ajuste/[id]/       ← cliente ajusta/cancela un pedido con problema de stock
│   ├── pedido/[id]/       ← subida de comprobante de pago
│   ├── dashboard/         ← gestión interna (gate por PIN)
│   │   └── admin/         ← productos, zonas, motorizados, mensajes, config
│   └── api/
│       ├── pedidos/       ← crear pedido + acciones de estado
│       ├── delivery/      ← cálculo de costo por zona
│       └── webhooks/whatsapp/  ← bot de Twilio
├── components/
│   ├── ui/         ← Primitivos shadcn/ui
│   └── shared/     ← Carrito, mapa, tarjetas de pedido, login, etc.
├── hooks/          ← useCart, usePedidosPolling
├── lib/            ← Supabase, delivery, mensajes de WhatsApp, sesión, storage, constants
├── proxy.ts        ← Auth SSR: sesión WhatsApp → gate PIN → default-deny
└── types/          ← Tipos generados desde el schema de Supabase

supabase/
├── migrations/     ← Schema completo, en orden
└── seed.sql        ← Datos iniciales (categorías, config con valores por defecto)
```

## Probarlo vos mismo

Necesitás cuentas propias de Supabase, Twilio y Google Cloud (todas tienen capa
gratuita suficiente para probar).

1. **Clonar e instalar**
   ```bash
   git clone https://github.com/BlueskiteFo/sistema-delivery-wpp.git
   cd sistema-delivery-wpp
   pnpm install
   ```

2. **Crear un proyecto en [Supabase](https://supabase.com)** y aplicar el schema:
   ```bash
   pnpm dlx supabase link --project-ref <tu-project-id>
   pnpm dlx supabase db push        # aplica todas las migrations en supabase/migrations/
   ```
   Después cargá `supabase/seed.sql` desde el SQL Editor del dashboard de Supabase
   (crea las categorías iniciales y la configuración por defecto — precios de zonas
   de delivery, número de pagos, etc. — editable luego desde `/dashboard/admin`).

3. **Crear un bot de WhatsApp en [Twilio](https://console.twilio.com)**
   - Activá el WhatsApp Sandbox (gratis, para pruebas) y anotá el `Account SID` y
     `Auth Token`.
   - En la configuración del Sandbox, poné como webhook entrante:
     `https://<tu-dominio-o-tunel>/api/webhooks/whatsapp` (para probar en local
     necesitás exponer tu `localhost` con algo como `ngrok` o `cloudflared`).
   - Uní tu número personal al Sandbox siguiendo las instrucciones de Twilio (se
     manda un mensaje con un código al número del Sandbox).

4. **Crear una API key de [Google Maps](https://console.cloud.google.com/google/maps-apis)**
   con la *Maps JavaScript API* habilitada, y un *Map ID* (necesario para los
   marcadores avanzados que usa el selector de dirección).

5. **Completar `.env.local`** a partir de `.env.example` con tus credenciales:
   Supabase (URL, anon key, service role key, project id), Twilio, Google Maps,
   un `DASHBOARD_PIN` a elección, y un `WA_SESSION_SECRET` (generalo con
   `node -e "console.log(crypto.randomBytes(32).toString('hex'))"`).

6. **Regenerar los tipos de la DB y levantar el server:**
   ```bash
   pnpm db:types
   pnpm dev
   ```

7. **Probarlo:**
   - Escribile al número del Sandbox de Twilio desde el WhatsApp que uniste → el
     bot responde con el link a la tienda.
   - Entrá a `/login` con el `DASHBOARD_PIN` que configuraste para ver el dashboard
     interno y hacer un pedido de prueba de punta a punta (confirmar stock, validar
     pago, marcar como entregado).

## Comandos disponibles

| Comando | Qué hace |
| --- | --- |
| `pnpm dev` | Servidor de desarrollo |
| `pnpm build` / `pnpm start` | Build y arranque en producción |
| `pnpm lint` / `pnpm typecheck` | ESLint / TypeScript |
| `pnpm test` / `pnpm test:watch` | Tests unitarios (Vitest) |
| `pnpm test:e2e` | Tests end-to-end (Playwright) |
| `pnpm db:types` | Regenera `src/types/database.ts` desde el schema de Supabase |

## Variables de entorno

Ver `.env.example` para la lista completa y comentada. Resumen:

**Core (siempre requeridas):** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PROJECT_ID`, `NEXT_PUBLIC_APP_URL`, `DASHBOARD_PIN`,
`WA_SESSION_SECRET`.

**WhatsApp (Twilio):** `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`,
`NEXT_PUBLIC_WA_NUMBER`. `TWILIO_WEBHOOK_URL` y `TWILIO_OTP_CONTENT_SID` solo son
necesarias en producción con un número de WhatsApp Business verificado (WABA) — en
Sandbox pueden quedar vacías.

**Google Maps:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID`.

**Opcionales:** Sentry (`NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, ...), y bloques
comentados para Culqi/Niubiz/Nubefact (pagos y facturación electrónica Perú — no
implementados todavía, solo el contrato de tipos en `src/lib/billing/`) y PostHog.

## Notas

- **Moneda:** soles peruanos, en `numeric(10,2)` (no céntimos).
- **Un solo local:** el sistema es mono-tenant — pensado para un negocio, no para
  múltiples clientes con marcas separadas.
- **Pagos con tarjeta:** no implementados (el contrato de tipos existe en
  `src/lib/billing/` pero no hay integración activa); hoy el pago es por
  Yape/Plin/transferencia con comprobante manual, o contra entrega.
