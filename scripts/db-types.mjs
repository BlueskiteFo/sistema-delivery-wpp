#!/usr/bin/env node
// @ts-check
import { execSync } from 'node:child_process'
import { writeFileSync, readFileSync } from 'node:fs'

// Cargar SUPABASE_PROJECT_ID desde .env.local si no está en el entorno
if (!process.env.SUPABASE_PROJECT_ID) {
  try {
    const env = readFileSync('.env.local', 'utf8')
    const match = env.match(/^SUPABASE_PROJECT_ID=(.+)$/m)
    if (match) process.env.SUPABASE_PROJECT_ID = match[1].trim()
  } catch {
    // .env.local no existe o no es legible — usar instancia local de Supabase
  }
}

const projectId = process.env.SUPABASE_PROJECT_ID
const cmd = projectId
  ? `pnpm dlx supabase gen types typescript --project-id ${projectId} --schema public`
  : 'pnpm dlx supabase gen types typescript --local --schema public'

try {
  const output = execSync(cmd, { encoding: 'utf8' })
  writeFileSync('src/types/database.ts', output, { encoding: 'utf8' })
  console.log('✓ src/types/database.ts regenerado (UTF-8)')
} catch (/** @type {any} */ err) {
  console.error('✗ Error generando tipos:', err.message)
  process.exit(1)
}
