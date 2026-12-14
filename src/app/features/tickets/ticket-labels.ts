import type { BadgeSeverity, TicketStatus } from '@shared/models';
import { TICKET_STATUS_META } from '@shared/models/status-badge.model';

import type { TicketPriority } from './models/ticket.model';

/**
 * A label for any status the server sends, including one this build does not
 * know yet. The queue renders it as «نامشخص» instead of throwing or printing a
 * blank pill (UI-004).
 */
export function ticketStatusMeta(status: TicketStatus | string): {
  label: string;
  severity: BadgeSeverity;
} {
  return TICKET_STATUS_META[status as TicketStatus] ?? { label: 'نامشخص', severity: 'secondary' };
}

/** Priority is not a status; it gets its own label pair (BO-O01). */
export const TICKET_PRIORITY_META: Record<
  TicketPriority,
  { label: string; severity: 'danger' | 'secondary' }
> = {
  normal: { label: 'عادی', severity: 'secondary' },
  high: { label: 'فوری', severity: 'danger' },
};

/** The status graph BO-O04 offers; every server status has a safe path out. */
export const TICKET_TRANSITIONS: Record<TicketStatus, readonly TicketStatus[]> = {
  open: ['in_progress', 'answered', 'pending', 'closed'],
  pending: ['open', 'in_progress', 'closed'],
  answered: ['in_progress', 'resolved', 'closed', 'open'],
  in_progress: ['answered', 'resolved', 'closed'],
  resolved: ['closed', 'open'],
  closed: ['open'],
};
