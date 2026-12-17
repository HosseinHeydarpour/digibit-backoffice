// src/app/shared/services/menus.ts
//
// The unified header/footer menu API and the shared storefront link targets.

import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import { Observable } from 'rxjs';

import type { MenuLayout, MenuLinkTargets } from '../models/menu.model';

const MENUS_PATH = '/admin/menus';
const LINK_TARGETS_PATH = '/admin/banners/link-targets';

@Injectable({ providedIn: 'root' })
export class MenusService {
  private readonly api = inject(ApiService);

  get(): Observable<MenuLayout> {
    return this.api.get<MenuLayout>(MENUS_PATH);
  }

  save(layout: MenuLayout): Observable<MenuLayout> {
    return this.api.put<MenuLayout>(MENUS_PATH, layout);
  }

  linkTargets(): Observable<MenuLinkTargets> {
    return this.api.get<MenuLinkTargets>(LINK_TARGETS_PATH);
  }
}
