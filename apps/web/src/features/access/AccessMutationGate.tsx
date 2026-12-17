import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

export default function AccessMutationGate({ children, label = 'Revisar cambio de acceso' }: { children: ReactNode; label?: string }) {
  const container = useRef<HTMLDivElement>(null), visible = Boolean(children)
  useEffect(() => {
    if (!visible) return
    container.current?.focus({ preventScroll: true })
    container.current?.scrollIntoView({ block: 'start' })
  }, [visible])
  return visible ? <div ref={container} tabIndex={-1} className="access-review" aria-label={label}>{children}</div> : null
}
