import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '@core/services/auth';
import { catchError, switchMap, throwError } from 'rxjs';

/** The endpoints that must never trigger a refresh. */
function isAuthEndpoint(url: string): boolean {
  return url.includes('/auth/admin/login') || url.includes('/auth/refresh');
}

/**
 * Sends the HttpOnly session cookies and turns one 401 into one refresh + retry.
 *
 * `X-Requested-With` lets the API tell a same-origin Angular write from a
 * cross-site form: a form cannot add that header, and CORS blocks other origins.
 * The retry is what makes a short-lived access cookie invisible to the user; the
 * refresh request itself is excluded, or a rejected refresh would recurse. When
 * the refresh is rejected too, `AuthService.expireSession()` reports it once and
 * navigates; this interceptor never navigates ten times for ten requests.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const prepared = request.clone({
    withCredentials: true,
    setHeaders: { 'X-Requested-With': 'XMLHttpRequest' },
  });

  return next(prepared).pipe(
    catchError((error: unknown) => {
      if (
        !(error instanceof HttpErrorResponse) ||
        error.status !== 401 ||
        isAuthEndpoint(request.url)
      ) {
        return throwError(() => error);
      }

      return auth.refresh().pipe(
        switchMap(() => next(prepared)),
        catchError((refreshError: unknown) => {
          auth.expireSession();

          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
