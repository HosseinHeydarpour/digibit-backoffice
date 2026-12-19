export type ChatSender = 'customer' | 'admin';

export interface ChatAttachment {
  readonly id: string;
  readonly fileName: string;
  readonly contentType: string;
  readonly size: number;
  readonly kind: 'image' | 'file';
  readonly width?: number | null;
  readonly height?: number | null;
  readonly url: string;
}

export interface ChatMessage {
  readonly id: string;
  readonly conversationId: string;
  readonly sender: ChatSender;
  readonly senderName: string;
  readonly body: string;
  readonly createdAt: string;
  readonly attachment: ChatAttachment | null;
}

export interface ChatConversationListItem {
  readonly id: string;
  readonly customerId: string | null;
  readonly customerName: string;
  readonly customerPhone: string | null;
  readonly isGuest: boolean;
  readonly lastMessagePreview: string;
  readonly lastMessageAt: string;
  readonly hasUnreadByAdmin: boolean;
  readonly createdAt: string;
}

export interface ChatConversationPage {
  readonly items: readonly ChatConversationListItem[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
}

export interface ChatConversationDetail {
  readonly conversation: {
    readonly id: string;
    readonly customerId: string | null;
    readonly hasUnreadByAdmin: boolean;
    readonly createdAt: string;
    readonly lastMessageAt: string;
  };
  readonly customer: {
    readonly id: string;
    readonly fullName: string;
    readonly phone: string;
  } | null;
  readonly messages: readonly ChatMessage[];
  readonly nextBefore: string | null;
}

export interface ChatPresenceState {
  readonly isOnline: boolean;
  readonly storefrontOnline: boolean;
}

export interface ChatWidgetConfig {
  readonly isOnline: boolean;
  readonly iconUrl: string | null;
  readonly promptText: string | null;
}
