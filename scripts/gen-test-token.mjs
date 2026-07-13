// Script de prueba: genera un JWT de sesión WA para acceder a /tienda
// Uso: node scripts/gen-test-token.mjs [teléfono]
// Ejemplo: node scripts/gen-test-token.mjs +51999999999

import { SignJWT } from 'jose'
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const envPath = resolve(__dirname, '../.env.local')

// Leer .env.local manualmente
const envContent = readFileSync(envPath, 'utf-8')
const vars = Object.fromEntries(
  envContent
    .split('\n')
    .filter((line) => line.includes('=') && !line.startsWith('#'))
    .map((line) => {
      const idx = line.indexOf('=')
      return [line.slice(0, idx).trim(), line.slice(idx + 1).trim().replace(/^["']|["']$/g, '')]
    })
)

const secret = vars['WA_SESSION_SECRET']
if (!secret) {
  console.error('❌ WA_SESSION_SECRET no encontrado en .env.local')
  process.exit(1)
}

const phone = process.argv[2] ?? '+51999999999'
const encoded = new TextEncoder().encode(secret)

const token = await new SignJWT({ phone })
  .setProtectedHeader({ alg: 'HS256' })
  .setExpirationTime('4h')
  .sign(encoded)

const url = `http://localhost:3000/tienda?t=${token}`
console.log('\n✅ Link de prueba (válido por 4 h):\n')
console.log(url)
console.log()
