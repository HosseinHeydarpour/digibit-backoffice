import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, InjectionToken, inject } from '@angular/core';
import { environment } from '@env/environment';
import { ApiError } from '@shared/models';
import type { ApiResponse, Page } from '@shared/models';
import { Observable, TimeoutError, catchError, map, retry, throwError, timeout, timer } from 'rxjs';

/** Every request is bounded; a hung connection must not leave a spinner forever. */
const REQUEST_TIMEOUT_MS = 15_000;

/** Override the per-request timeout in tests or a deployment (BO-C10). */
export const API_TIMEOUT_MS = new InjectionToken<number>('API_TIMEOUT_MS', {
  providedIn: 'root',
  factory: () => REQUEST_TIMEOUT_MS,
});

/** One retry for a transient GET failure, after a short pause. */
const RETRY_DELAY_MS = 800;

/**
 * Server-side faults (5xx) are worth one retry; a 4xx is the caller's answer
 * and a network-down error (status 0) fails fast instead of making an offline
 * user wait through a second attempt (BO-C10).
 */
function isRetryable(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status >= 500 && error.status < 600;
}

function retryTransient<T>(timeoutMs: number): (source: Observable<T>) => Observable<T> {
  return (source) =>
    source.pipe(
      timeout(timeoutMs),
      retry({
        count: 1,
        delay: (error: unknown) =>
          isRetryable(error) ? timer(RETRY_DELAY_MS) : throwError(() => error),
      }),
    );
}

/** Anything HttpParams accepts as a value. */
export type QueryValue = string | number | boolean | null | undefined;

/**
 * A query can arrive as a plain record (the common case) or as an already-built
 * `HttpParams`. The second form exists for feature-level builders such as
 * `buildQuery` in the products service, which own the "drop empty values" rule
 * themselves; re-encoding their result through a record would lose that rule.
 */
export type QueryParams = Record<string, QueryValue> | HttpParams;

/**
 * Sent on every request. Angular does not set `Accept` itself, so without this
 * a server doing content negotiation could answer with HTML instead of JSON.
 */
const JSON_HEADERS = new HttpHeaders({ Accept: 'application/json' });

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.API_BASE_URL;
  private readonly requestTimeoutMs = inject(API_TIMEOUT_MS);

  get<T>(path: string, params?: QueryParams): Observable<T> {
    return this.http
      .get<ApiResponse<T>>(this.url(path), {
        params: toHttpParams(params),
        headers: JSON_HEADERS,
      })
      .pipe(retryTransient(this.requestTimeoutMs), map(unwrap), catchError(throwApiError));
  }

  /** GET a list endpoint and flatten envelope + meta into a `Page<T>`. */
  getPage<T>(path: string, params?: QueryParams): Observable<Page<T>> {
    return this.http
      .get<ApiResponse<T[]>>(this.url(path), {
        params: toHttpParams(params),
        headers: JSON_HEADERS,
      })
      .pipe(retryTransient(this.requestTimeoutMs), map(toPage), catchError(throwApiError));
  }

  post<T>(path: string, body: unknown): Observable<T> {
    return this.http
      .post<ApiResponse<T>>(this.url(path), body, { headers: JSON_HEADERS })
      .pipe(timeout(this.requestTimeoutMs), map(unwrap), catchError(throwApiError));
  }

  put<T>(path: string, body: unknown): Observable<T> {
    return this.http
      .put<ApiResponse<T>>(this.url(path), body, { headers: JSON_HEADERS })
      .pipe(timeout(this.requestTimeoutMs), map(unwrap), catchError(throwApiError));
  }

  patch<T>(path: string, body: unknown): Observable<T> {
    return this.http
      .patch<ApiResponse<T>>(this.url(path), body, { headers: JSON_HEADERS })
      .pipe(timeout(this.requestTimeoutMs), map(unwrap), catchError(throwApiError));
  }

  /**
   * DELETE, with an optional query.
   *
   * The query is not decorative: a delete often carries a MODE rather than a
   * body (`?strategy=transfer` on a category), and a body on a DELETE is legal
   * but dropped by some proxies. Same shape as `get`, so a caller never builds a
   * URL by hand.
   */
  delete<T>(path: string, params?: QueryParams): Observable<T> {
    return this.http
      .delete<ApiResponse<T>>(this.url(path), {
        params: toHttpParams(params),
        headers: JSON_HEADERS,
      })
      .pipe(timeout(this.requestTimeoutMs), map(unwrap), catchError(throwApiError));
  }

  /**
   * GET a binary response (a server-generated CSV, a PDF).
   *
   * `responseType: 'blob'` keeps Angular from parsing the body as JSON, and the
   * auth interceptor still attaches the token — a plain `window.open` on the
   * same URL would download a 401 page because a navigation cannot carry the
   * bearer header.
   */
  getBlob(path: string, params?: QueryParams): Observable<Blob> {
    return this.http
      .get(this.url(path), {
        params: toHttpParams(params),
        headers: new HttpHeaders({ Accept: 'text/csv, application/octet-stream' }),
        responseType: 'blob',
      })
      .pipe(timeout(this.requestTimeoutMs), catchError(throwApiError));
  }

  private url(path: string): string {
    // Tolerate both '/products' and 'products' from callers.
    return `${this.baseUrl}${path.startsWith('/') ? '' : '/'}${path}`;
  }
}

function unwrap<T>(response: ApiResponse<T> | T): T {
  // 204 No Content has no body; a caller that only needs "it worked" gets
  // `undefined` instead of an error.
  if (response === null || response === undefined) {
    return response as T;
  }

  if (typeof response === 'object' && 'data' in response) {
    return (response as ApiResponse<T>).data;
  }

  // The API answers resource endpoints with the object itself rather than the
  // envelope. Both shapes are accepted here, at the one place every response
  // passes through.
  return response as T;
}

function toPage<T>(response: ApiResponse<T[]> | T[] | { items?: T[] }): Page<T> {
  if (Array.isArray(response)) {
    return {
      items: response,
      total: response.length,
      page: 1,
      pageSize: response.length || environment.DEFAULT_PAGE_SIZE,
    };
  }

  if (response && 'data' in response) {
    const envelope = response as ApiResponse<T[]>;
    const items = envelope.data ?? [];

    return {
      items,
      total: envelope.meta?.total ?? items.length,
      page: envelope.meta?.page ?? 1,
      pageSize: envelope.meta?.pageSize ?? environment.DEFAULT_PAGE_SIZE,
    };
  }

  const page = response as { items?: T[]; total?: number; page?: number; pageSize?: number };
  const items = page.items ?? [];

  return {
    items,
    total: page.total ?? items.length,
    page: page.page ?? 1,
    pageSize: page.pageSize ?? environment.DEFAULT_PAGE_SIZE,
  };
}

/**
 * Build HttpParams, dropping null/undefined/empty so a cleared filter is
 * genuinely absent from the URL rather than sent as `?query=`.
 *
 * An `HttpParams` argument is returned as-is: a feature builder that already
 * produced one (see `QueryParams`) has applied the same rule with more context,
 * and copying it through a record would be lossy.
 */
export function toHttpParams(params?: QueryParams): HttpParams | undefined {
  if (!params) return undefined;
  if (params instanceof HttpParams) return params;

  let httpParams = new HttpParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === '') continue;
    httpParams = httpParams.set(key, String(value));
  }
  return httpParams;
}

/**
 * Normalise any failure into an ApiError so callers only handle one type.
 *
 * Exported because the error interceptor (BO-B12) has to report the very same
 * message the caller receives: the corner of the screen and an inline error must
 * not disagree about one failure, and a second copy of this rule would drift.
 */
export function toApiError(error: unknown): ApiError {
  // Already normalised — e.g. `unwrap()` rejects a malformed body, or the error
  // interceptor has already been through here. Re-wrapping it would erase the
  // specific code and downgrade it to UNKNOWN.
  if (error instanceof ApiError) {
    return error;
  }

  if (error instanceof HttpErrorResponse) {
    // status 0 = network down / CORS / request blocked, not a server response.
    if (error.status === 0) {
      return new ApiError('NETWORK', 'ارتباط با سرور برقرار نشد.', 0);
    }
    const body = error.error as {
      error?: { code?: string; message?: string; fields?: Record<string, string | string[]> };
      message?: string;
      title?: string;
      detail?: string;
      errors?: Record<string, string[]>;
      fields?: Record<string, string | string[]>;
    } | null;
    // The gate answers 422 with a flat `{ message, fields }` body and one string
    // per field, while the shared envelope nests arrays under `error` and
    // FluentValidation uses `errors`. Normalise both shapes to `string[]`, or a
    // string would be read as its first character by `applyServerErrors`.
    const rawFields = body?.error?.fields ?? body?.fields ?? body?.errors;
    const fields = rawFields
      ? Object.fromEntries(
          Object.entries(rawFields).map(([name, value]) => [
            name,
            Array.isArray(value) ? value : [value],
          ]),
        )
      : undefined;
    const message =
      body?.error?.message ??
      body?.message ??
      (fields
        ? 'اطلاعات وارد‌شده معتبر نیست.'
        : (body?.detail ?? body?.title ?? 'خطای نامشخص در ارتباط با سرور.'));

    return new ApiError(body?.error?.code ?? 'HTTP_' + error.status, message, error.status, fields);
  }
  if (error instanceof TimeoutError) {
    return new ApiError('TIMEOUT', 'پاسخ سرور بیش از حد طول کشید. لطفاً دوباره تلاش کنید.', -1);
  }
  // Non-HTTP failure (e.g. a JSON parse error thrown by map()).
  return new ApiError('UNKNOWN', 'خطای غیرمنتظره رخ داد.', -1);
}

/** `catchError` handler: throws the normalised error rather than returning it. */
function throwApiError(error: unknown): Observable<never> {
  return throwError(() => toApiError(error));
}
