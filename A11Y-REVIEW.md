# Accessibility review (BO-P10)

Reviewed on 15 December 2026 against the running panel and the shared kit. The automated
gate is `e2e/a11y.spec.ts`: axe-core runs in Playwright with the `wcag2a`, `wcag2aa`,
`wcag21a` and `wcag21aa` tags, and fails on serious or critical findings.

## Automated coverage

- 27 signed-in routes: `/dashboard`, `/products`, `/products/new`, `/categories`, `/brands`,
  `/orders`, `/customers`, `/coupons`, `/shipping`, `/payments`, `/payments/refunds`,
  `/payments/health`, `/banners`, `/collections`, `/promotions`, `/pages`, `/faq`, `/media`,
  `/comments`, `/blog`, `/blog/new`, `/tickets`, `/contacts`, `/system`, `/access`,
  `/settings`, `/profile`.
- Public `/login` with an empty session.
- Result: **0 serious or critical violations** in light mode on every page above. A dark-mode
  sweep of the same 27 routes (theme set to `dark` before load) also found 0.

## Checked

- **Labels:** every form control goes through `FormField` or pairs a real `<label for>` with its
  input id. Icon-only buttons carry `aria-label` (refresh, print, delete, row kebab, badge).
  The admin status switch now passes `ariaLabel` to PrimeNG's real input, and the inline editor
  image picker has its own `aria-label`.
- **Editor:** Quill's header picker copied the select's `aria-label` onto a role-less wrapper
  span and left its `role="button"` label unnamed. `onEditorInit` now moves the label to the
  picker button and removes the prohibited attribute from the wrapper.
- **Keyboard:** login Tab order is email → password → submit → forgot-password link. Space
  toggles switches, Enter sends a ticket reply, Shift+Enter adds a line, and Escape closes
  PrimeNG dialogs (verified on the new-admin dialog). Sidebar, tabs, selects and the composer
  are reachable by Tab.
- **Focus:** focused inputs switch their border to the brand primary `#a24d15` on white
  (5.82:1); buttons and links show the PrimeNG/browser focus outline.
- **Tables:** every table has a `<thead>` with `<th scope="col">`; status is never colour-only —
  the text pill is always present.
- **Errors:** form errors render under the field with `role="alert"`; empty states use
  `role="status"`. Fields with hints follow the `-hint` / `-error` id convention and wire
  `aria-describedby` where hints are rendered.
- **Contrast:** the bright reference orange `#ff8229` is only 2.48:1 on white, so interactive
  light-mode primary is `#a24d15` (5.82:1 on white, white text on it 5.82:1); hover is `#8c400f`.
  Dark mode uses `primary.400` `#ff9a52` (6.96:1 on `#1e293b`) for primary text, and the dark
  form-field placeholder is `#cbd5e1` (6.97:1 on `#334155`). Amber warning copy uses
  `amber-800` on light and `amber-400` on dark.
- **Print:** the invoice is a real sheet with headers, not a screenshot.

## Open items

- Real-device screen-reader pass (NVDA/VoiceOver) is still manual; automated axe and keyboard
  checks do not replace listening to a screen reader.
