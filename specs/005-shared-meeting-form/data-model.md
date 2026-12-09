# Data Model: One Meeting Form for Logging and Editing

No stored data changes. The one new model is the client-side form state.

## MeetingFormValues (client only)

Controlled state for either meeting form. Every field is a string, so it can be bound to an
input.

| Field            | Create starts as                               | Edit starts as (`meetingFormFromApi`) | Sent as (`meetingPayload`) |
| ---------------- | ---------------------------------------------- | ------------------------------------- | -------------------------- |
| `title`          | `""`                                           | `meeting.title`                       | as is (required)           |
| `meeting_date`   | today (`YYYY-MM-DD`, read when the form opens) | `meeting.meeting_date`                | as is (required)           |
| `meeting_time`   | `""`                                           | `HH:MM` from `HH:MM:SS`, or `""`      | value or `null`            |
| `platform`       | `"teams"`                                      | `meeting.platform` or `""`            | value or `null`            |
| `summary`        | `""`                                           | value or `""`                         | value or `null`            |
| `key_points`     | `""`                                           | value or `""`                         | value or `null`            |
| `action_items`   | `""`                                           | value or `""`                         | value or `null`            |
| `follow_up_date` | `""`                                           | value or `""`                         | value or `null`            |
| `recording_link` | `""`                                           | value or `""`                         | value or `null`            |

**Not in the form state**:

- `pitch_id`: create-only. The create page holds it beside the form values and adds it to the
  POST body (FR-002).
- `transcript_path`, `ai_import_status`: no field edits them. Create keeps sending
  `transcript_path: null`, as today.

**Validation**: Title and Date are `required` on their inputs, so the browser blocks an empty
submit on both forms. The server validates the rest (date and time formats, the platform enum)
and its refusal reaches `FormError` (FR-008).

## Meeting (server, unchanged)

`PATCH /api/meetings/{id}` (`MeetingUpdate`) accepts every field above except `pitch_id`, and
writes each field sent, `null` included. Admins and assessors only (`require_role`).
