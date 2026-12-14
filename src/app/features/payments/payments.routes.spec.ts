import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet, type Route, type Routes } from '@angular/router';
import { PermissionsService } from '@core/auth/permissions.service';
import { MessageService } from 'primeng/api';

import { routes as APP_ROUTES } from '../../app.routes';

import { PaymentDetailPage } from './payment-detail/payment-detail';
import { PaymentHealthPage } from './payment-health/payment-health';
import { PaymentList } from './payment-list/payment-list';
import { PAYMENTS_ROUTES } from './payments.routes';
import { RefundQueue } from './refund-queue/refund-queue';

@Component({
  selector: 'app-payments-host',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
class Host {}

@Component({ selector: 'app-forbidden-marker', template: '<p>403 marker</p>' })
class ForbiddenMarker {}

const ROUTES: Routes = [
  {
    path: '',
    children: [
      { path: 'payments', children: PAYMENTS_ROUTES },
      { path: 'forbidden', component: ForbiddenMarker },
    ],
  },
];

function setup(allowed: boolean): {
  fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  router: Router;
} {
  TestBed.configureTestingModule({
    imports: [Host],
    providers: [
      provideRouter(ROUTES),
      provideHttpClient(),
      provideHttpClientTesting(),
      {
        provide: PermissionsService,
        useValue: {
          permissions: signal(allowed ? ['payments.view'] : []),
          hasPermission: () => allowed,
        },
      },
      { provide: MessageService, useValue: { add: vi.fn(), clear: vi.fn() } },
    ],
  });

  const fixture = TestBed.createComponent(Host);
  const router = TestBed.inject(Router);

  return { fixture, router };
}

describe('Payments routes (BO-102)', () => {
  it('mounts the module lazily in app.routes.ts', async () => {
    const layout = APP_ROUTES.find((route) => route.path === '');
    const payments = layout?.children?.find((route) => route.path === 'payments') as
      Route | undefined;

    expect(payments).toBeDefined();
    expect(payments?.data?.['permission']).toBe('payments.view');

    const loaded = await (payments?.loadChildren as () => Promise<Routes>)();

    expect(loaded).toBe(PAYMENTS_ROUTES);
    expect(loaded.map((route) => route.component)).toEqual([
      PaymentList,
      RefundQueue,
      PaymentHealthPage,
      PaymentDetailPage,
    ]);
  });

  it('declares a permission, a title and a breadcrumb on every route', () => {
    for (const route of PAYMENTS_ROUTES) {
      const expected = route.path === 'refunds' ? 'payments.refund' : 'payments.view';

      expect(route.data?.['permission']).toBe(expected);
      expect(route.data?.['title']).toBeTruthy();
      expect(route.data?.['breadcrumb']).toBeTruthy();
      expect(route.title).toBeTruthy();
    }
  });

  it('gates the refund queue on the server permission, not payments.view (UI-005)', () => {
    const route = PAYMENTS_ROUTES.find((row) => row.path === 'refunds');

    expect(route?.data?.['permission']).toBe('payments.refund');
  });

  it('declares the queue and health routes before :id', () => {
    expect(PAYMENTS_ROUTES.map((route) => route.path)).toEqual(['', 'refunds', 'health', ':id']);
  });

  it('the detail route resolves its record and re-runs on retry', () => {
    const detail = PAYMENTS_ROUTES.find((route) => route.path === ':id');

    expect(detail?.resolve?.['detail']).toBeTruthy();
    expect(detail?.runGuardsAndResolvers).toBe('always');
    expect(detail?.canActivate).toContain(PAYMENTS_ROUTES[0]?.canActivate?.[0]);
  });

  it('renders the list with payments.view', async () => {
    const { fixture, router } = setup(true);
    const httpMock = TestBed.inject(HttpTestingController);

    const navigation = router.navigateByUrl('/payments');
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    httpMock
      .expectOne((request) => request.url.endsWith('/admin/payments'))
      .flush({ items: [], total: 0, page: 1, pageSize: 20 });

    await navigation;
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-payment-list')).toBeTruthy();
  });

  it('sends a direct URL without the grant to /forbidden', async () => {
    const { fixture, router } = setup(false);

    await router.navigateByUrl('/payments');
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-forbidden-marker')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('app-payment-list')).toBeNull();
  });
});
