import { InjectionToken } from '@angular/core';

import { playNotificationSound } from './notification-sound';

/** Swappable in specs so a poll can be tested without touching Web Audio. */
export const NOTIFICATION_SOUND = new InjectionToken<() => void>('NOTIFICATION_SOUND', {
  providedIn: 'root',
  factory: () => playNotificationSound,
});
