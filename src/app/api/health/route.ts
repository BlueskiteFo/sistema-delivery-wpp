import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'

// Liviano — no debe hacer queries pesadas ni autenticarse.
// Útil para uptime monitoring (UptimeRobot, BetterUptime, Vercel checks).

interface HealthPayload {
  status: 'ok' | 'degraded' | 'down'
  timestamp: string
  checks: {
    supabase: 'ok' | 'fail'
  }
}

export async function GET() {
  const checks: HealthPayload['checks'] = { supabase: 'fail' }

  try {
    const supabase = await createSupabaseServerClient()
    // `getSession()` aquí es deliberado: solo queremos verificar conectividad,
    // no autenticar al cliente del health check.
    const { error } = await supabase.auth.getSession()
    checks.supabase = error ? 'fail' : 'ok'
  } catch {
    checks.supabase = 'fail'
  }

  const allOk = Object.values(checks).every((v) => v === 'ok')
  const payload: HealthPayload = {
    status: allOk ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    checks,
  }

  return NextResponse.json(payload, {
    status: allOk ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  })
}
