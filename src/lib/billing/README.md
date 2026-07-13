# `lib/billing/` — Pagos y facturación

Esta carpeta es el **hueco arquitectónico** para pagos y facturación electrónica. Trae los tipos (`types.ts`) pero **no la implementación** — esa se agrega cuando se activa el módulo "Pagos Perú" en `tasks/modules.md`.

## Por qué solo tipos

- 99% de los proyectos arrancan sin pagos. Instalar SDKs (Culqi, Stripe, etc.) por default agrega ~80KB innecesarios al bundle.
- Cada proyecto puede necesitar un proveedor distinto. Decidirlo demasiado pronto es overengineering.
- Tener `types.ts` listo asegura que cuando llegue el momento, la integración encaje en un contrato pre-pensado.

## Estructura cuando se active

```
src/lib/billing/
├── types.ts              ← contrato (ya existe)
├── README.md             ← este archivo
├── providers/
│   ├── culqi.ts          ← implementa PaymentProvider
│   └── niubiz.ts         ← (opcional, según proveedor elegido)
└── invoicing/
    └── nubefact.ts       ← implementa emisión de comprobantes SUNAT
```

## Decisiones de mercado peruano

Para PYMEs en Perú, los proveedores recomendados:

- **Pagos:** Culqi (más simple) o Niubiz (mejor para volumen alto y todos los métodos locales).
- **Facturación electrónica SUNAT:** Nubefact, Facturalo Perú o Efact. Nubefact es el más simple para arrancar.
- **Moneda:** PEN (en céntimos — `S/ 10.00` se guarda como `1000`).
- **IGV:** 18%. Los precios al cliente típicamente se muestran con IGV incluido; el desglose va en el comprobante.

Detalles del flujo SUNAT, validación de RUC, IGV y patrones de webhook viven en la skill `billing-peru` — se carga on-demand cuando trabajes en este módulo.

## Reglas no negociables (independientes del proveedor)

1. **Nunca confiar en el cliente para confirmar un pago.** Solo el webhook del proveedor cuenta. El frontend recibe `checkoutUrl`/`checkoutToken`, redirige, y espera la confirmación del webhook.
2. **Verificar firma del webhook** antes de procesar (`verifyWebhook` en el contrato).
3. **Idempotencia:** un webhook puede llegar dos veces. Usar el `providerRef` como key única en la tabla `payments` y devolver `200` si ya está procesado.
4. **Persistir cada estado:** `pending` → `processing` → `succeeded`/`failed`. Auditoría completa para soporte y disputas.
5. **Service role solo en el handler del webhook**, después de validar la firma. Nunca expuesto al cliente.
6. **Comprobante electrónico** se emite DESPUÉS de confirmar el pago, no antes — si SUNAT rechaza, ya tienes el dinero y puedes anular si es necesario.
