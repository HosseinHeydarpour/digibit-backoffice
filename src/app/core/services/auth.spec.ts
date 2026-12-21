import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { CURRENT_USER } from '@core/auth/current-user.token';
import { FEATURES } from '@core/auth/features.token';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { clearSessionHint, hasSessionHint, markSessionHint } from '@core/auth/session-hint';
import { ToastService } from '@core/services/toast';
import { environment } from '@env/environment';
import type { SessionUser } from '@shared/models/session.model';
import { firstValueFrom } from 'rxjs';

import { AuthService } from './auth';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  let user: WritableSignal<SessionUser | null>;
  let permissions: WritableSignal<readonly string[]>;
  let features: WritableSignal<readonly string[]>;
  let toast: { warning: ReturnType<typeof vi.fn>; success: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    localStorage.clear();
    clearSessionHint();
    user = signal<SessionUser | null>(null);
    permissions = signal<readonly string[]>([]);
    features = signal<readonly string[]>([]);
    toast = { warning: vi.fn(), success: vi.fn() };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: CURRENT_USER, useValue: user },
        { provide: PERMISSIONS, useValue: permissions },
        { provide: FEATURES, useValue: features },
        { provide: ToastService, useValue: toast },
      ],
    });

    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    clearSessionHint();
    localStorage.clear();
  });

  it('exposes anonymous session signals before login', () => {
    expect(service.user()).toBeNull();
    expect(service.permissions()).toEqual([]);
    expect(service.features()).toEqual([]);
    expect(service.isAuthenticated()).toBe(false);
    expect(service.pending()).toBe(false);
  });

  it('tracks pending across login and authenticates only after /auth/me answers', async () => {
    const promise = firstValueFrom(service.login('admin@digibit.local', 'Admin@12345'));

    expect(service.pending()).toBe(true);
    expect(service.isAuthenticated()).toBe(false);

    http
      .expectOne(`${environment.API_BASE_URL}/auth/admin/login`)
      .flush({ id: '1', fullName: 'Admin User', role: 'Admin' });

    expect(service.pending()).toBe(true);
    expect(service.isAuthenticated()).toBe(false);

    http.expectOne(`${environment.API_BASE_URL}/auth/me`).flush({
      id: '1',
      fullName: 'Admin User',
      role: 'Admin',
      permissions: ['products.view'],
    });

    await promise;
    expect(service.pending()).toBe(false);
    expect(service.isAuthenticated()).toBe(true);
    expect(service.user()).toMatchObject({ id: '1', fullName: 'Admin User' });
    expect(service.permissions()).toContain('products.view');
  });

  it('stays anonymous and clears pending when login fails', async () => {
    const promise = firstValueFrom(service.login('admin@digibit.local', 'wrong')).catch(
      (error: unknown) => error,
    );

    expect(service.pending()).toBe(true);
    http
      .expectOne(`${environment.API_BASE_URL}/auth/admin/login`)
      .flush({ message: 'bad credentials' }, { status: 401, statusText: 'Unauthorized' });

    await promise;
    expect(service.pending()).toBe(false);
    expect(service.isAuthenticated()).toBe(false);
    expect(service.user()).toBeNull();
    expect(service.permissions()).toEqual([]);
  });

  it('logs in, marks the session and loads the identity', async () => {
    const promise = firstValueFrom(service.login('admin@digibit.local', 'Admin@12345'));

    http
      .expectOne(`${environment.API_BASE_URL}/auth/admin/login`)
      .flush({ id: '1', fullName: 'Admin User', role: 'Admin' });

    http.expectOne(`${environment.API_BASE_URL}/auth/me`).flush({
      id: '1',
      fullName: 'Admin User',
      role: 'Admin',
      permissions: ['*'],
      features: ['analytics'],
    });

    expect((await promise).fullName).toBe('Admin User');
    expect(user()).toMatchObject({ id: '1', fullName: 'Admin User' });
    expect(permissions()).toContain('products.view');
    expect(features()).toEqual(['analytics']);
    expect(hasSessionHint()).toBe(true);
    expect(localStorage.getItem('digibit.office.token')).toBeNull();
    expect(localStorage.getItem('digibit.office.token.refresh')).toBeNull();
  });

  it('expands a manage grant into its view grant', async () => {
    const promise = firstValueFrom(service.loadMe());

    http
      .expectOne(`${environment.API_BASE_URL}/auth/me`)
      .flush({ id: '2', fullName: 'Admin Two', role: 'Admin', permissions: ['products.manage'] });

    await promise;
    expect(permissions()).toEqual(expect.arrayContaining(['products.manage', 'products.view']));
  });

  it('logout clears the session hint even when the request fails', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    markSessionHint();
    user.set({ id: '1', fullName: 'Admin User', email: null, avatarUrl: null });
    features.set(['analytics']);
    expect(service.isAuthenticated()).toBe(true);

    service.logout();

    http
      .expectOne(`${environment.API_BASE_URL}/auth/logout`)
      .flush({ message: 'failed' }, { status: 500, statusText: 'err' });

    expect(user()).toBeNull();
    expect(permissions()).toEqual([]);
    expect(features()).toEqual([]);
    expect(service.isAuthenticated()).toBe(false);
    expect(hasSessionHint()).toBe(false);
    expect(navigate).toHaveBeenCalledWith('/login', { replaceUrl: true });
  });

  it('logout without a session hint skips the server call', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    service.logout();

    http.expectNone(`${environment.API_BASE_URL}/auth/logout`);
    expect(navigate).toHaveBeenCalledWith('/login', { replaceUrl: true });
  });

  it('expires the session once, with a message and a returnUrl', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    markSessionHint();
    user.set({ id: '1', fullName: 'Admin User', email: null, avatarUrl: null });

    service.expireSession();
    service.expireSession();

    expect(toast.warning).toHaveBeenCalledTimes(1);
    expect(user()).toBeNull();
    expect(permissions()).toEqual([]);
    expect(hasSessionHint()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/' },
      replaceUrl: true,
    });
  });

  it('refresh shares one POST between concurrent callers', async () => {
    const first = firstValueFrom(service.refresh());
    const second = firstValueFrom(service.refresh());

    const request = http.expectOne(`${environment.API_BASE_URL}/auth/refresh`);
    expect(request.request.body).toEqual({});
    request.flush({ user: { id: '1', fullName: 'Admin User', role: 'Admin' } });

    await Promise.all([first, second]);
    expect(hasSessionHint()).toBe(true);
  });

  it('restore skips the API when there is no session hint and drops legacy tokens', async () => {
    localStorage.setItem('digibit.office.token', 'old-access');
    localStorage.setItem('digibit.office.token.refresh', 'old-refresh');

    await service.restore();

    http.expectNone(`${environment.API_BASE_URL}/auth/me`);
    expect(localStorage.getItem('digibit.office.token')).toBeNull();
    expect(localStorage.getItem('digibit.office.token.refresh')).toBeNull();
  });

  it('restore loads the identity when a session hint survived the reload', async () => {
    markSessionHint();
    const promise = service.restore();

    expect(service.pending()).toBe(true);

    http.expectOne(`${environment.API_BASE_URL}/auth/me`).flush({
      id: '1',
      fullName: 'Admin User',
      role: 'Admin',
      permissions: ['products.view'],
    });

    await promise;
    expect(service.pending()).toBe(false);
    expect(service.isAuthenticated()).toBe(true);
    expect(user()).toMatchObject({ id: '1', fullName: 'Admin User' });
  });

  it('restore clears the session hint when the identity cannot be loaded', async () => {
    markSessionHint();
    const promise = service.restore();

    http
      .expectOne(`${environment.API_BASE_URL}/auth/me`)
      .flush({ message: 'expired' }, { status: 401, statusText: 'Unauthorized' });

    await promise;
    expect(hasSessionHint()).toBe(false);
  });

  it('changes the password with the current and the new value', async () => {
    const promise = firstValueFrom(service.changePassword('OldPassword123', 'NewPassword123'));

    const request = http.expectOne(`${environment.API_BASE_URL}/auth/admin/change-password`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      currentPassword: 'OldPassword123',
      newPassword: 'NewPassword123',
    });
    request.flush({ message: 'ok' });

    await expect(promise).resolves.toBeUndefined();
  });
});
