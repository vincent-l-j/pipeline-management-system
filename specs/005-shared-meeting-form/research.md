# Research: One Meeting Form for Logging and Editing

No item in the Technical Context was left as NEEDS CLARIFICATION. These are the design
decisions, each made against the existing code.

## R1. The shape of the shared piece

- **Decision**: A presentational, fully controlled `MeetingFormFields` component, plus a pure
  `meetingForm.ts` module. The component takes `values`, `onChange(patch)`, `disabled` and a
  `pitchField` slot. Each page keeps its own `<form>`, submit, `FormError` and `SaveBar`.
- **Rationale**: This is the shape `PitchFormFields` and `pitchForm.ts` already use (#27), and
  that component's header explains why: no nested-form or stray-submit problems, and each
  page decides what a save means. `onChange` takes a partial patch, matching
  `PitchFormFields`.
- **Alternatives considered**:
  - One `MeetingForm` component that owns the `<form>`, with a `mode` prop. Rejected: it
    would branch on create/edit for the submit, the pitch field, the error text and Cancel.
    That puts both pages' decisions in one place, the coupling C1 warns about.
  - A shared hook holding the form state. Rejected: it has two call sites and no logic that
    isn't already in the pure module.

## R2. Keeping the pitch picker on create only

- **Decision**: A `pitchField?: ReactNode` slot, rendered straight after Title.
- **Rationale**: The create form puts Linked Pitch between Title and the date row today, and
  FR-010 keeps the create form looking the same on desktop. A slot keeps that order without
  the component knowing about pitches or fetching them (C2). The edit page passes nothing, so
  it can't offer a pitch (FR-002). `MeetingUpdate` has no `pitch_id` anyway.
- **Alternatives considered**: Rendering the pitch picker above or below the shared fields.
  Rejected because it moves a field on the create form, which breaks FR-010.

## R3. Platform when a meeting has none

- **Decision**: The edit form passes `placeholder="Select platform..."` to `OptionSelect`, so
  a meeting with no platform shows a blank first option. The create form passes no
  placeholder, so it keeps no blank option and starts on `teams` (US3-6).
- **Rationale**: Without a blank option, a native `<select>` whose value matches no option
  shows its first option. A meeting with no platform would look like Microsoft Teams, and
  saving would quietly write it. `OptionSelect` already supports the optional placeholder.
  A blank platform is sent as `null` (FR-006 style), which `MeetingUpdate` accepts.
- **Alternatives considered**: Forcing a platform on edit. Rejected: it invents data the
  meeting doesn't have.

## R4. The stored time has seconds

- **Decision**: `meetingFormFromApi` trims `HH:MM:SS` to `HH:MM`. `meetingPayload` sends the
  `HH:MM` value, or `null` when it's blank.
- **Rationale**: The API returns `meeting_time` as `HH:MM:SS`. A `type="time"` input shows it
  either way, but the browser normalises to `HH:MM` once the field is edited. Trimming up
  front keeps the form's state the same as what's displayed, so a pure unit test can pin it.
  Pydantic parses `HH:MM` as a valid `time`. Meetings are logged to the minute, so dropping
  the seconds changes nothing a user can see.
- **Alternatives considered**: Sending the value back untouched. Rejected: the state would
  differ depending on whether the user had touched the field.

## R5. What a save sends

- **Decision**: The edit form sends every shared field on each PATCH, with blank optional
  fields as `null`. The create page sends `{ ...meetingPayload(values), pitch_id }`. Create
  keeps sending `transcript_path: null` as it does today. The edit form doesn't include it,
  since no field edits it.
- **Rationale**: The PATCH applies `model_dump(exclude_unset=True)`, so a field that's sent is
  written, `null` included. Sending every field is how emptying one clears it (FR-006). It
  matches `pitchPayload`, which also sends the whole set.
- **Alternatives considered**: Sending only the changed fields. Rejected: it needs dirty
  tracking for no benefit, since one editor edits one meeting.

## R6. Error messages

- **Decision**: The edit form reports a refused save with `apiErrorMessage(err, "Failed to
save meeting")` from `services/apiError.ts`.
- **Rationale**: FastAPI returns `detail` as a list for validation errors, such as a malformed
  date. `apiErrorMessage` flattens that to text; rendering the raw list would unmount the
  page. `PitchEditPage` already uses it.
- **Note**: The create page still reads `response.data.detail` directly, so a validation
  failure there would hit the same crash. That's a separate defect: it's out of this
  feature's scope, and should be filed as its own issue rather than folded in.

## R7. Timeouts and retry (A5)

- **Decision**: Move `REQUEST_TIMEOUT_MS = 15_000` from `PipelinePage.tsx` to its own module,
  `services/requestTimeout.ts`, rather than into `services/api.ts`: every page test replaces
  `services/api` with a factory mock, and vitest throws on an export the factory leaves out, so
  a constant there would break each of those tests. Its own module stays unmocked, and tests
  import the real value. Pass it as `{ timeout }` on the meeting load, the create page's pitch
  list and the PATCH.
  - The meeting page's load becomes a `load` callback, with `loading`, `failed` and
    `notFound` states.
  - A failure renders "We couldn't load this meeting." with a "Try again" button, the same
    markup as the pipeline page.
  - A 404 renders "Meeting not found." with a link back to the meetings list, instead of
    redirecting there without a word.
  - The create page's pitch-list failure shows a line under the pitch field with "Try again".
- **Rationale**: A5 says a view a plan touches gains a timeout and a retry. The pipeline page
  (feature 004) set the pattern. Three users of the constant now justify one shared home
  (C1). The shared client stays without a global timeout: changing every request in the app
  is a different, wider change.
- **Alternatives considered**: A global axios timeout. Rejected: it's out of scope, and it
  would change uploads and exports too.

## R8. Ids and labels

- **Decision**: The shared fields use the create form's existing ids (`meeting-title`,
  `meeting-date`, `meeting-time`, `meeting-platform`, `meeting-summary`, `meeting-key-points`,
  `meeting-action-items`, `meeting-follow-up-date`, `meeting-recording-link`) and its label
  text. The edit form's labels change to match. For example, "Title" becomes "Meeting
  Title *".
- **Rationale**: One definition means one set of labels (FR-001). The two pages never render
  at once, so the ids don't collide. The existing create tests query these labels, so they
  stay green unchanged.
