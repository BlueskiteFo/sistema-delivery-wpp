import type { Metadata } from 'next'
import { Nunito, Dancing_Script } from 'next/font/google'
import './globals.css'
import { cn } from '@/lib/utils'
import { ThemeProvider } from 'next-themes'
import { Toaster } from '@/components/ui/sonner'
import { APP_NAME } from '@/lib/constants'

const nunito = Nunito({ subsets: ['latin'], variable: '--font-sans' })
const dancingScript = Dancing_Script({ subsets: ['latin'], variable: '--font-script' })

export const metadata: Metadata = {
  title: {
    default: APP_NAME,
    template: `%s | ${APP_NAME}`,
  },
  description:
    'Delivery a domicilio — pedidos online, pago con tarjeta, Yape o contra entrega',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="es"
      className={cn('font-sans', nunito.variable, dancingScript.variable)}
      suppressHydrationWarning
    >
      <body className="font-sans antialiased">
        <ThemeProvider attribute="class" defaultTheme="light" disableTransitionOnChange>
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  )
}
