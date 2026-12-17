import { inject } from '@angular/core';
import { RedirectCommand, Router, type ResolveFn } from '@angular/router';
import { ApiError } from '@shared/models';
import type { ChatConversationDetail } from '@shared/models/chat.model';
import { firstValueFrom } from 'rxjs';

import { ChatService } from '../services/chat.service';

/** The page's input: a loaded thread, or the sentence for its retry block. */
export type ChatThreadResult =
  { readonly detail: ChatConversationDetail } | { readonly error: string };

export const CHAT_THREAD_ERROR = 'بارگذاری گفتگو ناموفق بود.';

/**
 * Loads one conversation before the page paints. A 404 redirects to `/404`;
 * anything else returns `{ error }` so the page renders a retry block instead
 * of a cancelled navigation.
 */
export const chatThreadResolver: ResolveFn<ChatThreadResult> = async (route) => {
  const chat = inject(ChatService);
  const router = inject(Router);

  try {
    return { detail: await firstValueFrom(chat.get(route.paramMap.get('id') ?? '')) };
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === 404) {
      return new RedirectCommand(router.parseUrl('/404'));
    }

    return { error: CHAT_THREAD_ERROR };
  }
};
