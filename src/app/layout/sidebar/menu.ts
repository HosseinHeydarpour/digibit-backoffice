import type { MenuGroup, Permission } from './menu.model';

/**
 * The complete menu, before permission filtering.
 *
 * `filterMenu()` derives what a given user actually sees. This constant is the
 * single source of truth and must never be mutated — it is module-level and
 * shared, so an in-place filter would corrupt every later call.
 *
 * Permission mapping follows the role scopes in ARCHITECTURE.md §6:
 * SuperAdmin, ProductManager, OrderManager, Support, Accountant.
 */
export const MENU: readonly MenuGroup[] = [
  {
    label: 'فروشگاه',
    items: [
      // No permission: the dashboard is the landing page for every signed-in
      // user, including one whose grants are empty.
      { label: 'پیشخوان', icon: 'pi pi-home', routerLink: '/dashboard' },
      {
        label: 'آمار بازدید',
        icon: 'pi pi-chart-line',
        routerLink: '/analytics',
        permission: 'reports.view',
        feature: 'analytics',
      },
      {
        label: 'بازدیدکنندگان',
        icon: 'pi pi-id-card',
        routerLink: '/traffic',
        permission: 'reports.view',
      },
      {
        label: 'محصولات',
        icon: 'pi pi-box',
        routerLink: '/products',
        permission: 'products.view',
      },
      {
        label: 'دسته‌بندی‌ها',
        icon: 'pi pi-sitemap',
        routerLink: '/categories',
        permission: 'products.view',
      },
      {
        label: 'برندها',
        icon: 'pi pi-tags',
        routerLink: '/brands',
        permission: 'products.view',
      },
    ],
  },
  {
    label: 'سفارش‌ها',
    items: [
      {
        label: 'سفارش‌ها',
        icon: 'pi pi-shopping-cart',
        routerLink: '/orders',
        permission: 'orders.view',
      },
      {
        label: 'مشتریان',
        icon: 'pi pi-users',
        routerLink: '/customers',
        permission: 'customers.view',
      },
      {
        label: 'کوپن تخفیف',
        icon: 'pi pi-ticket',
        routerLink: '/coupons',
        permission: 'coupons.view',
      },
      {
        label: 'روش‌های ارسال',
        icon: 'pi pi-truck',
        routerLink: '/shipping',
        permission: 'shipping.view',
      },
    ],
  },
  {
    label: 'مالی',
    items: [
      {
        label: 'پرداخت‌ها',
        icon: 'pi pi-credit-card',
        routerLink: '/payments',
        permission: 'payments.view',
      },
      {
        label: 'صف عودت',
        icon: 'pi pi-replay',
        routerLink: '/payments/refunds',
        permission: 'payments.refund',
      },
      {
        label: 'سلامت درگاه',
        icon: 'pi pi-heart',
        routerLink: '/payments/health',
        permission: 'payments.view',
      },
    ],
  },
  {
    label: 'محتوا',
    items: [
      {
        label: 'چیدمان سایت',
        icon: 'pi pi-images',
        routerLink: '/editor',
        permission: 'content.view',
      },
      {
        label: 'مدیریت منوها',
        icon: 'pi pi-list',
        routerLink: '/menus',
        permission: 'content.view',
      },
      {
        label: 'کالکشن‌ها',
        icon: 'pi pi-folder-open',
        routerLink: '/collections',
        permission: 'content.view',
      },
      {
        label: 'تخفیف‌های خودکار',
        icon: 'pi pi-percentage',
        routerLink: '/promotions',
        permission: 'content.view',
      },
      {
        label: 'صفحات',
        icon: 'pi pi-file-edit',
        routerLink: '/pages',
        permission: 'content.view',
      },
      {
        label: 'سوالات متداول',
        icon: 'pi pi-question-circle',
        routerLink: '/faq',
        permission: 'content.view',
      },
      {
        label: 'کتابخانهٔ رسانه',
        icon: 'pi pi-images',
        routerLink: '/media',
        permission: 'media.manage',
      },
      {
        label: 'نظرات',
        icon: 'pi pi-comments',
        routerLink: '/comments',
        permission: 'comments.view',
      },
      {
        label: 'وبلاگ',
        icon: 'pi pi-pen-to-square',
        routerLink: '/blog',
        permission: 'blog.view',
      },
    ],
  },
  {
    label: 'سیستم',
    items: [
      {
        label: 'پشتیبانی',
        icon: 'pi pi-inbox',
        routerLink: '/tickets',
        permission: 'tickets.view',
      },
      {
        label: 'گفتگوی آنلاین',
        icon: 'pi pi-comments',
        routerLink: '/chat',
        permission: 'chat.view',
      },
      {
        label: 'پیام‌های تماس',
        icon: 'pi pi-envelope',
        routerLink: '/contacts',
        permission: 'contacts.manage',
      },
      {
        label: 'سیستم',
        icon: 'pi pi-server',
        routerLink: '/system',
        permission: 'admins.manage',
      },
      {
        label: 'ادمین‌ها و نقش‌ها',
        icon: 'pi pi-shield',
        routerLink: '/access',
        permission: 'admins.manage',
      },
      {
        label: 'تنظیمات',
        icon: 'pi pi-cog',
        routerLink: '/settings',
        permission: 'settings.write',
      },
    ],
  },
];

/** Every permission referenced by MENU — handy for tests and local seeding. */
export const MENU_PERMISSIONS: readonly Permission[] = Array.from(
  new Set(
    MENU.flatMap((group) =>
      group.items.map((item) => item.permission).filter((p): p is Permission => p !== undefined),
    ),
  ),
);
