/** One message from the public contact form, as `/contact-messages` answers. */
export interface ContactMessage {
  readonly id: string;
  readonly trackingCode: string;
  readonly name: string;
  readonly email: string;
  readonly phone: string;
  readonly subject: string;
  readonly body: string;
  readonly isRead: boolean;
  /** UTC milliseconds; null until an agent opens the message. */
  readonly readAt: number | null;
  readonly createdAt: number;
}

export interface ContactQuery {
  readonly unreadOnly?: boolean;
  readonly query?: string;
  readonly page?: number;
  readonly pageSize?: number;
}
