# Contract: the shared meeting form

The project exposes no new external interface: the API is unchanged. This is the contract
between the two pages and the shared piece, which is what every story builds against.

## `MeetingFormFields` (`frontend/src/components/meetings/MeetingFormFields.tsx`)

| Prop                  | Type                                          | Meaning                                                                                                                 |
| --------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `values`              | `MeetingFormValues`                           | The controlled state ([data-model.md](../data-model.md)).                                                               |
| `onChange`            | `(patch: Partial<MeetingFormValues>) => void` | Called with the changed field(s).                                                                                       |
| `disabled`            | `boolean`, optional, default `false`          | Disables every field, for example while saving.                                                                         |
| `pitchField`          | `ReactNode`, optional                         | Rendered straight after Title. Create passes its pitch `Combobox`; edit passes nothing.                                 |
| `platformPlaceholder` | `string`, optional                            | Passed to `OptionSelect`. Edit passes `"Select platform..."`; create omits it, so it has no blank option (research R3). |

It renders, in order:

1. Meeting Title *
2. `pitchField`
3. a row of Date *, Time and Platform (`grid-cols-1 sm:grid-cols-3`)
4. Summary
5. Key Points
6. Action Items
7. a row of Follow-up Date and Recording Link (`grid-cols-1 sm:grid-cols-2`)

Every field has a `<label htmlFor>` with the ids listed in research R8. It renders no
`<form>`, no submit and no error banner, and it fetches nothing.

## `meetingForm.ts`

- `newMeetingForm(): MeetingFormValues`: today's date, `platform: "teams"`, everything else
  blank. The date is read at call time.
- `meetingFormFromApi(meeting): MeetingFormValues`: turns nulls into `""` and trims the time
  to `HH:MM`.
- `meetingPayload(values)`: the body shared by POST and PATCH, with each blank optional field
  as `null`. It never includes `pitch_id`.

## Wire

- Create: `POST /api/meetings` with `{ ...meetingPayload(values), pitch_id, transcript_path: null }`.
  Unchanged from today apart from where the body is built.
- Edit: `PATCH /api/meetings/{id}` with `meetingPayload(values)`. It now carries
  `meeting_date`, `meeting_time` and `platform`.
- Both edit-page requests (the GET load and the PATCH) and the create page's
  `GET /api/pitches` pass `{ timeout: REQUEST_TIMEOUT_MS }` (15 000 ms).
