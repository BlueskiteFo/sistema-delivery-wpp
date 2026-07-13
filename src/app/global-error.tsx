'use client'

interface GlobalErrorProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  return (
    <html lang="es">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div style={{ maxWidth: '28rem', padding: '0 1rem', textAlign: 'center' }}>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 600 }}>Algo salió mal</h1>
          <p style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#666' }}>
            Ocurrió un error inesperado. Recarga la página o contacta a soporte si el problema
            persiste.
          </p>
          {process.env.NODE_ENV === 'development' && error.message && (
            <pre
              style={{
                marginTop: '1rem',
                padding: '0.75rem',
                background: '#f4f4f5',
                color: '#dc2626',
                fontSize: '0.75rem',
                textAlign: 'left',
                overflow: 'auto',
                borderRadius: '0.5rem',
              }}
            >
              {error.message}
            </pre>
          )}
          <button
            onClick={reset}
            style={{
              marginTop: '1.5rem',
              padding: '0.5rem 1rem',
              cursor: 'pointer',
              borderRadius: '0.5rem',
              border: '1px solid #d4d4d8',
              background: '#fff',
            }}
          >
            Reintentar
          </button>
        </div>
      </body>
    </html>
  )
}
