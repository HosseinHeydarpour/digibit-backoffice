import { TICKET_STATUS_META } from '@shared/models';
import type { TicketStatus } from '@shared/models';

import { TICKET_TRANSITIONS, ticketStatusMeta } from './ticket-labels';

/**
 * UI-004: the panel must know every status the server accepts. The fallback is
 * what keeps a ticket in a future status readable instead of a blank pill.
 */
describe('ticket labels (UI-004)', () => {
  const STATUSES: readonly TicketStatus[] = [
    'open',
    'pending',
    'answered',
    'in_progress',
    'resolved',
    'closed',
  ];

  it('has a label and severity for every server status', () => {
    for (const status of STATUSES) {
      const meta = ticketStatusMeta(status);

      expect(meta.label).toBeTruthy();
      expect(meta.label).not.toBe('نامشخص');
      expect(meta).toBe(TICKET_STATUS_META[status]);
    }
  });

  it('falls back for a status this build does not know', () => {
    expect(ticketStatusMeta('escalated')).toEqual({
      label: 'نامشخص',
      severity: 'secondary',
    });
  });

  it('gives every known status a safe way out', () => {
    for (const status of STATUSES) {
      expect(TICKET_TRANSITIONS[status].length).toBeGreaterThan(0);
    }
  });
});
