// src/app/features/footer/services/footer.service.ts
//
// The footer editor API. The link-target endpoint is the shared storefront
// target list used by banners and footer menus alike.

import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import { Observable } from 'rxjs';

import type { FooterLayout, FooterLinkTargets } from '../models/footer.model';

const FOOTER_PATH = '/admin/footer';
const LINK_TARGETS_PATH = '/admin/banners/link-targets';

@Injectable({ providedIn: 'root' })
export class FooterService {
  private readonly api = inject(ApiService);

  get(): Observable<FooterLayout> {
    return this.api.get<FooterLayout>(FOOTER_PATH);
  }

  save(layout: FooterLayout): Observable<FooterLayout> {
    return this.api.put<FooterLayout>(FOOTER_PATH, layout);
  }

  linkTargets(): Observable<FooterLinkTargets> {
    return this.api.get<FooterLinkTargets>(LINK_TARGETS_PATH);
  }
}
