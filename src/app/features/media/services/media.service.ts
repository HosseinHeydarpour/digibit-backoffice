import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import type { Page } from '@shared/models';
import { Observable, map } from 'rxjs';

import type { MediaAsset, MediaQuery } from '../models/media.model';

interface RawMediaAsset extends Omit<MediaAsset, 'createdAt'> {
  readonly createdAt: string | number;
}

/**
 * Media library (UI-008). The backend has always had the endpoints; this is the
 * first caller that lists, searches, re-labels and deletes without going through
 * the product/banner upload widgets.
 */
@Injectable({ providedIn: 'root' })
export class MediaService {
  private readonly api = inject(ApiService);

  list(query: MediaQuery = {}): Observable<Page<MediaAsset>> {
    interface RawPage {
      items: RawMediaAsset[];
      total: number;
      page: number;
      pageSize: number;
    }

    return this.api
      .get<RawPage>('/media', {
        query: query.query?.trim(),
        context: query.context,
        page: query.page,
        pageSize: query.pageSize,
      })
      .pipe(
        map((page) => ({
          items: page.items.map((row) => ({
            ...row,
            createdAt:
              typeof row.createdAt === 'number' ? row.createdAt : Date.parse(row.createdAt) || 0,
          })),
          total: page.total,
          page: page.page,
          pageSize: page.pageSize,
        })),
      );
  }

  upload(file: File, context: string): Observable<unknown> {
    const body = new FormData();
    body.append('file', file);
    body.append('context', context);

    return this.api.post<unknown>('/media', body);
  }

  updateMeta(id: string, title: string, alt: string): Observable<unknown> {
    return this.api.patch<unknown>(`/media/${encodeURIComponent(id)}`, { title, alt });
  }

  remove(id: string): Observable<void> {
    return this.api.delete<unknown>(`/media/${encodeURIComponent(id)}`).pipe(map(() => undefined));
  }
}
