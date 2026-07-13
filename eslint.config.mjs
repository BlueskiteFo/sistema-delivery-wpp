import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  // Bloquea console.log/debug/info raw en código de la app.
  // Para emitir logs estructurados usar `@/lib/observability/logger`.
  // console.warn y console.error siguen permitidos para fallbacks legítimos
  // (errores del propio logger, situaciones donde el logger no está disponible).
  // Ver ADR-013.
  {
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },

  // El logger ES el wrapper de console — necesita usar console.log internamente.
  {
    files: ['src/lib/observability/logger.ts'],
    rules: {
      'no-console': 'off',
    },
  },

  // Scripts CLI (db:types) usan console como interfaz de I/O hacia
  // el usuario que ejecuta el comando.
  {
    files: ['scripts/**/*'],
    rules: {
      'no-console': 'off',
    },
  },

  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Código del sistema original — solo material de consulta para la migración
    '_reference/**',
  ]),
])

export default eslintConfig
