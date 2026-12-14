import { useCallback, useState } from 'react'
import type { DraftTicket } from '../../../shared/ticket.types'

export function useTicketReviewDecisions(tickets: readonly DraftTicket[]) {
  const [rejectedIds, setRejectedIds] = useState<ReadonlySet<string>>(() => new Set())

  const rejectTicket = useCallback((ticketId: string) => {
    setRejectedIds((current) => {
      if (current.has(ticketId)) {
        return current
      }
      const next = new Set(current)
      next.add(ticketId)
      return next
    })
  }, [])

  const restoreTicket = useCallback((ticketId: string) => {
    setRejectedIds((current) => {
      if (!current.has(ticketId)) {
        return current
      }
      const next = new Set(current)
      next.delete(ticketId)
      return next
    })
  }, [])

  const includedTickets = tickets.filter((ticket) => !rejectedIds.has(ticket.id))

  return {
    isRejected: (ticketId: string) => rejectedIds.has(ticketId),
    rejectTicket,
    restoreTicket,
    includedTickets,
    rejectedCount: tickets.length - includedTickets.length,
  }
}
