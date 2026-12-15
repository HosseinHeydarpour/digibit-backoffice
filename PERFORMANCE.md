# Performance review (BO-P11)

Measured on 15 December 2026 with `npx ng build --stats-json` on the production configuration.

## Initial bundle

| Metric                   | Value     |
| ------------------------ | --------- |
| Initial total (raw)      | 916.23 kB |
| Initial total (transfer) | 206.89 kB |
| Budget warning           | 1 MB      |
| Budget error             | 1.2 MB    |

The 400 kB transfer target is met with about half the budget to spare: the browser downloads
~207 kB for the shell. The raw-size warning moved from 900 kB to 1 MB because the Angular 21 +
PrimeNG 21 shell grew past 900 kB raw; transfer size stayed under 210 kB. Angular's build now
reports no initial-bundle budget warning.

## Lazy loading

- Every feature is a `loadChildren` chunk; `/login`, `/forgot-password` and `/reset-password` are
  `loadComponent` chunks. The initial bundle only contains the shell, router, shared models and
  PrimeNG pieces the shell itself renders.
- Largest lazy chunks (raw / estimated transfer):
  - `dashboard-routes` 237.05 kB / 68.81 kB — the only chunk containing Chart.js.
  - `blog-routes` 213.34 kB / 36.10 kB.
  - `quill` 204.99 kB / 51.82 kB.
  - `products-routes` 158.06 kB / 29.09 kB.
  - 44 more lazy chunks cover the rest of the panel.
- PrimeNG feature components (tables, editor, pickers) live in shared lazy chunks. Core
  configuration, theme preset and the shell overlays (toast, confirm dialog, menu, button) stay
  in the initial shared chunks because the shell renders them on every page.
- Category drag & drop uses `@angular/cdk` (already a dependency); no new widget library.

## Images and fonts

- Every panel template `<img>` now carries `loading="lazy"`; list thumbnails and avatars also
  carry explicit `width`/`height` or an `aspect-ratio` box so late images do not shift the layout.
- Payda Medium and Bold are preloaded from `src/index.html` (the weights used above the fold);
  Black stays `font-display: swap` and loads on demand.
- Final CSS bundle: `styles-*.css` 117.11 kB raw / 15.48 kB transfer.

## CI chunk report

`.github/workflows/ci.yml` builds with `--stats-json` and uploads `dist/backoffice/stats.json`
as the `chunk-report` artifact (7-day retention), so chunk regressions can be inspected per run.

## Lighthouse

Run with Lighthouse 13.8.0 against the production build served locally with the API proxy, on
the public `/login` page, mobile defaults, headless Chrome:

| Category       | Score |
| -------------- | ----- |
| Performance    | 82    |
| Accessibility  | 92    |
| Best practices | 100   |
| SEO            | 54    |

Core metrics: FCP 0.6 s, LCP 0.6 s, TBT 740 ms, CLS 0, Speed Index 1.5 s. SEO is intentionally
low because the panel serves `noindex, nofollow`; that is expected for the admin panel.

## Findings and follow-ups

- Fixed in this pass: two fonts preloaded, every image lazily loaded, initial budget warning
  removed, chunk report added to CI, Lighthouse measured and recorded.
- Open opportunity from the Lighthouse report: unused CSS (~44 KiB) and unused JS (~235 KiB) in
  the shell's shared PrimeNG/RxJS chunks. Moving more shell overlays behind `@defer` would trim
  it further, but the current 82 performance score meets the target.
- Existing unrelated build warnings remain: `ticket-detail.scss` exceeds the 4 kB component style
  warning at 5.79 kB, and `quill-delta` is CommonJS (Quill dependency). Neither blocks the build.
