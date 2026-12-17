import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';

import { ChatList } from './chat-list/chat-list';
import { ChatThread } from './chat-thread/chat-thread';
import { chatThreadResolver } from './chat-thread/chat-thread.resolver';

export const CHAT_ROUTES: Routes = [
  {
    path: '',
    component: ChatList,
    title: 'گفتگوی آنلاین',
    canActivate: [permissionGuard],
    data: { title: 'گفتگوی آنلاین', breadcrumb: 'گفتگوی آنلاین', permission: 'chat.view' },
  },
  {
    path: ':id',
    component: ChatThread,
    title: 'گفتگوی آنلاین',
    canActivate: [permissionGuard],
    resolve: { detailResult: chatThreadResolver },
    runGuardsAndResolvers: 'always',
    data: { title: 'گفتگوی آنلاین', breadcrumb: 'گفتگو', permission: 'chat.view' },
  },
];
