import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Box, Container } from '@eleks-ui/components'

const WorkflowActionsHostContext = createContext<HTMLElement | null>(null)

export function WorkflowActionsProvider({ children }: { readonly children: ReactNode }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [host, setHost] = useState<HTMLElement | null>(null)

  useLayoutEffect(() => {
    setHost(hostRef.current)
  }, [])

  return (
    <WorkflowActionsHostContext.Provider value={host}>
      <Box sx={{ display: 'flex', flex: 1, flexDirection: 'column', minHeight: 0 }}>
        <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>{children}</Box>
        <Box ref={hostRef} sx={{ flexShrink: 0 }} />
      </Box>
    </WorkflowActionsHostContext.Provider>
  )
}

export interface StickyActionBarProps {
  readonly children: ReactNode
}

export function StickyActionBar({ children }: StickyActionBarProps) {
  const host = useContext(WorkflowActionsHostContext)
  const bar = (
    <Box
      component="footer"
      aria-label="Workflow actions"
      sx={(theme) => ({
        bgcolor: 'background.paper',
        borderTop: 1,
        borderColor: 'divider',
        pt: 2,
        pb: `calc(${theme.spacing(2)} + env(safe-area-inset-bottom, 0px))`,
      })}
    >
      <Container maxWidth="md">{children}</Container>
    </Box>
  )

  if (!host) {
    return bar
  }

  return createPortal(bar, host)
}
