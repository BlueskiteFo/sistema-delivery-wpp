import { cn } from '@/lib/utils'
import { APP_NAME } from '@/lib/constants'

interface LogoProps {
  size?: number
  className?: string
}

export function Logo({ size = 64, className }: LogoProps) {
  return (
    <span
      className={cn('font-script text-primary leading-tight font-bold', className)}
      style={{ fontSize: size * 0.3 }}
    >
      {APP_NAME}
    </span>
  )
}
