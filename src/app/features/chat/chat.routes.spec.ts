import { permissionGuard } from '@core/guards/permission.guard';

import { chatThreadResolver } from './chat-thread/chat-thread.resolver';
import { CHAT_ROUTES } from './chat.routes';

describe('CHAT_ROUTES', () => {
  it('guards the inbox with chat.view', () => {
    expect(CHAT_ROUTES[0].data?.['permission']).toBe('chat.view');
    expect(CHAT_ROUTES[0].canActivate).toContain(permissionGuard);
  });

  it('mounts the thread at /chat/:id with a resolver and retry support', () => {
    expect(CHAT_ROUTES[1].path).toBe(':id');
    expect(CHAT_ROUTES[1].resolve?.['detailResult']).toBe(chatThreadResolver);
    expect(CHAT_ROUTES[1].runGuardsAndResolvers).toBe('always');
    expect(CHAT_ROUTES[1].data?.['permission']).toBe('chat.view');
  });
});
