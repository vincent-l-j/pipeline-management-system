# Implementation Plan: One Meeting Form for Logging and Editing

**Branch**: `005-shared-meeting-form` | **Date**: 2026-11-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/005-shared-meeting-form/spec.md`

## Summary

The meeting fields move into a new presentational component,
`components/meetings/MeetingFormFields.tsx`. It is fully controlled and renders no `<form>` and
no submit, the same shape as `components/pitch/PitchFormFields.tsx`. A pure module beside it,
`meetingForm.ts`, owns the form state:

- `newMeetingForm` builds a blank form
- `meetingFormFromApi` pre-fills one from a meeting
- `meetingPayload` builds the request body

`MeetingCreatePage` renders the component and passes its pitch `Combobox` in through a
`pitchField` slot. The edit panel in `MeetingDetailPage` becomes a real `<form>` that renders
the same component, reports a refused save through `FormError`, and puts its actions in
`SaveBar`. The meeting load, the pitch list and the save each get a 15-second timeout and a
designed error state with a retry (A5). The pipeline page already has that pattern, and its
timeout constant moves to its own module, `services/requestTimeout.ts`, now that it has a third
user.

There's no backend change and no new dependency. The work is built as the spec's six stories,
in order. Each one is a commit that cuts through both pages and leaves the suites green.

Decisions are in [research.md](research.md). The component and payload contract is in
[contracts/meeting-form.md](contracts/meeting-form.md).

## Technical Context

**Language/Version**: TypeScript / React 18 (frontend only)

**Primary Dependencies**: React Router 6, axios through `services/api.ts`, and the existing
`ui/` primitives (`OptionSelect`, `Combobox`, `SaveBar`, `FormError`, `formStyles`). No new
dependencies.

**Storage**: None. `PATCH /api/meetings/{id}` already accepts `meeting_date`, `meeting_time`
and `platform` (`MeetingUpdate`), and it applies only the fields sent, so an explicit `null`
clears one.

**Testing**: Vitest (jsdom) for the pure module and both pages, and the Vitest browser suite at
360px and 1024px for layout, the pinned save bar and an error that stays visible.

**Target Platform**: DigitalOcean App Platform. Phones down to 360px, and desktop.

**Project Type**: Web application.

**Performance Goals**: Unchanged. No new request; the edit form reuses the meeting the page
has already fetched.

**Constraints**: The create form looks the same at and above `md` (FR-010). The edit form never
sends `pitch_id` (FR-002).

**Scale/Scope**: 2 new source files, 3 changed source files (`MeetingCreatePage`,
`MeetingDetailPage`, `PipelinePage`, the last only for the moved constant), 1 new in
`services/`, 1 doc. About 6 test files.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

**Activity rules**: A4, A5 and A7 apply, since this is UI code on two pages. A6 doesn't apply:
there's no dependency and no route change. A16–A22 don't apply: there's no LLM or
telemetry work.

| Rule                          | Applies | How the plan complies                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1 Optimize for deletion      | Yes     | One new component and one pure module, each well under a day to rewrite. The component has two call sites, not three, so it's recorded in Complexity Tracking with the evidence that justifies it. `MeetingDetailPage` shrinks as its hand-written form goes. `REQUEST_TIMEOUT_MS` moves to `services/requestTimeout.ts` because this plan gives it its third user.                                   |
| C2 Explicit dependencies      | Yes     | `MeetingFormFields` takes everything as props (`values`, `onChange`, `disabled`, `pitchField`, `platformPlaceholder`) and fetches nothing. `newMeetingForm()` reads the date when called, not at import, the same as `newPitchForm`.                                                                                                                                                                  |
| C3 Test the transformation    | Yes     | `meetingForm.ts` is unit-tested with no mocks: nulls become blanks, blanks become nulls, and the time is trimmed to the minute. The page tests mock `services/api` and stub `Layout`, the grandfathered pattern every page test follows; both are recorded in Complexity Tracking. Each story starts with a failing test. There's no backend change, so no backend test.                              |
| C4 Discoverable commands      | Yes     | No new repeatable action. The existing `npm test`, `npm run test:browser`, `npm run lint`, `npm run typecheck` and `npm run format:check` cover it.                                                                                                                                                                                                                                                   |
| C5 Recovery over prevention   | Yes     | Frontend only, with no schema or API change. It's reverted by redeploying the previous commit, in under 5 minutes. It touches no authentication, deletion or deploy path, so it needs no gate.                                                                                                                                                                                                        |
| C6 Value realized at the user | Yes     | **Observed by**: (1) the access log (`event=http_request`) in production shows `PATCH /api/meetings/{id}` with 200s whose bodies now carry `meeting_date`, `meeting_time` or `platform`, which was impossible from the UI before; (2) no rise in 4xx/5xx on that route after deploy; (3) on production, a meeting's date edited on a phone persists across a reload. Done when checked in production. |
| A4 Accessibility              | Yes     | Every field is a native `input`, `textarea` or `select` with a `<label htmlFor>`, and tests find each one with `getByLabelText`. The edit form is a real `<form>`, so Enter submits. A refused save goes to `FormError` (`role="alert"`), which announces it without moving focus. No new custom widget: the pitch `Combobox` is reused unchanged on create only.                                     |
| A5 Render what you can prove  | Yes     | Both pages are touched, so both pay down the grandfathered gap (story 6). The meeting load, the create page's pitch list and the save get a 15-second timeout. A load failure shows copy and a "Try again" button, and a 404 says the meeting wasn't found with a link back. The edit form's states are designed: idle, saving (Save disabled) and refused (`FormError`).                             |
| A7 State at the edge          | Yes     | Form state stays local to each page. The meeting is server state: after a save the page shows the PATCH response instead of patching its own copy. Whether the edit form is open stays component state, as today, because no one would bookmark an open editor.                                                                                                                                       |

**Result**: PASS, with the exceptions in Complexity Tracking.

**Post-design re-check (after Phase 1)**: PASS, unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/005-shared-meeting-form/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/meeting-form.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
frontend/src/
├── components/meetings/meetingForm.ts                    # MeetingFormValues, newMeetingForm, meetingFormFromApi, meetingPayload
├── components/meetings/MeetingFormFields.tsx             # the shared fields; pitchField slot after Title
├── components/meetings/__tests__/meetingForm.test.ts
├── pages/MeetingCreatePage.tsx                           # renders MeetingFormFields; pitch-list timeout + retry
├── pages/MeetingDetailPage.tsx                           # edit panel: <form>, MeetingFormFields, FormError, SaveBar; load timeout + retry
├── pages/PipelinePage.tsx                                # imports REQUEST_TIMEOUT_MS instead of defining it
├── services/requestTimeout.ts                            # export REQUEST_TIMEOUT_MS
├── pages/__tests__/MeetingDetailPage.test.tsx            # new (jsdom)
├── pages/__tests__/MeetingCreatePage.test.tsx            # pitch-list error state
├── pages/__tests__/DetailPages.browser.test.tsx          # 360px: date/time/platform columns, error visible, save bar; inputUnder → getByLabelText
└── pages/__tests__/MeetingDetailPage.desktop.browser.test.tsx  # inputUnder → getByLabelText
docs/best-practices/frontend-react.md                     # name MeetingFormFields beside PitchFormFields where the pattern is described
```

**Structure Decision**: The existing layout. There's one PR on `005-shared-meeting-form`: the
spec artifacts in a first commit, then one green commit per user story.

## Complexity Tracking

| Violation                                                                                         | Why Needed                                                                                                                                                                                                                                                                                                                                      | Simpler Alternative Rejected Because                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1: `MeetingFormFields` is a shared component with two call sites, where C1 asks for three        | The two copies have already drifted, and the issue documents the cost: #140 had to re-apply to the edit form a fix #80 had already given the create form. Today the edit form is missing three fields outright. The pitch forms hit the same problem, and `PitchFormFields` (#27) is the proven shape, so this isn't a speculative abstraction. | Keeping two copies and fixing the edit form by hand closes today's gap but leaves the drift in place. That's the duplication the issue exists to remove, and it has already cost a defect.                     |
| C3: the page tests mock `src/services/api` (own code, grandfathered) and stub `components/Layout` | The behaviour under test (labelled fields, Enter submits, PATCH body, error banner, retry) lives in the rendered page, which fetches on mount.                                                                                                                                                                                                  | No fake HTTP server exists for jsdom. The form-state logic is tested as a pure module with no mocks, so the mocked tests cover only the wiring. The `Layout` stub follows the documented page-test convention. |
