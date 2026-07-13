import { createSupabaseServiceClient } from '@/lib/supabase-service'

// Catálogo de mensajes de WhatsApp editables desde dashboard/admin/mensajes.
// Cada plantilla se guarda en la tabla `config` (clave con prefijo msg_wa_). Mientras
// no exista la fila, se usa el `default` de este archivo. Ver ADR / tasks/todo.md.

export type MensajeKey =
  | 'msg_wa_landing'
  | 'msg_wa_bienvenida'
  | 'msg_wa_pago_digital'
  | 'msg_wa_pago_contra_entrega'
  | 'msg_wa_en_camino_digital'
  | 'msg_wa_en_camino_contra_entrega'
  | 'msg_wa_ajuste'
  | 'msg_wa_comprobante_recibido'
  | 'msg_wa_comprobante_error'
  | 'msg_wa_cancelado'
  | 'msg_wa_codigo'

export type Marcador = { nombre: string; descripcion: string }

export type MensajeDef = {
  clave: MensajeKey
  label: string
  descripcion: string
  /** Marcadores {x} disponibles para esta plantilla. */
  marcadores: Marcador[]
  /** Marcadores que NO se pueden quitar al editar — sin ellos el mensaje queda roto. */
  requeridos: string[]
  default: string
}

export const MENSAJES: MensajeDef[] = [
  {
    clave: 'msg_wa_landing',
    label: 'Texto inicial del botón "Pedir por WhatsApp"',
    descripcion:
      'Mensaje que se autocompleta cuando un cliente toca el botón de la página de inicio.',
    marcadores: [],
    requeridos: [],
    default: 'Hola, quiero hacer un pedido 🛍️',
  },
  {
    clave: 'msg_wa_bienvenida',
    label: 'Bienvenida del bot',
    descripcion:
      'Respuesta automática cuando el cliente escribe por WhatsApp. Incluye el link a la tienda. ' +
      'Mientras el link siga vigente (4 h), el bot no responde a mensajes repetidos.',
    marcadores: [
      { nombre: 'link', descripcion: 'Link de la tienda con la sesión del cliente' },
      { nombre: 'soporte', descripcion: 'WhatsApp de soporte del local' },
    ],
    requeridos: ['link'],
    default:
      '¡Hola! 👋 Bienvenida/o a Sistema de Delivery.\n\n' +
      'Tu link para hacer tu pedido (válido 4 horas):\n{link}\n\n' +
      'Cuando confirmes tu pedido te avisamos por aquí.\n' +
      '_¿Dudas o consultas? Escríbenos al {soporte}_',
  },
  {
    clave: 'msg_wa_pago_digital',
    label: 'Instrucciones de pago — pago digital',
    descripcion:
      'Se envía cuando el local confirma el stock y el pago es por Yape, Plin o transferencia.',
    marcadores: [
      { nombre: 'nombre', descripcion: 'Nombre del cliente' },
      { nombre: 'pedido', descripcion: 'Número corto del pedido' },
      { nombre: 'total', descripcion: 'Total a pagar, en soles' },
      { nombre: 'numero_pagos', descripcion: 'Número de Yape/Plin del local' },
      { nombre: 'link_comprobante', descripcion: 'Link para subir comprobante de pago' },
    ],
    requeridos: ['numero_pagos', 'link_comprobante'],
    default:
      '¡Hola {nombre}! Tu pedido #{pedido} de Sistema de Delivery fue confirmado ✅\n\n' +
      'Para completarlo, envía el pago de S/ {total} a:\n' +
      '📱 Yape o Plin: {numero_pagos}\n\n' +
      'Luego responde a este chat con la foto de tu pago 📸\n' +
      'o súbela aquí: {link_comprobante}',
  },
  {
    clave: 'msg_wa_pago_contra_entrega',
    label: 'Confirmación de pedido — contra entrega',
    descripcion: 'Se envía cuando el local confirma el stock y el pago es contra entrega.',
    marcadores: [
      { nombre: 'nombre', descripcion: 'Nombre del cliente' },
      { nombre: 'pedido', descripcion: 'Número corto del pedido' },
      { nombre: 'total', descripcion: 'Total a pagar, en soles' },
      { nombre: 'soporte', descripcion: 'WhatsApp de soporte del local' },
    ],
    requeridos: [],
    default:
      '¡Hola {nombre}! Tu pedido #{pedido} de Sistema de Delivery fue confirmado ✅\n\n' +
      'Tu pago es *contra entrega* — tendrás que pagar S/ {total} en efectivo al recibir tu pedido.\n\n' +
      '¡Ya estamos preparándolo! 📦\n\n' +
      '_¿Dudas o problemas con tu pedido? Escríbenos al {soporte}_',
  },
  {
    clave: 'msg_wa_en_camino_digital',
    label: 'Pedido en camino — pago digital',
    descripcion: 'Se envía cuando el local valida el pago digital del cliente.',
    marcadores: [
      { nombre: 'nombre', descripcion: 'Nombre del cliente' },
      { nombre: 'pedido', descripcion: 'Número corto del pedido' },
    ],
    requeridos: [],
    default:
      '¡Hola {nombre}! Recibimos tu pago ✅ Tu pedido #{pedido} de Sistema de Delivery está en camino. 🛵',
  },
  {
    clave: 'msg_wa_en_camino_contra_entrega',
    label: 'Pedido en camino — contra entrega',
    descripcion: 'Se envía cuando el local marca como en camino un pedido contra entrega.',
    marcadores: [
      { nombre: 'nombre', descripcion: 'Nombre del cliente' },
      { nombre: 'pedido', descripcion: 'Número corto del pedido' },
    ],
    requeridos: [],
    default:
      '¡Hola {nombre}! Tu pedido #{pedido} de Sistema de Delivery está en camino. 🛵\n\n' +
      'El pago será contra entrega al momento de recibirlo. ¡Nos vemos pronto!',
  },
  {
    clave: 'msg_wa_comprobante_recibido',
    label: 'Confirmación de recepción de comprobante',
    descripcion:
      'Respuesta cuando el cliente envía la foto de su comprobante por WhatsApp. ' +
      '(La subida por la página web se confirma en la misma página, sin mensaje.)',
    marcadores: [
      { nombre: 'nombre', descripcion: 'Nombre del cliente' },
      { nombre: 'pedido', descripcion: 'Número corto del pedido' },
    ],
    requeridos: [],
    default:
      '¡Hola {nombre}! Recibimos tu comprobante del pedido #{pedido} 📸\n\n' +
      'Lo estamos revisando. En breve te confirmamos. ¡Gracias!',
  },
  {
    clave: 'msg_wa_comprobante_error',
    label: 'Error al procesar comprobante por WhatsApp',
    descripcion:
      'Respuesta cuando la imagen enviada por WhatsApp no se pudo procesar como comprobante.',
    marcadores: [{ nombre: 'link', descripcion: 'Link de la página para subir el comprobante' }],
    requeridos: ['link'],
    default:
      'No pudimos procesar tu imagen 😕\n\n' +
      'Intenta de nuevo con una foto (JPG o PNG), o sube tu comprobante aquí: {link}',
  },
  {
    clave: 'msg_wa_ajuste',
    label: 'Aviso de problema de stock',
    descripcion:
      'Se envía cuando falta stock de algún producto, con el link para que el cliente ajuste su pedido.',
    marcadores: [
      { nombre: 'nombre', descripcion: 'Nombre del cliente' },
      { nombre: 'mensaje', descripcion: 'Nota que escribe el empleado en el modal "No hay stock"' },
      { nombre: 'link', descripcion: 'Link para que el cliente ajuste su pedido' },
    ],
    requeridos: ['link', 'mensaje'],
    default: 'Hola {nombre}, {mensaje}\n\nAjusta tu pedido aquí: {link}',
  },
  {
    clave: 'msg_wa_cancelado',
    label: 'Aviso de cancelación del local',
    descripcion: 'Se envía cuando el empleado cancela un pedido desde el dashboard.',
    marcadores: [
      { nombre: 'nombre', descripcion: 'Nombre del cliente' },
      { nombre: 'pedido', descripcion: 'Número corto del pedido' },
      { nombre: 'motivo', descripcion: 'Motivo que escribe el empleado al cancelar' },
    ],
    requeridos: [],
    default:
      'Hola {nombre}, lamentamos informarte que tu pedido #{pedido} de Sistema de Delivery fue cancelado.\n\n' +
      'Motivo: {motivo}\n\n' +
      'Si tienes alguna duda, escríbenos por aquí.',
  },
  {
    clave: 'msg_wa_codigo',
    label: 'Código de verificación (OTP)',
    descripcion: 'Se envía cuando el cliente solicita un código para iniciar sesión o registrarse.',
    marcadores: [{ nombre: 'codigo', descripcion: 'Código numérico de 6 dígitos' }],
    requeridos: ['codigo'],
    default:
      'Tu código de Sistema de Delivery es: *{codigo}*\n\nVálido 7 minutos. No lo compartas con nadie.',
  },
]

/** Reemplaza cada {marcador} por su valor. Los marcadores desconocidos se dejan intactos. */
export function renderMensaje(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (original, clave: string) =>
    clave in vars ? vars[clave] : original
  )
}

/**
 * Lee la plantilla de un mensaje desde `config`. Si la fila no existe o está vacía,
 * devuelve el `default` del catálogo. Nunca lanza — ante error usa el default.
 */
export async function getMensaje(clave: MensajeKey): Promise<string> {
  const fallback = MENSAJES.find((m) => m.clave === clave)?.default ?? ''
  try {
    const supabase = createSupabaseServiceClient()
    const { data } = await supabase.from('config').select('valor').eq('clave', clave).maybeSingle()
    const valor = data?.valor?.trim()
    return valor && valor.length > 0 ? valor : fallback
  } catch {
    return fallback
  }
}
