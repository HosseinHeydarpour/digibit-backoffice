# AGENTS.md

Instructions for AI agents (and humans) working in this repository.
Read this before making changes — the commit rules are **enforced by git hooks**, not suggestions.

## Project at a glance

|                    |                                                                            |
| ------------------ | -------------------------------------------------------------------------- |
| Framework          | Angular 21 — standalone components, signals, no NgModules                  |
| Language           | TypeScript (strict), no `any`                                              |
| Styling            | SCSS + PrimeNG tokens + Tailwind v4 (utility classes)                      |
| Tests              | Vitest via `@angular/build:unit-test` (`npm test`)                         |
| Node / npm         | Node 24.x, npm 11.x                                                        |
| Language of the UI | Persian (Farsi), full RTL (`dir="rtl"`)                                    |
| Architecture       | `ARCHITECTURE.md` (kept in `tasks and arc/backoffice/`, outside this repo) |

> **Do not upgrade PrimeNG to 22 or later.** PrimeNG 22 added the PrimeUI license
> manager and renders an "Invalid PrimeUI License" banner in the corner of every page
> without a licensed key. PrimeNG 21 is the newest license-free release, and it is the
> one that pairs with Angular 21 (`primeng@21` requires `@angular/core ^21`, while
> `primeng@22` requires `^22`). Moving the framework therefore means moving PrimeNG with
> it. Theming also changed between the two: v21 uses `@primeng/themes/<preset>`, v22 uses
> `@primeuix/themes/<preset>`.

Feature code lives in `src/app/features/<module>/`. Every feature owns its routes and models; shared code is promoted to `shared/`.

Hard rule from the architecture: **a feature may import from `core/` and `shared/`,
never from another feature.**

---

## Commit messages — mandatory

This repository follows **Conventional Commits**, the format used by Angular and
derived from Google's commit message guidelines. A `commit-msg` git hook
(Husky + commitlint) **rejects any commit that violates the rules below**.

### Format

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Rules

1. **Header length** ≤ 72 characters (aim for 50).
2. **Type** is lowercase and must come from the allowed list below.
3. **Scope** is lowercase, comes from `commitlint.config.mjs`, and should always be present.
4. **Subject** is in the **imperative mood, present tense**: `add product filter`,
   not `added` / `adds` / `adding`.
5. **Subject** does not end with a period.
6. **Subject** is lowercase (no capital first letter) — commitlint enforces this.
7. **One logical change per commit.** Do not mix a refactor with a feature.
8. **Blank line** between the header and the body.
9. **Body** wraps at 100 characters and explains **what** and **why**, not how.
10. **Blank line** before the footer. Wrap footers at 100 characters too.
11. **Breaking changes**: add a `BREAKING CHANGE: <description>` footer.
12. Never bypass the hooks with `--no-verify` or `-n`.
13. **Never start a body or footer line with `something:`** unless it really is a footer
    token (`Closes:`, `BREAKING CHANGE:`). A body line beginning with `word:` is parsed as
    a footer and fails `footer-leading-blank`.

### Allowed types

| Type       | Use for                                                          |
| ---------- | ---------------------------------------------------------------- |
| `feat`     | a new feature                                                    |
| `fix`      | a bug fix                                                        |
| `perf`     | a change that improves performance                               |
| `refactor` | a change that neither fixes a bug nor adds a feature             |
| `style`    | formatting only — whitespace, missing semicolons, no code change |
| `test`     | adding or fixing tests                                           |
| `docs`     | documentation only                                               |
| `build`    | build system or dependencies (npm, angular.json, tsconfig)       |
| `ci`       | CI configuration and scripts                                     |
| `chore`    | anything else: tooling, configuration, scaffolding               |
| `revert`   | reverting a previous commit                                      |

### Allowed scopes

The list lives in `commitlint.config.mjs` and is enforced by the hook. Read it there; do not keep a second copy here. A new feature adds its scope to that file before its first commit.

---

## Branches and workflow

- One task per branch, named after the task id: `feat/BO-A02-folder-structure`.
- Create the branch from an up-to-date `main` before starting work.
- Do not commit directly to the default branch.
- Run `npm run build` before finishing a task, plus the spec files that cover what you
  touched. The full `npm test` suite runs in CI on every push and once in the release task
  before staging (`tasks and arc/company/PLAYBOOK.md`); do not run it for every slice.
- Keep the definition of done from `TASKS-PHASE-1.md` in mind; every task lists
  its acceptance criteria and test cases.

### Finishing a task

A task is finished when its acceptance criteria are met, its documentation and Storybook
entry are updated, and `npm run build` is green. Then **merge it into `main` and delete
the feature branch** — a finished task must not leave its branch behind, locally or on
the origin:

```powershell
git checkout main
git merge --ff-only feat/BO-<id>-<slug>
git push origin main
git branch -d feat/BO-<id>-<slug>
git push origin --delete feat/BO-<id>-<slug>
```

- Use `--ff-only` so history stays linear. If it refuses, the branch needs a rebase, not
  a merge commit.
- Use `git branch -d`, never `-D`, as the default. It refuses to delete unmerged work,
  which is exactly the check that the task really landed on `main`.
- Only if a branch's commits are deliberately superseded (wrong approach, abandoned
  spike) may you force it with `-D` — and then record the dropped SHAs in the commit or
  the task log first.
- **Commit and push immediately when the task is finished.** Do not start the next task
  while the previous task still has finished work uncommitted, locally or on the origin.
- If a merge or rebase produces a conflict, stop. Do not resolve it automatically, do
  not guess, and do not force-push. Report the conflicting files and the two sides to
  the user and wait for a decision.

## Documentation and Storybook are part of done

Every task, without exception, ships with documentation. Green code with no docs is an
unfinished task, and QA returns `CHANGES` for it.

- **Write in plain, fluent Persian.** Short sentences, everyday words, one idea per
  sentence. The reader is a developer who joins tomorrow and has never seen the feature.
  No machine translation, and no English word where a familiar Persian one exists. Keep
  the English half of an existing bilingual page, per the docs standard below.
- **Document the use case, the usage, and the reason.** Every entry follows the
  three-part standard in "The docs standard" below, including when NOT to use the thing.
- **Every added or changed component gets a Storybook story.** That covers shared
  components, layout pieces, and feature pages. The story carries `tags: ['autodocs']`,
  covers the empty, loading and error states the component actually has, and gets an MDX
  page when prose is needed.
- **Every added or changed service, guard, interceptor, token or model gets an MDX
  page** under `src/docs/core/`, following the directive/pipe pattern (`Meta title`
  matching the catalogue, no `autodocs`).
- **A task that changes no component or building block still changes documentation.**
  Update the page of the feature or shared piece it touches, so the reader of that page
  learns the new behaviour. Say in the task report which file carries it; "no docs
  needed" is not an answer.
- **Touching Storybook means building it.** `npm run build-storybook` must pass, and the
  changed story must render under `npm run storybook`.
- **Docs travel in the same branch as the code.** The task report lists the files that
  were updated and what each one teaches.

### The docs standard

Every entry has three parts, in this order:

1. **Use case**: when to reach it and when not to.
2. **How to use**: the public surface, with a Persian example.
3. **Logic**: why it is built this way, what a naive version breaks, and what is deliberately out of scope.

Pages are bilingual, Persian first: headings carry both languages and the prose appears twice. Code blocks appear once.

## Skipped work goes to the technical debt board

Anything this repository needed and did not get is debt. A task you could not start or
finish, a test or build you could not run, a check you skipped, a step blocked by a missing
dependency or environment: the reason does not cancel the work, and it must not stay
only in the chat or the task report.

- The board is `D:\digibit-market\website\tasks and arc\company\memory\technical-debt\debt.json`.
  It sits outside this repository; write through its CLI, never by rewriting the file.
- Add the entry under `backoffice` (or the area you actually touched) with the next free `BO-###` id
  and fill every field: task, what was skipped, why, what closes it, and a plain non-technical explanation (`--plain`). Do it before the task report.

  ```text
  node "D:\digibit-market\website\tasks and arc\company\memory\technical-debt\debt.mjs" add --owner fe --area backoffice --title "..." --task "..." --not-done "..." --reason "..." --close "..." --plain "..."
  ```

- Close your own entry only when the skipped work is done and verified, with
  `debt.mjs close BO-###`. Do not close another entry unless the user asks.
- Only append your item. Do not rewrite the board or another item.
- Record a disabled test, a red build you did not fix, a missing Storybook
  story or MDX page, a screen or state you could not finish, a skipped accessibility or
  responsive check, an unfixed QA or review finding, and any task you could not finish.
- An unrun full suite is **not** debt. It runs in CI and in the release task.
- Name the new entry id in the task report.

## Styling

Three layers, in this order of preference:

1. **Tailwind utilities** for layout and spacing, using the design tokens in
   `src/styles/tailwind.css` (`bg-light`, `dark:bg-background-dark`, `text-primary`, …).
   Prefer these over hand-written CSS.
2. **PrimeNG components** for widgets — tables, dialogs, buttons. They are themed by the
   shared preset in `src/app/core/digibit-preset.ts` (wired in `src/app/app.config.ts`), so they
   pick up the brand colour without per-component overrides.
3. **Component SCSS** only for what the first two cannot express.

Design reference is the Arino admin template; the extracted palette and layout are
recorded in `.workbuddy-ai/memory/MEMORY.md`.

### Sidebar menu is data, not markup

`src/app/layout/sidebar/menu.ts` exports `MENU` (typed by `menu.model.ts`). The sidebar template
iterates it, and `filterMenu` decides what a user sees: **never branch on permissions or hardcode
items in the template**. Add or reorder items by editing the array only.

Sidebar width is owned by the **container**, not by `Sidebar` itself: `w-72` lives on the
`<aside>` in `main-layout.html` (desktop) and on the drawer's panel body (mobile). The
sidebar is width-agnostic — its root is `w-full` and its host claims `width: 100%` beside
`height: 100%` — because the same component is reused in both places (BO-B04). A fixed
width on the component leaves a gap in whichever container is wider.

Menu routes are real children of `MainLayout` in `app.routes.ts`. `routerLinkActive` only
highlights a **matched** route, so a new menu item needs a corresponding route entry or it
will never highlight. Unmatched navigations throw `NG04002` unless a wildcard exists.

### Breadcrumb crumbs are route data, not markup

`BreadcrumbService` (`@core/services/breadcrumb`) walks the matched route chain on every
`NavigationEnd` and emits one crumb per node that declares `data.breadcrumb` — a Persian
string, or a `(params) => string` function for parameterised routes. The 404 wildcard
declares none, so no trail renders there (BO-B08 tc 9), and the service spec pins every
feature route to declaring one. Labels live in a separate field from `data.title` so a
page heading and its crumb can diverge. `<app-breadcrumb />` (in `@shared/components`) is
mounted by `PageHeader`; it is the only consumer.

### Permission filtering

Visibility is decided by `filterMenu(groups, permissions)` in `menu-filter.ts`, a pure function, so access rules are testable without a component. It drops unauthorised items and any group left empty, and never mutates `MENU`.

- Grants come from the `PERMISSIONS` signal. `AuthService` fills it from `/auth/me`; the default is **empty**, so a missing provider fails closed.
- An item with no `permission` is public to any signed-in user. That is how «پیشخوان» stays reachable for a zero-grant role. Do not "fix" it by adding a dashboard permission.
- `Permission` is a union in `menu.model.ts`, so a typo fails at compile time instead of silently matching nothing. A test pins the public list to just «پیشخوان».

**This hides navigation; it is not access control.** Feature routes declare `permissionGuard`, which blocks a direct URL, but the real boundary is server-side validation (`ARCHITECTURE.md §6`). Never treat a filtered menu as authorisation.

### Who is signed in

`CURRENT_USER` (`core/auth/current-user.token.ts`) is a `WritableSignal<SessionUser | null>`. `SessionService` (`@core/services/session`) wraps it as `user`, `initials` and `logout()`, and the topbar is its only consumer.

- `AuthService` is the read-only store facade over the two tokens: `user`, `permissions`, `isAuthenticated` and `pending` (BO-D04). Only `AuthService` writes `CURRENT_USER` or `PERMISSIONS`; components read the signals or use `SessionService` / `PermissionsService`.
- The default is **`null`, not a stub user**. An anonymous shell renders no profile menu; `@if (session.user(); as account)` enforces that.
- `AuthService.restore()` fills it before the first navigation. `logout()` clears it and navigates to `/login` with `replaceUrl: true`, so Back cannot reopen the panel.
- `toInitials` is pure: the first letter of the first two words. An empty name yields `''` and the avatar falls back to a blank circle.
- **Overriding the token in a story requires overriding `SessionService` too.** It is root-provided, so a root instance never sees a component-scoped override; the header then renders with no profile menu and nothing reports an error.

### Breakpoints — `lg` is 992px, not 1024px

`src/styles/tailwind.css` pins `--breakpoint-lg: 992px` in its `@theme` block, because the
task specs (e.g. BO-B05 tc 3) define the mobile/desktop split at **992px** while Tailwind
defaults that name to 1024px. Do not remove it.

The two layout affordances must change over at the _same_ width: the sidebar's `<aside>` is
`hidden lg:flex` and the topbar hamburger is `lg:hidden`. If they disagree, the band between
the two widths has **neither** — no sidebar and no way to open one. Verify breakpoint changes
in the **built** CSS (`dist/backoffice/browser/styles-*.css`), not just in source; Tailwind
emits a single `@media(width>=992px)` block and a stale 1024px query is easy to miss.

### Responsive rules (BO-B17)

The shell and the shared kit were measured at **320 / 375 / 768 / 1280 / 1920** across every
story. The result worth keeping: **nothing overflows horizontally at any width**, and the
rules below are what keeps it that way.

- **Touch targets are 44px on phones, 36-40px above.** A control that only exists to be
  tapped gets `max-sm:min-h-11` (or `max-sm:h-11 max-sm:w-11` for an icon button). Scoping it
  to `max-sm` is deliberate: a 44px toolbar button on a 1920px screen is a bigger button, not
  a better one. Do not raise the base size instead.
- **An icon-only button needs a box, not just an icon.** A bare `<i class="pi …">` inside a
  `<button>` inherits the glyph's size — the theme switch was **24×24** and the drawer close
  **16×24** before BO-B17. Give it `flex h-10 w-10 items-center justify-center` (or `h-11 w-11`
  where it is always a mobile control).
- **A truncating flex item needs `min-w-0`.** Flex items default to `min-width: auto` and
  refuse to shrink below their content, so `truncate` alone does nothing and the item pushes
  its siblings off-screen. `PageHeader` and `Topbar` both pair `min-w-0` with `truncate`; the
  topbar also uses `flex-1` to reproduce the reference's `justify-between`.
- **A table never scrolls the page.** Wrap it: `<div class="overflow-x-auto …"><p-table/></div>`.
  `overflow-x-auto` on `<main>` is the anti-pattern — it makes the whole shell scroll and
  hides the bug instead of fixing it.
- **Grids collapse on a named breakpoint, never on a container guess.** Stat cards are
  `grid-cols-1 min-[360px]:grid-cols-2 xl:grid-cols-4`; forms are `grid-cols-1` until `sm:`.
  The second step is 360px and not `sm` (640px) because BO-E02 tc 6 asks for **two columns on a
  phone**, and a phone is 360-430px — `sm:` leaves every one of them single-column. The base
  `grid-cols-1` still holds the 320px overflow floor the BO-B17 review measured. Verified in the
  compiled CSS: `@media (width >= 360px)` with a `grid-template-columns: repeat(2, …)` rule.
  `LoadingBlock`'s `cards` variant must declare the same three steps, or the skeleton reflows into
  a different shape than the content it stands in for.

### Page title (BO-B05)

`PageTitleService` (`core/services/page-title.ts`) owns the topbar heading. It listens on
`NavigationEnd` — not `NavigationStart`, where a lazy route's title is not resolvable yet —
and `startWith(null)` so the first paint is already correct.

- `readDeepestTitle()` walks `route.firstChild` because a feature route under `MainLayout`
  nests its title one or more levels down. It returns **`null`**, never the default, so the
  fallback `«پنل مدیریت»` is applied in exactly one place (`title`).
- Routes declare both `data: { title }` (read by this service, untyped by Angular) and
  `title:` (Angular's built-in `<title>` setter). Add both when creating a route.
- `Topbar.menuToggle` is an `output<void>()`; the layout listens to it to open the drawer. The
  topbar must not own drawer state or import the sidebar.

### Feature routes own their own definition (BO-E01)

Every feature owns its route file: `app.routes.ts` keeps one `loadChildren` line, and `features/<name>/<name>.routes.ts` owns the page, its resolver and its `data`.

- **Why `loadChildren` and not a statically imported resolver.** A `resolve:` entry pointing
  at an imported resolver pulls the resolver, its service and `ApiService` into the MAIN
  bundle, so every visitor downloads a feature's data layer to see the login page. With
  `loadChildren`, the feature is emitted as its own chunk.
- **The route fetches, the page renders.** A page with a service call in `ngOnInit` cannot be
  re-resolved, has to invent its own loading state, and drags HTTP into every test of the
  page. A page reads `ActivatedRoute.data` (as a signal via `toSignal`, not a snapshot —
  a retry replaces the snapshot).
- **A resolver returns `null` on failure; it never rejects.** A rejected resolver cancels the
  navigation (`NavigationError`), which on a deep link leaves a blank screen. `null` lets the
  page render its own error state with a retry, and the failure is still reported because the
  error interceptor toasts it.
- **Refetching needs TWO router settings, and missing either one fails silently.** (1)
  `navigateByUrl(url, { onSameUrlNavigation: 'reload' })` — otherwise the router drops a
  same-URL navigation as `NavigationSkipped` before any guard or resolver is considered.
  (2) `runGuardsAndResolvers: 'always'` on the route — otherwise the reused route is handed
  the previous route's already-resolved `_resolvedData` and the resolver never runs again.
  Both are in `Dashboard.retry()` / `DASHBOARD_ROUTES` with the source references.
- **`breadcrumb.spec.ts` and `page-title.spec.ts` exempt `loadChildren` routes.** Their "every
  feature route declares `data`" loops cannot see inside a lazy chunk. The labels are pinned
  by the feature's own spec instead, and the functional tests still navigate to the route and
  assert what the services actually read.
- **Feature models live in `features/*/models/`.** Only models two features agree on belong
  in `shared/models` (BO-C06) — a shared barrel that holds one page's schema becomes the whole
  backend.

### Known traps

These fail silently and have a verified cause. Read the area before changing it.

- **Nested `cdkDropList` needs explicit `cdkDropListConnectedTo`.** CDK shadows `CDK_DROP_LIST_GROUP` on every drop-list element, so a children list nested inside a root list has no group. Name every on-screen list by id, and mirror the render conditions so an id never resolves to nothing.
- **A PrimeNG switch writes its model before `onChange`.** To reject a toggle, call `toggle.writeValue(current)` as well as warning; a one-way `[ngModel]` otherwise stays flipped.
- **`[visible]` needs `visibleChange`.** Binding only `onHide` leaves Escape and the mask looking dead because the signal still says open.
- **`FormArray.controls` is a mutable array.** Returning it from a `computed` makes `Object.is` report unchanged and `@for` stops re-rendering. Return a copy and depend on a version signal.
- **A module constant in a field initializer can be undefined.** A file reachable from both the eager bundle and a lazy chunk may not be initialized when the component is constructed. Re-export it through a getter.
- **`null` and `[]` are different answers.** `null` is not loaded (skeleton); `[]` is loaded and empty. Rendering an empty state for `null` prints a false all-clear.
- **One formatter per kind of value.** Use the `toman`, `persianDate` and `persianDigits` pipes from templates, and `formatToman`, `formatPersianDate`, `formatDigits` from TypeScript. `TOMAN_UNIT` is the only currency word.
- **A custom element is `display: inline` until told otherwise.** `h-full` on the host does nothing without `display: block` on `:host`.
- **List state lives in the URL.** `page`, `size`, `sort` and filters are query params; Back and Forward mirror them. Write with `replaceUrl` and `queryParamsHandling: 'merge'`, and reset page 1 in the same update as a filter change.
- **Optimistic state lives above the fetched page.** Keep overrides in a map applied by a `computed`; drop one when the server returns the same value, and clear it on error. The response stays the source of truth.
- **The error toast belongs to the interceptor.** A mutation's error branch only rolls back; calling `toast.error` there reports one failure twice. Success toasts are component-owned.
- **A filtered empty is not an empty shop.** When a filter is active, offer to clear it; only the unfiltered empty state offers create.
- **One fact, one source.** A KPI and the list behind it must derive from one query or fixture; hand-written duplicates drift.
- **`models/` files are types only.** A runtime constant there can be hoisted into a shared async chunk and read as `undefined`; keep constants in a `.config.ts`, the component, or behind a getter.

### Production environment is checked only by a production build

`environment.prod.ts` is swapped in by `fileReplacements`, so `ng test`, `ng lint`,
`prettier` and `build-storybook` never compile it; `satisfies Environment` in the dev file
does not check the prod file. A production build once shipped broken this way. **Run
`ng build --configuration production` before merging anything that touches `environments/`.**

The `initial` budget in `angular.json` is a warning and an error ceiling. If a build fails
on it, measure the transfer size before raising the ceiling.

### Imports — let `lint:fix` decide

`eslint.config.js` uses `import-x/order` with `newlines-between: 'always'`. The trap:
path-aliased imports (`@core/*`, `@layout/*`, `@env/*`) are classified as **external**
alongside `@angular/*` and `rxjs`, because the plugin matches on the `@` prefix before it
consults tsconfig paths. So the correct shape is:

```ts
// one unbroken, alphabetised block — @angular, @core, @layout, rxjs together
import { Component } from '@angular/core';
import { PageTitleService } from '@core/services/page-title';

// blank line, then relative imports
import { Topbar } from './topbar';
```

That is the opposite of the usual "third-party / own code / relative" layout, and it is easy
to get wrong by hand. **Run `npm run lint:fix` rather than sorting imports manually.**

### RTL and logical properties

Never use physical `left` / `right` / `margin-left` / `padding-right`. Use the logical
equivalents so a stylesheet stays correct if `dir` ever flips:

| Instead of                       | Use                                           |
| -------------------------------- | --------------------------------------------- |
| `margin-left` / `margin-right`   | `margin-inline-start` / `margin-inline-end`   |
| `padding-left` / `padding-right` | `padding-inline-start` / `padding-inline-end` |
| `left` / `right`                 | `inset-inline-start` / `inset-inline-end`     |
| `text-align: right`              | `text-align: start`                           |

Tailwind already ships these as `ms-*`, `me-*`, `ps-*`, `pe-*` — **do not hand-write
utility classes for them.** `src/styles/_mixins.scss` holds only mixins (`flex-center`,
`flex-between`, `card-base`), not generated utilities.

Import the mixins per component with a relative path and a namespace:

```scss
@use '../styles/mixins' as m;

.card {
  @include m.card-base;
}
```

### Dark mode — one switch only

PrimeNG toggles via `darkModeSelector: '.app-dark'`, and `src/styles/tailwind.css` binds
Tailwind's `dark:` variant to the same class:

```css
@custom-variant dark (&:where(.app-dark, .app-dark *));
```

Add `.app-dark` to `<html>` to switch themes. **Do not** use `prefers-color-scheme` or a
second toggle — the two systems would then disagree and half the UI would stay light.

### Two styling gotchas

- **The PrimeNG preset cannot live in SCSS.** `@primeng/themes` ships `.mjs` entry points,
  so Sass `@use` cannot resolve it. Configure it in TypeScript (`core/digibit-preset.ts`, wired
  in `app.config.ts`). The app and `.storybook/preview.ts` import the same object, so the
  preview cannot drift back to Aura's near-black dark-mode fields.
- **Import Tailwind with CSS `@import`, not Sass `@use`.** Sass parses `@use`d files as its
  own syntax and strips the semicolons from Tailwind's `@theme` block. Sass also requires
  every `@use` to come before other rules, so `@use './styles/fonts'` goes first.

### Component selection - PrimeNG first

Before writing a widget, a menu, a dialog, a toggle or a table, check whether PrimeNG already
ships it. The rule, applied at the start of every task and checked in review:

- **Use the component before anything hand-rolled.** `p-dialog` for modals, `p-select` for
  dropdowns (never a native `<select>`), `p-toggleswitch` for booleans, `p-table` for tables,
  `p-tree` for trees, `p-menu` for popup menus, `p-tooltip` for hints, `p-toast` through
  `ToastService`. A hand-built copy of one of these is a finding, not a style choice.
- **Use the directive before the component wrapper.** `pInputText`, `pTextarea`, `p-iconfield` +
  `p-inputicon`, `pLoading`. The chrome (border, focus ring, dark mode) comes from the preset, so a
  `rounded-lg border …` class string beside it is a second copy that will drift.
- **Style through the preset, not around it.** Prefer PT (`[pt]`), the design tokens
  (`--p-tree-background`, `dt()` variables) or the documented extension point; `::ng-deep` and
  hand-written shadow DOM overrides need a line explaining why the preset cannot do it.
- **When PrimeNG's version cannot express the requirement, say so and take the nearest installed
  dependency.** `@angular/cdk` is already a dependency; do not add a new one for a widget PrimeNG
  covers. The exception must be written down here and in a code comment - a reviewer who cannot
  see the reason will read it as a mistake. Known exceptions:
  - **Category tree drag & drop (BO-G03)** uses `cdkDropList`, not `p-tree`: the page needs one
    drop container per level (roots + each parent's children) and `p-tree` exposes none; its
    toggler is also `tabindex="-1"`, its empty state prints English and its node template fought
    the 375px layout. The list markup is ours, the drag behaviour is CDK's.
- **If the PrimeNG component exists but is incomplete, extend it rather than replace it.** The
  `[pButton]` directive's `loading` does not disable the button natively, so `pLoading` sets the
  attribute on top instead of a new button component. Same pattern for a missing input: a small
  wrapper/directive, never a parallel widget.

### Forms are PrimeNG everywhere, and the pointer cursor is one global rule

Form controls render through PrimeNG, never as bare native elements. The preset owns the
field chrome (border, background, focus ring, dark mode), so a hand-rolled
`rounded-lg border …` class string on an input is a second copy of the theme that drifts
the day the preset changes. `FormField` already follows this; every feature template must
too.

- **Dropdowns are `p-select`.** A native `<select>` is not allowed — filter bars and
  page-size pickers included. The established field pattern: `inputId` matching the
  `<label for>`, `class="w-full"` plus `styleClass="w-full"`, and `appendTo="body"` so the
  overlay escapes an `overflow-hidden` card. Options are `SelectOption` `{label, value}`
  objects — and they must be a MUTABLE array; PrimeNG's `[options]` input is typed `any[]`,
  so a `readonly` one fails template type-checking (TS4104).
- **A filter that means "everything" declares an explicit «همه …» option with value `''`.**
  Do not reach for `showClear` instead: its clear button emits `null`, not `''`, and the
  URL contract drops empty strings, not nulls.
- **`[ngModel]` inside a `<form>` needs a `name` attribute** (or `ngModelOptions`
  `{standalone: true}`), or Angular throws NG01352. The filter bar binds `[ngModel]`
  one-way for the label and acts on `(onChange)` — the URL signal state stays the single
  writer.
- **Text inputs carry `pInputText`, textareas `pTextarea`**, and the long
  border/background/focus class strings are then DELETED, not kept beside the directive.
  RTL-only concerns stay in the class list (`dir="ltr"`, `text-left`, `font-mono`).
- **`pInputText` is a directive, so the component must import `InputText`.** A template
  that writes `pInputText` without the import compiles (unknown attributes are allowed),
  but the class list never arrives: the field loses its border and padding, and an
  iconfield glyph lands on the placeholder. The products search box shipped that way.
  The same trap applies to `pTextarea`, `p-select` and `p-iconfield` — an unknown
  _attribute_ is silent, an unknown _element_ is not.
- **A field with a leading icon uses `p-iconfield` + `p-inputicon`** (the products search
  box), not an absolutely-positioned `<i>` fighting the theme's padding.
- **Pointer cursor comes from ONE base-layer rule** in `src/styles/tailwind.css` (`a`,
  `button:not(:disabled)`, `[role='button']:not([aria-disabled='true'])`, `[role='tab']`).
  Do not sprinkle `cursor-pointer` utilities per element; disabled controls keep their
  per-template `disabled:cursor-not-allowed`.
- **Every new task applies this from the first template it touches**; touching an older
  page includes converting its controls. PrimeNG test note: the v21 Select puts `inputId`
  on the label `<span>` itself, so a spec asserts `#id.p-select-label` (same element), and
  drives values by emitting the component's `onChange` output.

### Fonts

**Payda** (FaNum variant, Persian digits) lives in `public/fonts/` and is served from the
site root, so reference it as `/fonts/…`, never `/assets/fonts/…`. Note there is no
Regular cut — Medium is registered for both 400 and 500 to stop the browser synthesising
a faux weight.

## PrimeNG — the known gaps

PrimeNG 21 is good but not complete, and two of its gaps have already cost this project
real time. Check here before assuming a PrimeNG input does what its name says.

### `[pButton]`'s `loading` does not disable the button

`ButtonDirective` has a `loading` input, and on its own it is **not enough** to satisfy
"a submitting button must be disabled". What it actually does
(`node_modules/primeng/fesm2022/primeng-button.mjs:415-424`):

```js
if (this.loading) {
  styleClass.push(
    INTERNAL_BUTTON_CLASSES.disabled /* 'p-disabled' */,
    INTERNAL_BUTTON_CLASSES.loading /* 'p-button-loading' */,
  );
}
```

It pushes **classes**, never the attribute. The directive declares no `disabled` input at
all, and its only host bindings are `p-button-icon-only` / `p-button-text`. `.p-disabled`
carries `pointer-events: none`, so a mouse click is swallowed and the button dims — but:

- the button **stays in the tab order** while it is working, and
- **Enter / Space** still fire the click handler.

A keyboard user can therefore submit the same form twice. PrimeNG's own `p-button`
_component_ binds `[disabled]="disabled || loading || buttonProps?.disabled"`, so
"loading implies disabled" is clearly the intended contract; the directive is just the
leaner API. **Use `pLoading` (`src/app/shared/directives/loading.directive.ts`)**, which
sets the native property — do not bind `[pButton] [loading]` on its own.

### `p-skeleton` is `aria-hidden` and its inputs do not reflect

Two consequences that matter when testing or documenting it:

- The host hard-codes `attr.aria-hidden: "true"`. A skeleton can never announce itself, so
  any loading region needs its own `role="status"` wrapper.
- `animation`, `shape` and the rest are **inputs**, so a property binding
  (`[animation]="'none'"`) sets the input and writes **no DOM attribute**. What you can
  assert on is the class the style function emits — `p-skeleton-animation-none` for
  `animation: 'none'`, `p-skeleton-circle` for `shape: 'circle'`
  (`primeng/fesm2022/primeng-skeleton.mjs:16-21`). A selector like
  `p-skeleton[animation="none"]` matches nothing and is the trap.

## Naming — one convention, applied everywhere

The rule comes from Angular 21's own style guide (`angular.dev/style-guide`) and the CLI
default: **the file name mirrors the class name, and neither carries a type suffix that the
folder already states.**

| Thing                | Convention                                                 | Example                                           |
| -------------------- | ---------------------------------------------------------- | ------------------------------------------------- |
| Component file       | `feature-name.ts` + `.html` + `.scss` + `.spec.ts`         | `shared/components/page-header/page-header.ts`    |
| Component class      | no `Component` suffix                                      | `export class PageHeader`                         |
| Service / state file | `thing.ts` — the `services/` folder already says "service" | `core/services/api.ts`                            |
| Service class        | keeps `Service`; it stays distinct from a same-named model | `export class ApiService`                         |
| Models               | keep `.model.ts`                                           | `shared/models/sort-state.model.ts`               |
| Other qualifiers     | only where two files share one folder                      | `sidebar-drawer.state.ts`, `permissions.token.ts` |

Why the split: dropping `Service` from `BreadcrumbService` would collide with a `Breadcrumb`
component or a `Breadcrumb` model — the classic "same name, two meanings" trap that makes an
import need an alias. Putting the role on the class and leaving it off the file gives short
paths and unambiguous identifiers at once. The same reasoning renamed the model that backs a
crumb to `BreadcrumbItem`, freeing `Breadcrumb` for the component.

Consequences worth remembering:

- Functional interceptors are `error-interceptor.ts` (hyphen, as `ng g interceptor` writes
  them), **not** `error.interceptor.ts`.
- A spec name always matches the file under test: `api.ts` → `api.spec.ts`.
- A rename is a `git mv`, never delete + create — history has to survive it.
- `npm run lint:fix` owns import order, so a rename never needs hand-sorting.

## Shared models

`src/app/shared/models/` holds only types used by **more than one feature**. A model that
belongs to a single feature lives in `features/<name>/models/`. The rule matters because
the architecture forbids a feature importing from another feature: anything two features
both need must be promoted to `shared/`.

| File                     | Holds                                                           |
| ------------------------ | --------------------------------------------------------------- |
| `api-response.model.ts`  | `ApiResponse<T>`, `PageMeta`, `Page<T>`                         |
| `api-error.model.ts`     | `ApiErrorBody`, `ApiError` (class)                              |
| `id.model.ts`            | `EntityId`, `BaseEntity`                                        |
| `select-option.model.ts` | `SelectOption<T>`, `toOptions()`                                |
| `sort-state.model.ts`    | `SortState`, `SortOrder`, `fromPrimeSort()`, `toPrimeSort()`    |
| `status.model.ts`        | `Activable`, `ACTIVE_LABELS`                                    |
| `status-badge.model.ts`  | `OrderStatus`, `TicketStatus`, `CommentStatus`, `*_STATUS_META` |

Three conventions worth keeping:

- **`Page<T>`, not `PagedResult<T>`.** `TASKS-PHASE-1.md` calls the paged envelope
  `PagedResult<T>`; this repo uses `Page<T>`. Same shape, and it matches the `PageEvent`
  vocabulary PrimeNG already puts in the stack. Keep one name — do not add an alias.
- **Status labels and badge colours live in one map.** `ORDER_STATUS_META` is read by the
  orders list, the orders detail page, the dashboard widget and the invoice. Editing a
  label there changes it everywhere; never inline a Persian status string in a template.
- **Dates are UTC milliseconds** (`number`), per `ARCHITECTURE.md §5`. Convert to Jalali
  only in the presentation layer, via the shared pipes in BO-B16.

Barrel rule: `export type { … }` for interfaces and unions, plain `export { … }` for
classes, functions and constants. `isolatedModules` is on, so mixing them is a compile
error rather than a warning.

## Local tooling

Formatting is applied automatically to staged files by the `pre-commit` hook
(Husky + lint-staged), and commit messages are validated by the `commit-msg` hook.

### E2E and CI (BO-P06, P08, P09, P13)

- **Playwright owns the server.** `playwright.config.ts` starts `npm start` and reuses an already
  running one locally; `CI=true` changes retries/workers and never reuses.
- **The product wizard advances only when the tab is valid.** A spec fills the main tab, picks a
  category, adds one complete variant, then walks to inventory where `[data-save]` exists.
- **CI is `.github/workflows/ci.yml`:** lint, format check, `tsc -p tsconfig.app.json`, unit tests and the production build. The e2e job checks out the backend at the commit pinned in that file and runs Playwright against the real API on port 5072.

## Storybook

Storybook is the catalogue for shared components, layout and non-visual building blocks. A component is not done until its story renders and `npm run build-storybook` passes.

- Start it with `npm run storybook`. `storybook dev` fails because this setup reads an Angular target, not `.storybook/main.ts`.
- On Windows the dev server needs `.storybook/webpack-context-include-fix.ts`. The static build does not use the context module, so check both.
- Docs pages are bilingual, Persian first, and follow the docs standard above.
