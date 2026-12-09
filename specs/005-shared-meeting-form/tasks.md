# Tasks: One Meeting Form for Logging and Editing

**Input**: Design documents from `specs/005-shared-meeting-form/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/meeting-form.md](contracts/meeting-form.md)

**Tests**: Required. Each test task is written and seen failing before its implementation.
Each story phase is one commit that leaves every suite green.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

No setup. No dependencies, no backend change.

## Phase 2: Foundational

None. The shared component is grown story by story, starting with US1.

## Phase 3: User Story 1 - Save an edit from the keyboard, through the shared form (P1) MVP

**Goal**: Both forms render Title from one component, and the edit panel is a real `<form>`.

**Independent Test**: In the edit form, find Title by its label, change it, press Enter, and
the PATCH carries the new title and the page shows it. The create tests pass unchanged.

### Tests (write first, see them fail)

- [x] T001 [P] [US1] New `frontend/src/components/meetings/__tests__/meetingForm.test.ts` (pure, no mocks):
  - `newMeetingForm()` has today's date as `YYYY-MM-DD`, read at call time (fake the clock), `platform: "teams"` and every other field `""`
  - `meetingFormFromApi` copies `title` and `meeting_date`
  - `meetingPayload` passes `title` through as is
- [x] T002 [US1] New `frontend/src/pages/__tests__/MeetingDetailPage.test.tsx`, set up like `MeetingCreatePage.test.tsx`: mock `services/api` with `get` and `patch` (the plan's C3 exception), stub `components/Layout`, and render inside a `MemoryRouter` at `/meetings/m1` with the route `/meetings/:meetingId`. `MeetingAttendees` and `AINoteImporter` render as they are, with their GETs answered by the mock. Tests:
  - after "Edit Meeting", `getByLabelText("Meeting Title *")` finds the title field
  - typing a new title and pressing `{Enter}` in it sends `api.patch("/meetings/m1", …)` with the new `title`
  - after the save, the form closes and the page header shows the PATCH response's title

### Implementation

- [x] T003 [US1] New `frontend/src/components/meetings/meetingForm.ts`, modelled on `components/pitch/pitchForm.ts`:
  - `MeetingFormValues` with `title` and `meeting_date` for now
  - `newMeetingForm()`
  - `meetingFormFromApi(meeting)`
  - `meetingPayload(values)`

  Per data-model.md: "Every field is a string, so it can be bound to an input", and the payload "never includes `pitch_id`". The module comment says why it's pure.

- [x] T004 [US1] New `frontend/src/components/meetings/MeetingFormFields.tsx`, modelled on `PitchFormFields.tsx`:
  - props `values`, `onChange(patch)`, `disabled`, `pitchField` (contracts/meeting-form.md)
  - renders the Meeting Title * field (`id="meeting-title"`, `required`, the create form's placeholder, `inputClass`/`labelClass` from `components/ui/formStyles`), then `pitchField`
  - header comment: no `<form>`, no submit, fetches nothing
- [x] T005 [US1] In `frontend/src/pages/MeetingCreatePage.tsx`:
  - hold `title` and `meeting_date` through `MeetingFormValues` (the rest of the form keeps its local fields until US2–US3 move them)
  - render `<MeetingFormFields>` in place of the hand-written Title block, passing the Linked Pitch `Combobox` block as `pitchField`
  - leave the POST body unchanged in shape
- [x] T006 [US1] In `frontend/src/pages/MeetingDetailPage.tsx`:
  - wrap the edit panel in `<form onSubmit>`, calling `preventDefault` and then saving
  - render `<MeetingFormFields>` for Title in place of the hand-written Title block
  - make Save `type="submit"` and Cancel `type="button"`
  - adapt `handleNoteImport` only as far as it needs to compile

**Checkpoint**: T001, T002 pass; `MeetingCreatePage.test.tsx` and the meeting browser tests pass unchanged. Commit.

## Phase 4: User Story 2 - Every notes field is named and clears when emptied (P1)

**Goal**: Summary, Key Points, Action Items, Follow-up Date and Recording Link come from the
shared component, and every edit field has a label that names it.

**Independent Test**: Every notes field in the edit form is found by its label. Emptying
Follow-up Date and Recording Link and saving sends `null` for both.

### Tests (write first, see them fail)

- [x] T007 [P] [US2] In `frontend/src/components/meetings/__tests__/meetingForm.test.ts`:
  - `meetingFormFromApi` turns `null` `summary`, `key_points`, `action_items`, `follow_up_date` and `recording_link` into `""`
  - `meetingPayload` sends each of them as `null` when it's `""`, and as the value otherwise
- [x] T008 [US2] In `frontend/src/pages/__tests__/MeetingDetailPage.test.tsx`:
  - `getByLabelText` finds Summary, Key Points, Action Items, Follow-up Date and Recording Link in the edit form, pre-filled from the meeting
  - clearing Follow-up Date and Recording Link and saving sends `follow_up_date: null, recording_link: null`
  - pressing Enter in a notes textarea adds a line instead of saving

### Implementation

- [x] T009 [US2] In `frontend/src/components/meetings/meetingForm.ts`, add the five notes fields to `MeetingFormValues`, `newMeetingForm`, `meetingFormFromApi` and `meetingPayload`, per data-model.md ("value or `null`")
- [x] T010 [US2] In `frontend/src/components/meetings/MeetingFormFields.tsx`, render, after where the date row will go:
  - Summary, Key Points and Action Items, with the create form's ids, labels, `rows={3}` and placeholders
  - a `grid grid-cols-1 sm:grid-cols-2 gap-4` row of Follow-up Date (`type="date"`) and Recording Link
- [x] T011 [US2] In `frontend/src/pages/MeetingCreatePage.tsx` and `frontend/src/pages/MeetingDetailPage.tsx`, delete the hand-written notes fields and let `MeetingFormFields` render them:
  - create builds its POST body as `{ ...meetingPayload(values), pitch_id, transcript_path: null }`, plus the date, time and platform it still holds locally
  - edit sends `meetingPayload(values)`
  - delete the `EditForm` interface
- [x] T012 [P] [US2] In `frontend/src/pages/__tests__/DetailPages.browser.test.tsx` and `frontend/src/pages/__tests__/MeetingDetailPage.desktop.browser.test.tsx`, delete the `inputUnder` helpers and their "labels name no control" comments, and find the fields with `page.getByLabelText(label)`

**Checkpoint**: T007, T008 pass; both browser suites pass. Commit.

## Phase 5: User Story 3 - Change a meeting's date, time and platform (P1)

**Goal**: The date, time and platform row comes from the shared component, and the edit form
can change all three.

**Independent Test**: Edit a meeting's date, time and platform and save. The PATCH carries all
three, and the details card shows them. The edit form has no pitch picker; the create form
still has its pitch search and starts on Teams.

### Tests (write first, see them fail)

- [x] T013 [P] [US3] In `frontend/src/components/meetings/__tests__/meetingForm.test.ts`:
  - `meetingFormFromApi` trims `meeting_time` `"14:30:00"` to `"14:30"`, and turns a `null` time and a `null` platform into `""`
  - `meetingPayload` sends `meeting_time` and `platform` as `null` when they're `""` (research R3, R4)
- [x] T014 [US3] In `frontend/src/pages/__tests__/MeetingDetailPage.test.tsx`:
  - Date, Time and Platform are found by label and pre-filled
  - changing all three and saving sends them in the PATCH, and the details card shows the response's values
  - emptying Time sends `meeting_time: null`
  - a meeting with `platform: null` shows Platform with the "Select platform..." option selected
  - there's no combobox named "Linked Pitch *" in the edit form, and the PATCH body has no `pitch_id`
- [x] T015 [P] [US3] In `frontend/src/pages/__tests__/DetailPages.browser.test.tsx`, extend "the meeting edit form on a 360px screen" so Date, Time and Platform each get a column to themselves (wider than half the viewport), next to the existing Follow-up Date and Recording Link cases

### Implementation

- [x] T016 [US3] In `frontend/src/components/meetings/meetingForm.ts`, add `meeting_time` and `platform`, per data-model.md:
  - create starts on `""` and `"teams"`
  - edit trims the time to `HH:MM`
  - both are sent as "value or `null`"
- [x] T017 [US3] In `frontend/src/components/meetings/MeetingFormFields.tsx`:
  - add the `platformPlaceholder` prop
  - between `pitchField` and Summary, render the create form's `grid grid-cols-1 sm:grid-cols-3 gap-4` row: Date * (`required`), Time, and `OptionSelect` with the `PLATFORMS` list moved here from the create page and `placeholder={platformPlaceholder}`
- [x] T018 [US3] In `frontend/src/pages/MeetingCreatePage.tsx`, delete the hand-written date, time and platform row and the local `MeetingForm` interface. The form state is now `MeetingFormValues` plus `pitch_id`, and no `platformPlaceholder` is passed.
- [x] T019 [US3] In `frontend/src/pages/MeetingDetailPage.tsx`:
  - pass `platformPlaceholder="Select platform..."`
  - pre-fill with `meetingFormFromApi(meeting)`
  - set the meeting from the PATCH response, so the header and details card update

**Checkpoint**: T013–T015 pass; `MeetingCreatePage.test.tsx` and `MeetingCreatePage.desktop.browser.test.tsx` pass unchanged. Commit.

## Phase 6: User Story 4 - A refused edit says why, and the actions stay within reach on a phone (P2)

**Goal**: A refused save shows its reason through `FormError`, and the actions sit in `SaveBar`.

**Independent Test**: A rejected PATCH puts the server's reason in an alert, and the form keeps
the editor's changes. At 360px the reason and Save are both on screen without scrolling.

### Tests (write first, see them fail)

- [x] T020 [US4] In `frontend/src/pages/__tests__/MeetingDetailPage.test.tsx`, mirroring "announces a failed save to assistive technology" in `MeetingCreatePage.test.tsx`:
  - a PATCH rejected with `{ response: { status: 422, data: { detail: "Bad date" } } }` puts "Bad date" in `getByRole("alert")`
  - the form stays open with the changed values
  - a list `detail` renders as text, not a crash
  - saving again successfully removes the alert
  - Cancel closes the form and drops the alert
  - Save is disabled while the PATCH is pending
- [x] T021 [P] [US4] In `frontend/src/pages/__tests__/DetailPages.browser.test.tsx`, under the 360px meeting edit form, mirroring `MeetingCreatePage.browser.test.tsx`:
  - the save bar's Save button is inside the viewport before any scrolling
  - after a rejected save, scrolled to the bottom, the alert is inside the viewport
  - the save bar isn't printed

### Implementation

- [x] T022 [US4] In `frontend/src/pages/MeetingDetailPage.tsx`:
  - add `useFormError` and put `<FormError error={error} />` as the form's first child
  - in the catch, call `setError(apiErrorMessage(err, "Failed to save meeting"))` (research R6) in place of `console.error`
  - clear the error on submit and on Cancel
  - wrap Save and Cancel in `<SaveBar>`

**Checkpoint**: T020, T021 pass. Commit.

## Phase 7: User Story 5 - Both forms fit a phone and the logging form looks unchanged on desktop (P2)

**Goal**: Pin the layout the earlier stories kept.

**Independent Test**: At 360px neither form scrolls sideways and every field is full width. At
1024px the create form's rows are as before.

### Tests (should pass at once; they pin behaviour)

- [x] T023 [P] [US5] In `frontend/src/pages/__tests__/DetailPages.browser.test.tsx`, add to the 360px meeting edit form: the page doesn't scroll sideways (`document.documentElement.scrollWidth <= window.innerWidth`) with the edit form open, and Meeting Title, Summary, Key Points and Action Items are wider than half the viewport
- [x] T024 [P] [US5] In `frontend/src/pages/__tests__/MeetingCreatePage.desktop.browser.test.tsx`, confirm it still asserts Date, Time and Platform on one row and Follow-up Date and Recording Link on one row. Add any of those assertions that are missing.

**Checkpoint**: T023, T024 pass; `MeetingCreatePage.browser.test.tsx` passes unchanged. Commit (tests only).

## Phase 8: User Story 6 - Both meeting pages say so when they can't load (P3)

**Goal**: A 15-second timeout and a designed error state with a retry on both pages (A5).

**Independent Test**: A failed meeting load shows "We couldn't load this meeting." and "Try
again", which recovers. A 404 shows "Meeting not found." with a link back. A failed pitch list
on the create form shows a retry.

### Tests (write first, see them fail)

- [x] T025 [US6] In `frontend/src/pages/__tests__/MeetingDetailPage.test.tsx`:
  - a rejected meeting GET shows "We couldn't load this meeting." and a "Try again" button; pressing it, with the next GET resolving, shows the meeting
  - a GET rejected with `status: 404` shows "Meeting not found." and a "Back to Meetings" link to `/meetings`, and doesn't navigate away
  - the GET is called with `{ timeout: REQUEST_TIMEOUT_MS }`, and so is the PATCH
- [x] T026 [US6] In `frontend/src/pages/__tests__/MeetingCreatePage.test.tsx`:
  - a rejected `GET /pitches` shows "We couldn't load the pitches." under the pitch field, with a "Try again" button that refetches and then offers the pitches
  - the GET is called with `{ timeout: REQUEST_TIMEOUT_MS }`

### Implementation

- [x] T027 [US6] Move `REQUEST_TIMEOUT_MS = 15_000` from `frontend/src/pages/PipelinePage.tsx` to a named export of a new `frontend/src/services/requestTimeout.ts` (not `services/api.ts`: page tests replace that module with a factory mock, which would lack the export — research R7), and import it in `PipelinePage.tsx`. `PipelinePage.test.tsx` passes unchanged.
- [x] T028 [US6] In `frontend/src/pages/MeetingDetailPage.tsx`:
  - replace the load effect with a `load` callback with `loading`, `failed` and `notFound` states
  - pass `{ timeout: REQUEST_TIMEOUT_MS }` on the GET and the PATCH
  - render the failure and 404 states with the pipeline page's error-card markup and copy pattern
  - stop navigating to `/meetings` when the load fails
- [x] T029 [US6] In `frontend/src/pages/MeetingCreatePage.tsx`:
  - make the pitch fetch a `load` callback with a `failed` state and `{ timeout: REQUEST_TIMEOUT_MS }`
  - on failure, render the message and a `type="button"` "Try again" inside the `pitchField` block, under the `Combobox`
  - replace the "Silently handle" catch

**Checkpoint**: T025, T026 pass; `PipelinePage.test.tsx` passes. Commit.

## Phase 9: Polish

- [x] T030 [P] In `docs/best-practices/frontend-react.md`:
  - where `PitchFormFields` is named as the shared-fields example, name `MeetingFormFields` beside it
  - add a `MeetingFormFields` row to the manual-checks table only if a check exists that the browser suites can't reach; otherwise leave the table as it is
- [x] T031 Remove the now-unused local `inputClass`/`labelClass` constants from `frontend/src/pages/MeetingCreatePage.tsx` and `frontend/src/pages/MeetingDetailPage.tsx`, along with any now-unused imports. Fold this into the story commit that empties them, if that's possible.
- [x] T032 Run `npm run lint`, `npm run typecheck`, `npm run format:check`, `cd frontend && npm test` and `npm run test:browser`. Then drive the app per `quickstart.md` at 360 and 1280 wide.

## Dependencies

- US1 → US2 → US3: each grows the same component and module.
- US4 needs US1 (the `<form>`). US5 pins the layout once US3 lands. US6 is independent of
  US2–US5, but it's built last to keep the commits in story order.
- Within a story: tests → `meetingForm.ts` → `MeetingFormFields.tsx` → pages.

## Parallel Opportunities

- The pure-module test (T001, T007, T013) can be written alongside the page test in the same
  story.
- The browser-test edits (T012, T015, T021, T023, T024) touch different files from the jsdom
  work.
- T027 (the moved constant) can land any time before T028.

## Implementation Strategy

The tasks are grouped by story, but the commits converge first and refactor last, so
behaviour changes and the extraction land apart. After the spec artifacts:

1. A fix that makes the edit form a real `<form>` with the logging form's fields, labels and
   ids (US1, US2).
2. The feature: date, time and platform on the edit form (US3).
3. A fix for refused saves and the pinned save bar (US4), then the layout pins (US5).
4. A fix for load failures (US6).
5. The refactor onto `MeetingFormFields` and `meetingForm.ts`, once both forms behave the
   same, with every page test passing untouched.

After deploy, check the plan's C6 signal.
