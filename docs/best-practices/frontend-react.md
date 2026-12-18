# Frontend best practices — React + Vite tests + Tailwind

Conventions for `frontend/` in this repo (React 18, Vite 6, React Router 6,
Tailwind 3, Vitest). Match the existing components.

## Components

- Function components + hooks only. One component per file; `PascalCase.tsx`.
  The single exception is `src/components/ErrorBoundary.tsx`: React 18 exposes
  `getDerivedStateFromError` / `componentDidCatch` to class components only and
  offers no hook equivalent. Don't take it as licence for a second class
  component — anything else belongs in a function component.
- Pages live in `src/pages/`, reusable pieces in `src/components/` (grouped by
  area: `pipeline/`, `pitch/`, `meetings/`, `assessments/`), with the cross-area
  primitives — the `Combobox`, `OptionSelect` and `formStyles` fields share, the
  `SaveBar` a form's actions sit in, the `FormError` that reports a refused
  submit, and the `TableScroll` every list table sits in — in `ui/`. A `ui/` primitive depends on nothing outside `ui/`; that's what
  keeps it reusable across areas.
- **Name a control with `aria-label` on the control itself, not with a visually
  hidden `<label>`.** `sr-only` is `position: absolute`, and `overflow` clips a
  descendant only when the container is also an ancestor of that descendant's
  containing block — so a hidden label with no positioned ancestor keeps its
  static position and widens the page to reach it, escaping any scroll container
  it sits in. The hidden label buys nothing in exchange: it cannot be clicked,
  which was its one advantage over `aria-label`. Queries by accessible name see
  no difference, so no test will tell you. Before wrapping existing markup in a
  scroll container, grep the subtree for `sr-only`, `absolute` and `fixed`.
- Interactive elements are native controls or carry the matching role and
  keyboard handling; no `<div onClick>` in new code (A4).
- Keep data-fetching in the page/container; pass plain props to presentational
  children (e.g. `KanbanColumn` → `PitchCard`). Fetched data is a cache of the
  server, refetched rather than edited in place, and anything a user would
  bookmark or reach with the back button (the selected record, filters, tab,
  search query) lives in the URL (A7).
- Where a create and an edit page share fields, the fields live in one
  presentational, fully controlled component that renders no `<form>` and no
  submit, beside a pure module holding the blank form, the pre-fill from the API
  and the payload. Each page owns its `<form>`, its request and its errors.
  `PitchFormFields` with `pitchForm.ts` and `MeetingFormFields` with
  `meetingForm.ts` are the two instances.
- A new dependency states its size cost in the plan (A6).
- Don't bypass a named helper in an effect (calling the setter directly) to keep
  its dependency array short — that duplicates the behaviour the helper owns.
  The dependency array itself is checked by `react-hooks/exhaustive-deps`.
- Wrap page content in the shared `Layout` + `PageHeader`. `Layout` is the app
  shell: it owns the navigation drawer's open/closed state, the mobile app bar
  and the backdrop, and positions the sidebar. While the drawer is open the
  shell also owns focus: it moves focus in, wraps Tab inside the drawer, makes
  `<main>` `inert`, and hands focus back to the menu toggle on every close
  route. `Sidebar` is
  presentational — it
  renders the nav items and user block, and takes an `onNavigate` callback the
  shell uses to close the drawer on a destination choice. Navigation behaviour
  is tested at the shell seam (`components/__tests__/Layout.test.tsx`, plus
  `Layout.browser.test.tsx` for what only a browser can see); page tests replace
  `Layout` with a plain wrapper, so they never see the drawer.
- **Every page renders its own `Layout`, so navigating remounts the shell.**
  Anything the shell holds — drawer state, the element that has focus — is gone
  on the next page. A shell test that wraps fixed children in one `Layout`
  never navigates away from it and passes over that; render two page
  components on two routes, as `renderPages` in the shell test does. Two routes
  whose elements are both a bare `<Layout>` do not remount either: React keeps
  an element of the same type in place.

## Routing

- Routes are declared in `App.tsx`. Authenticated routes are wrapped in
  `ProtectedRoute` (redirects to `/login` when there's no token).
- **Admin-only routes need their own guard**, not just `ProtectedRoute` — a
  client redirect is UX, and must be backed by a server `403` (see security note).
- Use `useNavigate()` for programmatic navigation and `<Link>` for anchors.

## Talking to the backend

- **All HTTP goes through `src/services/api.ts`.** It's a preconfigured axios
  instance (`baseURL: '/api'`) with interceptors that attach the bearer token and
  redirect to `/login` on `401`. Never call `fetch`/`axios` directly in a
  component.

```tsx
import api from "../services/api";
import { apiErrorMessage } from "../services/apiError";

const load = useCallback(() => {
  setLoading(true);
  setError(null);
  void api
    .get<Pitch[]>("/pitches", { timeout: 10_000 })
    .then(({ data }) => setPitches(data))
    .catch((err: unknown) =>
      setError(apiErrorMessage(err, "Could not load pitches")),
    )
    .finally(() => setLoading(false));
}, []);

useEffect(load, [load]);
```

- Design all four states of a data-fetching view: loading, error, empty and
  loaded, each with a test (A5). The loading state ends: pass a `timeout` so a
  hung request becomes the error state (the shared client sets none, which is
  grandfathered under A5). The error state offers a retry that calls `load`
  again, and the empty state has copy, not a blank frame.
- For optimistic updates (e.g. moving a Kanban card), update local state first,
  fire the request, and **revert on failure** — see `pipeline/moveStage.ts`.
  A second way to make the same change reuses it rather than growing its own
  copy.

## Errors

Two handled paths, and they don't overlap:

- **A failed API call** inside a component is expected. Catch it, turn it into
  text with `apiErrorMessage(error, fallback)` from `services/apiError`, and
  render it in the page's error state.
  - **On a form submit, that state is `FormError`** (`useFormError` plus
    `<FormError>` from `components/ui/FormError`), and so is the form's own
    pre-submit check — not a hand-rolled banner. The banner sits above the
    first field and on a phone the save is tapped screens below it, so a
    message that only rendered there would be off-screen: the user taps save
    and nothing happens. `FormError` carries `role="alert"` and scrolls itself
    into view on every report, clear of the sticky app bar. Each report is a
    fresh object, so the same message twice still scrolls the second time; a
    `string` in `useState` cannot.
- **An uncaught render error** is a bug. `ErrorBoundary`, mounted in `main.tsx`
  above the router and `AuthProvider`, replaces the blank page with a fallback
  and calls `reportClientError` to `POST /api/client-errors`, which _attempts_ to
  put the failure in the backend's log stream. That call never throws, never
  retries and ignores a second report while one is in flight — reporting must not
  be able to cause a second failure. A `401` on that request specifically does
  **not** trigger the usual redirect to `/login`; one render error must not
  become a surprise logout.
- **Neither path covers** a throw from an event handler, a `setTimeout` callback
  or an unhandled promise rejection: a boundary only catches errors thrown during
  render, and those failures currently reach nothing but the browser console.
  Handle them where they happen until window-level listeners exist.

- The report sends `window.location.pathname`, **never `location.href`**: the
  sign-in redirect carries a live JWT in `?token=`, and the report is written to
  the backend log at `ERROR`. That is politeness, not the control — the browser
  cannot be trusted with it, so the backend redacts credential-shaped values from
  every field of the report on the way in (`app/core/redaction.py`). Don't rely on
  it either: a message or stack still shouldn't be built out of secrets.
  Every field is capped to the backend's schema limit
  (message, url, stacks and the correlation id) — over the cap the whole report is
  a `422`, and losing the report is worse than losing its tail.
- `getLastRequestId()` returns the `X-Request-ID` of the most recent response. It
  is **best-effort**: with concurrent requests the last id may not belong to the
  call you have in mind. Good enough for "what happened just before the crash",
  wrong for a per-request banner — don't wire it into `apiErrorMessage`.

The report reaching the log stream is **best-effort, not a guarantee** — the
endpoint is authenticated, so a crash on the login page before a token exists is
rejected, and a report can be dropped by a network failure or by the reload that
follows. So the fallback states the outcome only once observed (reporting /
reported with the reference / could not be reported), never in advance. Its
reference is the id the `202` returns for the record just written, which is why
one shows even when no earlier request had been made; `getLastRequestId()` is
only the fallback for a report that produced none. The fallback's third action
clears `token`/`user` from `localStorage` and navigates to `/login`: reloading
and the dashboard link are both same-origin loads that re-run `AuthProvider`'s
`localStorage` parse, so neither escapes a crash caused by a corrupted session.

**A promise you fire and forget still needs a rejection branch.** `componentDidCatch`
chained `.then()` onto the report with no `.catch()`. Every assertion about it passed —
the session survived, no redirect fired — but the rejection escaped as an unhandled
one, which Vitest reports as an error and which fails `npm test` on the exit code
while every test still reads green. It also left the fallback stuck on "Reporting
this problem…" forever, the one thing that section says it must never do. `void
promise.then(...)` is not fire-and-forget; `void promise.then(...).catch(...)` is.

Testing a boundary needs **two** suppressions, not one: spy `console.error`
(React logs every error it catches) _and_ cancel the window `error` event React's
dev build re-throws. `clearMocks` calls `mockClear()`, which does not uninstall a
spy — restore the console spy explicitly in `afterEach` or it stays stubbed for
the rest of the file.

`mockClear()` doesn't drop an implementation either: a `mockReturnValue` set in
one test survives into the next, so restate each mock's default in `beforeEach`
instead of relying on the following test to overwrite it. Module-level state
(`services/api.ts` keeps the last request id in a module variable, mutable module
state grandfathered under C2) survives too —
`vi.resetModules()` plus a dynamic `import()` in `beforeEach` gives each test a
fresh module. A test file whose result depends on its own order is a trap for
whoever inserts the next test.

## Auth & roles

- Read auth from `useAuth()` (`AuthContext`): `{ user, token, login, logout }`.
  `token`/`user` persist in `localStorage`.
- **Role-based UI gating is UX only, not security.** `user.role` comes from
  `localStorage` and is trivially editable. Hiding a button (`user.role === 'admin'`)
  improves the experience but the backend must independently reject the action.
  Never treat a hidden control as a protected one.

## Tailwind

- Utility-first: compose classes in `className`; avoid custom CSS. The only global
  stylesheet is `src/index.css` (Tailwind directives + print styles) — extend it
  only for cross-cutting concerns like print.
- **Hide from paper by intent, never by element type.** A control that does
  nothing on paper carries `print:hidden` where it is written — on the control,
  or on the row or slot that holds only controls (`PageHeader`'s action slot
  already does). Never add an element selector (`button`, `select`, `a`) to the
  print stylesheet: a `<select>` _is_ its value, a pressed toggle _is_ the
  choice, and a row that navigates _is_ the record, so hiding the element type
  drops data while the label above it still prints. Hide the whole of what the
  control leaves behind, not just the control: an actions column hides its
  header and every cell, a card that holds only a control hides the card, and
  a glyph that only signals an affordance (a disclosure caret) hides itself. A
  hidden control whose _state_ shapes what prints — a filter — is restated as
  text that only paper shows. **Check:** printing a filled-in form, a detail
  page or a filtered list shows every value the screen shows and nothing a
  reader could only click; assert it in the browser suite with
  `emulateMedia("print")` and `checkVisibility()`.
- Use the brand palette from `tailwind.config.ts`: `navy` (primary, 50–950) and
  `amber` (accent). Prefer these over raw Tailwind colors for brand surfaces;
  semantic states (red/green) are fine for errors/success.
- Conditional classes via template strings; keep the conditional at the end:
  ```jsx
  className={`px-4 py-2 rounded-lg ${isActive ? 'bg-navy-800 text-white'
                                              : 'text-navy-200 hover:bg-navy-800/50'}`}
  ```
- Match spacing/rounding/border conventions of neighbouring components
  (`rounded-xl border border-navy-100`, `text-sm`, etc.) for visual consistency.
- Use `capitalize` / `line-clamp-*` utilities rather than transforming data.
- A data table goes inside `components/ui/TableScroll`, which scrolls it sideways
  on a narrow screen instead of letting it push the page past the viewport, and
  stops clipping on paper so the print-out is unchanged. Tables are not
  restructured into card stacks — the print stylesheet keeps rows whole and
  repeats the header on each page.
  A scroll container clips on **both** axes, so anything that opens out of a row
  must claim its own flow room inside the container — `TableScroll` knows nothing
  about its content. `Combobox` does this: while its list is open it renders a
  spacer the height of that list, but only when an ancestor actually clips
  overflow. Everywhere else the list overlays what follows. A shared primitive's
  fix for one context runs in all of them, so **assert the other half too** — the
  layout below an open list stays put where nothing clips it.
- **Every sideways scroller needs a print answer, not just tables.** Paper has
  no scrollbar: whatever sits past the page edge of an `overflow-x-auto` box is
  not shrunk or wrapped, it is dropped. Give the container
  `print:overflow-visible`, and if its content is wider than a page even then,
  reflow it for paper — the pipeline board wraps its stage columns with
  `print:flex-wrap`. **Check:** each item of the scroller lies inside a 360px
  viewport under `emulateMedia("print")`.
- `components/ui/SaveBar` holds a form's actions and pins them to the bottom of
  the viewport below `md`, so a save is reachable from the first screen of a
  form several screens long; at `md` and up it is a plain `flex gap-3` row. It
  adds `env(safe-area-inset-bottom)` to its bottom padding — `index.html`
  carries the `viewport-fit=cover` that makes that inset resolve — and hides
  itself on paper, which matters when the print comes from a phone: paper is
  wider than `md`, so at a desk the band has already gone.
  - It paints `bg-gray-50`, the background `index.html` puts on `<body>`,
    because a transparent bar lets the form scroll through it. A form inside a
    white card would need a different surface.
  - At `md` it adds no padding of its own, so **the form spaces the actions
    away from the last field, the way it spaces everything else**. A primitive
    that shipped one page's spacing to every other page is the bug this avoids.
  - It has to be the form's last child, or it floats over whatever follows.
    `AssessmentCreatePage` ends with an explanatory `<p>` after its actions,
    which has to move above them before that form can adopt it.
  - **`PitchCreatePage`, `PitchEditPage` and `MeetingCreatePage` use it**;
    the assessment form and the meeting detail page's edit form still carry
    bare action rows and are the ones to convert next.
- **A grid of form inputs stacks to one column at phone width** and takes its
  columns only from a breakpoint up. Side by side at 360px, a date input or
  select is too narrow to use. Read-only value grids and stat tiles have no
  inputs, so they can keep their columns.

## Unit tests (Vitest + React Testing Library)

- Config: `vitest.config.ts` (jsdom, `globals: true`, setup `src/test/setup.ts`
  which imports `@testing-library/jest-dom`). Because `globals` is on, `describe`/
  `it`/`expect`/`vi` need no import.
- Location: co-located `__tests__/` next to the component under test.
- **One behaviour per test.** Each test should have one reason to fail; if you're
  rendering multiple times with different state in one test, split it. This applies
  especially to role-gated UI: write one case per role, not one test covering all
  roles. Where cases differ only in data — a list of field labels, nav links or
  stages — use `it.each` rather than a `for` loop inside a single `it`, so the
  report names the failing item instead of the whole test.
- **Assert whole lists, not per-item presence,** when the test claims to cover a
  vocabulary. `getByRole("option", …)` per value still passes once an extra value
  appears, so it can never mean "exactly"; compare the rendered list to an expected
  array instead. Spell that array out rather than deriving it from the constant the
  component renders — a test built from the same source as the code under test
  cannot fail when that source changes.
- **Mocking the network today means mocking `src/services/api`.** That is a
  mock of the project's own code, grandfathered under C3: existing tests use it,
  and a new test doesn't add to the pattern without recording the exception in
  its plan. This is what the existing pattern looks like:

```jsx
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import api from "../../services/api";

vi.mock("../../services/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

beforeEach(() => vi.clearAllMocks());

it("removes a row after confirming delete", async () => {
  api.get.mockResolvedValue({ data: [{ id: "1", name: "Acme" }] });
  api.delete.mockResolvedValue({ data: { detail: "deleted" } });
  render(<OrganisationsPage />); // wrap with providers/router as needed

  await screen.findByText("Acme");
  await userEvent.click(screen.getByRole("button", { name: /remove/i }));
  await userEvent.click(screen.getByRole("button", { name: /confirm/i }));

  expect(api.delete).toHaveBeenCalledWith("/organisations/1");
  await waitFor(() =>
    expect(screen.queryByText("Acme")).not.toBeInTheDocument(),
  );
});
```

Guidelines:

- Query the way a user perceives the UI: `getByRole`, `getByText`, `getByLabelText`
  — avoid test-ids unless there's no accessible handle.
- Use `findBy*` / `waitFor` for anything after an async resolve; use
  `queryBy*` to assert absence.
- **A removal leaves no test behind.** On a deletion, an absence assertion may
  drive the red phase, but delete it with the code it removed. What survives is
  the ADR saying why the thing is gone and the tests of behaviour that _remains_
  (the layout around a removed card, a migration's drop and its downgrade). Keep
  an absence test only where something could silently recreate the thing, such as
  a generated artifact or a permission that fails open. A test naming a route or
  string no source file contains reads like a clue to something that isn't there.
- Drive interactions with `@testing-library/user-event`, not raw `fireEvent`.
- **Testing role-gated UI:** render inside the real `AuthProvider` with the stored
  `user` seeded for each role, and assert presence/absence of controls (this
  validates the UX, while the backend test validates the actual security
  boundary). Mocking `useAuth` is a mock of the project's own code and isn't
  grandfathered (C3).
- **Router-dependent components:** wrap in `<MemoryRouter>` (and `initialEntries`
  for route-guard tests), or mock `useNavigate` from `react-router-dom` to assert
  navigation.
- **Drag-and-drop:** `@hello-pangea/dnd` is aliased to a stub (`src/test/mocks/dnd.ts`)
  in `vitest.config.ts`; test the stage-change _handler/callback_, not the drag
  physics.
- **Assert on what the component rendered or the helper sent, not on what the test
  arranged.** A mock's own return value, a stubbed prop echoed back, or a fixture's
  own contents will all pass against a gutted implementation. When you assert a
  request was made, assert the payload the code built — not the object the mock was
  primed with. The check to apply: if you deleted the behaviour, would this fail?
- **Assert the requirement, not a consequence of today's data.** "Every chip is
  fully on screen" holds for any content that meets it; "the chips wrap onto more
  than one line" holds only while today's labels happen to be long. Counts, row
  totals and orderings the spec doesn't state (`lines.size > 1`, `toHaveLength(n)`
  for a literal `n`) are suspect. Ask whether the test would still pass if the
  content changed but stayed correct.

## Real-browser tests (Vitest browser mode)

There are two suites, and which one an assertion belongs in is decided by whether
it depends on CSS — not by how important it is.

| The assertion is about                                              | Seam                             |
| ------------------------------------------------------------------- | -------------------------------- |
| Rendered text, roles, accessible names, `aria-*` state              | jsdom (`npm test`)               |
| What `inert` withholds — from focus, and from assistive technology  | browser                          |
| What a handler did — navigation, a callback, a request payload      | jsdom                            |
| Which items a list contains, and role-gated presence/absence        | jsdom                            |
| Stacking order — whether a control is actually reachable by pointer | browser (`npm run test:browser`) |
| `print:` rules and anything else inside a media query               | browser                          |
| Breakpoint gating: what a 360px viewport shows                      | browser                          |
| Measured geometry — touch-target size, overflow, scroll width       | browser                          |
| What a _touchscreen_ does, as opposed to a mouse                    | browser                          |

- **jsdom has no layout engine and applies no stylesheet.** It cannot see any of
  the right-hand column, so an assertion put there does not fail — it passes
  vacuously. Don't grow the jsdom suite towards layout; move the assertion.
- Config `vitest.browser.config.ts`, Chromium via Playwright. Files are
  `*.browser.test.tsx` beside their jsdom neighbours; `vitest.config.ts` excludes
  that glob so the two run side by side.
- **A viewport belongs to a browser instance, not to a test.** Nothing in a test
  can resize it — Playwright's `setViewportSize` addresses the top-level tester
  page, not the iframe the component renders in, and the `page` object exposes no
  setter. So a second width is a **second instance with its own glob**: the
  default one runs at the 360px design floor, and `*.desktop.browser.test.tsx`
  runs at 1024px, clear of every breakpoint. Put the narrow and wide halves of a
  responsive rule in the two files and both halves get a regression guard;
  `PitchFormFields` is the worked example. The boundary pixel itself still has no
  instance, so a rule that turns on at exactly `sm` is still a manual step.
- **`css: true` is load-bearing.** Vitest stubs CSS imports out by default, and a
  browser suite without the stylesheet asserts nothing while still passing.
- Drive interaction with `userEvent` from `vitest/browser`, not
  `@testing-library/user-event`. Only the former issues a real click, and a real
  click is what fails when something is painted over the control — the dispatched
  kind flips the handler regardless and is why this class of bug shipped.
- Query with `page.getByRole(...)`; use `expect.element(...)` so assertions retry.
- **"Visible without scrolling" is two facts: inside the viewport, and not
  painted over.** A sticky app bar or a pinned `SaveBar` covers a box whose
  rect is on screen. `test/unobscured` checks both, probing with
  `elementFromPoint` inset from the edges — hit-testing honours `border-radius`,
  so a probe in a rounded corner lands on whatever is behind it.
- **No role query honours `inert`** — not Testing Library's, not Vitest's
  `page.getByRole`, not Playwright's aria snapshot — so asserting an inert control
  is absent waits out the timeout and fails. Ask Chromium instead:
  `commands.accessibleNames()` returns the names in the test frame's real
  accessibility tree. Pair the absence with a case where the name is present,
  so the command cannot pass by seeing nothing.
- **Assert what renders, never how long it takes.** The setup file zeroes
  transition and animation durations; no test should wait one out. The
  exception is a transition that is itself behaviour: transitioning
  `visibility` from `hidden` starts at `hidden`, so a focus moved in on the same
  frame is refused — and with durations zeroed the test passes over it. Put the
  duration back on that one element (`style.setProperty(...,"important")`) in
  the test that covers it.
- A `scrollWidth` assertion measures one box's scrollable overflow, so be sure it
  is the box that can grow. `fixed` boxes contribute to nothing, which is why it
  cannot catch an over-wide drawer or modal; an `absolute` box contributes to its
  containing block's, which is the page when it has no positioned ancestor. Read
  `documentElement.scrollWidth` as well as `body`'s — they disagree exactly when
  something has escaped.
- **Inside an `overflow-hidden` box, measure against the box.** It clips what
  runs past its edge, so the page still fits and a viewport check passes over
  text that is cut off. Compare against the clipping box's own rect.
- **Give a layout fixture more than one row.** Editing the only row of a table
  replaces every cell's text with inputs, the columns collapse to fit them, and
  the far side lands back inside the viewport — so an overflow assertion passes
  with nothing to stick out past. One row tests the narrow case, not the real one.
  Size the fixture from the endpoint that fills it: read the route's bound (a
  `[-12:]` slice, a page size, a limit) and use that many. And a `flex-1` item that
  must shrink also needs `min-w-0` — its default `min-width: auto` refuses to go
  below its content's width, so twelve columns can overflow a card that two fit
  in. Measure (`scrollWidth` against `clientWidth`) before editing the stylesheet.
- Don't duplicate the jsdom suite here. The browser suite asserts that navigation
  items are big enough to tap; _which_ destinations exist stays in jsdom.

### Touch

The context sets `hasTouch`, so a tap can be dispatched for real rather than
approximated with a click. This matters wherever a handler is wired to a mouse
event: a tap fires `pointerdown`, `touchstart`, `pointerup`, `touchend` and only
_then_ the compatibility `mousedown`, so anything racing a blur is being asked to
work off an event that arrives after the finger has lifted.

- `commands.tap(selector)` is a real tap. `userEvent.click` is a mouse and will
  pass where a finger fails.
- `commands.touchDrag(from, to)` is a finger that rolls between touchdown and
  lift — a tap Chromium still counts as a tap.
- Both take coordinates **as the test frame measures them**; `touchDrag` adds the
  tester iframe's own offset back before handing them to CDP, because CDP
  addresses the top-level page.
- `hasTouch` on its own is enough. It already reports `pointer: coarse`,
  `hover: none` and `maxTouchPoints: 1`, and the tester page already carries
  `width=device-width`, so adding `isMobile` changes nothing measurable — it does
  not change the user agent either.
- **Playwright cannot emulate Android.** Its device descriptors (`devices['Pixel
5']`) are Chrome device emulation — a user agent, a viewport and these same two
  flags — and its `_android` API is an adb client that drives a real phone or
  emulator rather than providing one. Neither gives a soft keyboard.
- **A finger cannot scroll an `overflow-auto` box inside the page.** Neither raw
  touch drags nor CDP's synthesized scroll gestures reach the tester iframe, so
  the box stays where it is however convincing the gesture looks. Don't read that
  as a component bug.
- **A wheel can.** `commands.scrollX(selector, by)` hovers the element and turns
  a mouse wheel, which Playwright does route into the frame. A wheel is not a
  finger, but a clipped box refuses it exactly as it refuses a finger, so it
  still tells a table that scrolls apart from one that merely hides its last
  columns. Assigning `scrollLeft` tells them apart from nothing: a clipped box
  scrolls from script just as well as a scrolling one.
- There is **no soft keyboard** in headless Chromium, and `page.setViewportSize`
  does not reach the tester iframe either, so neither the keyboard's focus
  behaviour nor the viewport it steals can be asserted. Route those to a manual
  step.

Where behaviour depends on CSS and no test can reach it, write the manual step
down with its viewport and expected result. "Untestable" describes a toolchain,
not a behaviour, and recording it as the latter is what stops the gap closing.

### Manual steps

Checks no suite here can reach. Run them on a real device or the Android
emulator when touching the component named.

| Component           | Step                                                                                                         | Viewport / device                                  | Expected                                                                                                                                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Combobox`          | Tap the field to raise the soft keyboard, then tap an option                                                 | Android, any phone size                            | The keyboard opening does not close the list; the tapped option is committed                                                                                                                                          |
| `Combobox`          | With the soft keyboard up, open a list longer than the space above it and scroll to the last row             | Android, any phone size                            | The list is reachable and scrolls; it is not rendered behind the keyboard                                                                                                                                             |
| `TableScroll`       | Print a list page (pitches, contacts, organisations, assessments, meetings, reports, admin, pipeline) to PDF | Desktop Chrome                                     | Every page prints exactly as it did before the table gained its scroll container                                                                                                                                      |
| `SaveBar`           | Open a form that uses it and look at the pinned bar                                                          | iOS Simulator, or the **installed** app on Android | The buttons clear the gesture bar. An ordinary Android tab reports the inset as 0 — only the installed edge-to-edge window exposes one, so a browser tab is a false pass. Headless Chromium reports 0 at any viewport |
| `PitchCreatePage`   | Create a pitch against the running stack, raising the soft keyboard for every field it has                   | A real phone, or the Android emulator              | Nothing the keyboard covers is unreachable; the browser suite already drives the same flow by tap, but has no keyboard to raise                                                                                       |
| `PitchFormFields`   | Widen the window across the `sm` boundary on the new-pitch page                                              | Desktop Chrome, 600px → 700px                      | The paired fields go from one column to two _at 640px_, and the page at `md` and up looks as it did before the mobile work. Both sides of the boundary are covered by an instance; the pixel it flips on is not       |
| `MeetingFormFields` | Widen the window across the `sm` boundary on the new-meeting page and on a meeting's edit form               | Desktop Chrome, 600px → 700px                      | Date, Time and Platform, and Follow-up Date and Recording Link, go from one column to a row each _at 640px_ on both forms. Both sides of the boundary are covered by an instance; the pixel it flips on is not        |

## Checklist before handoff

- [ ] All network access via `services/api.ts`; loading, error, empty and loaded
      states designed and tested, with a timeout and a retry (A5).
- [ ] Role-gated controls hidden appropriately (and known to be UX, not security).
- [ ] Brand palette + neighbouring-component styling matched.
- [ ] Tests co-located, no new mock of the project's own code without a recorded
      exception (C3), queried by role/text, and passing via
      `cd frontend && npm test`.
- [ ] Anything CSS-dependent routed by the seam table above — to the browser
      suite, or to a manual step written down with its viewport.
