import type { APIRequestContext, APIResponse } from '@playwright/test';

/** The dev API the panel is configured against. */
export const API = 'http://localhost:5072/api/v1';

export const ADMIN = {
  email: 'admin@digibit.local',
  password: 'Admin@12345',
} as const;

const XHR = { 'X-Requested-With': 'XMLHttpRequest' };

function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

async function json<T>(response: APIResponse): Promise<T> {
  if (!response.ok()) {
    throw new Error(`${response.url()} → ${response.status()} ${await response.text()}`);
  }

  return (await response.json()) as T;
}

/** Signs this request context in as the seeded admin; the cookie jar holds it. */
export async function adminLogin(request: APIRequestContext): Promise<void> {
  await json<{ id: string }>(await request.post(`${API}/auth/admin/login`, { data: ADMIN }));
}

/** One order's code, for an e2e spec that seeded it by id. */
export async function orderCode(request: APIRequestContext, id: string): Promise<string> {
  const order = await json<{ code: string }>(await request.get(`${API}/orders/${id}`));

  return order.code;
}

/**
 * The first order that already has a payment, read without creating one.
 *
 * The payments e2e prefers this over seeding: every seeded order costs an OTP
 * verify, and the API rate-limits those, so a suite that already contains paid
 * orders must not pay that cost again.
 */
export async function findPaidOrder(
  request: APIRequestContext,
): Promise<{ id: string; code: string } | null> {
  const page = await json<{ items: Array<{ id: string; code: string }> }>(
    await request.get(`${API}/orders?pageSize=30`),
  );

  for (const item of page.items) {
    const detail = await json<{ payment?: { status?: string | null } }>(
      await request.get(`${API}/orders/${item.id}`),
    );

    if (detail.payment?.status) {
      return { id: item.id, code: item.code };
    }
  }

  return null;
}

/** An admin account with an exact permission list, reused by the 403 spec. */
export async function createAdminUser(
  request: APIRequestContext,
  email: string,
  password: string,
  permissions: readonly string[],
): Promise<void> {
  const response = await request.post(`${API}/admin/users`, {
    headers: XHR,
    data: { email, fullName: 'کاربر تست دسترسی', password, permissions },
  });

  // A previous run may have created it; 409 means the account is already there.
  if (!response.ok() && response.status() !== 409) {
    throw new Error(`createAdminUser → ${response.status()} ${await response.text()}`);
  }
}

/** A category for the product form; the first existing one is reused. */
export async function ensureCategory(request: APIRequestContext): Promise<string> {
  const list = await json<Array<{ id: string }>>(await request.get(`${API}/categories`));

  if (list.length > 0) {
    return list[0]!.id;
  }

  const created = await json<{ id: string }>(
    await request.post(`${API}/categories`, {
      headers: XHR,
      data: { name: 'دسته تست', slug: `e2e-category-${Date.now()}`, isActive: true },
    }),
  );

  return created.id;
}

/** An active shipping method, created on the first run. */
export async function ensureShipping(request: APIRequestContext): Promise<string> {
  const list = await json<Array<{ id: string }>>(
    await request.get(`${API}/shipping-methods?includeInactive=true`),
  );

  if (list.length > 0) {
    return list[0]!.id;
  }

  const created = await json<{ id: string }>(
    await request.post(`${API}/shipping-methods`, {
      headers: XHR,
      data: {
        name: 'ارسال تست',
        cost: 50000,
        freeFrom: null,
        minDays: 1,
        maxDays: 3,
        isDefault: true,
        isActive: true,
      },
    }),
  );

  return created.id;
}

/** A category for the three-level e2e tree; the caller supplies a unique suffix. */
export async function createCategory(
  request: APIRequestContext,
  name: string,
  slug: string,
  parentId: string | null = null,
  order = 1,
): Promise<string> {
  const created = await json<{ id: string }>(
    await request.post(`${API}/categories`, {
      headers: XHR,
      data: { name, slug, parentId, order, isActive: true },
    }),
  );

  return created.id;
}

/** A brand for the product form; the first existing one is reused. */
async function ensureBrand(request: APIRequestContext): Promise<string> {
  const list = await json<Array<{ id: string }>>(await request.get(`${API}/brands`));

  if (list.length > 0) {
    return list[0]!.id;
  }

  const created = await json<{ id: string }>(
    await request.post(`${API}/brands`, {
      headers: XHR,
      data: { name: 'برند تست', slug: `e2e-brand-${Date.now()}`, isActive: true },
    }),
  );

  return created.id;
}

/**
 * One published product with stock, created fresh so an earlier run's sold-out
 * variant cannot make checkout fail.
 */
async function seedProduct(
  request: APIRequestContext,
): Promise<{ productId: string; variantId: string }> {
  const categoryId = await ensureCategory(request);
  const brandId = await ensureBrand(request);
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const product = await json<{
    id: string;
    variants: Array<{ id: string }>;
  }>(
    await request.post(`${API}/products`, {
      headers: XHR,
      data: {
        name: `محصول تست ${suffix}`,
        slug: `e2e-product-${suffix}`,
        sku: `E2E-${suffix}`,
        categoryId,
        brandId,
        description:
          'محصول ساخته‌شده برای تست خودکار سرتاسری پنل مدیریت؛ توضیح کامل محصول برای عبور از بررسی انتشار و تست‌های e2e.',
        price: 1_000_000,
        stock: 10,
        lowStockThreshold: 2,
        status: 'published',
        variants: [
          {
            sku: `E2E-${suffix}`,
            price: 1_000_000,
            stock: 10,
            attributes: { color: 'مشکی' },
          },
        ],
      },
    }),
  );

  return { productId: product.id, variantId: product.variants[0]!.id };
}

/**
 * An order in `Processing`, which is where BO-P09's UI flow starts.
 *
 * The customer side is real: OTP login → cart → checkout → two admin status
 * transitions. The unique phone avoids the OTP cooldown between tests.
 */
export async function seedProcessingOrder(request: APIRequestContext): Promise<string> {
  const { variantId } = await seedProduct(request);
  const shippingId = await ensureShipping(request);
  const phone = `09${String(Date.now()).slice(-9)}`;

  const otp = await json<{ debugCode?: string }>(
    await request.post(`${API}/auth/otp/send`, { data: { phone } }),
  );

  if (!otp.debugCode) {
    throw new Error('OTP debugCode is missing; run the API in Development.');
  }

  const customer = await json<{ accessToken: string }>(
    await request.post(`${API}/auth/otp/verify`, {
      data: { phone, code: otp.debugCode },
    }),
  );
  const customerHeaders = bearer(customer.accessToken);

  await json(
    await request.post(`${API}/cart/items`, {
      headers: customerHeaders,
      data: { variantId, quantity: 1 },
    }),
  );

  const order = await json<{ id: string }>(
    await request.post(`${API}/orders/checkout`, {
      headers: customerHeaders,
      data: {
        address: {
          fullName: 'مشتری تست',
          phone,
          province: 'تهران',
          city: 'تهران',
          postalCode: '1234567890',
          address: 'خیابان تست، پلاک ۱',
        },
        shippingMethodId: shippingId,
      },
    }),
  );

  // The order is marked paid by the same endpoint the backoffice offers.
  await json(
    await request.post(`${API}/admin/orders/${order.id}/payments/manual`, {
      headers: XHR,
      data: { reference: `E2E-${Date.now()}` },
    }),
  );

  await json(
    await request.patch(`${API}/orders/${order.id}/status`, {
      headers: XHR,
      data: { status: 'Processing' },
    }),
  );

  return order.id;
}
