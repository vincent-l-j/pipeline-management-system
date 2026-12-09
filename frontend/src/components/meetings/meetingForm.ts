/**
 * Meeting form state and the payload sent to the API.
 *
 * Pure and DOM-free so it can be unit-tested without rendering: the logging and
 * editing forms send the same fields, so they share one payload builder and
 * differ only in the request they make with it (POST vs PATCH).
 *
 * The pitch is not part of the form. Logging a meeting adds it beside these
 * values; an edit never sends it, because a meeting's pitch is fixed once logged.
 */

/** Controlled state for a meeting form. Every field is a string, so it can be bound. */
export interface MeetingFormValues {
  title: string;
  meeting_date: string;
  meeting_time: string;
  platform: string;
  summary: string;
  key_points: string;
  action_items: string;
  follow_up_date: string;
  recording_link: string;
}

/** The subset of an API meeting the form pre-fills from. */
export interface MeetingFormSource {
  title: string;
  meeting_date: string;
  meeting_time?: string | null;
  platform?: string | null;
  summary?: string | null;
  key_points?: string | null;
  action_items?: string | null;
  follow_up_date?: string | null;
  recording_link?: string | null;
}

/**
 * A blank form for a new meeting, dated today.
 *
 * A factory rather than a constant: the date has to be read when the form opens,
 * not when the module is imported, or a tab left open overnight would log
 * yesterday's date.
 */
export function newMeetingForm(): MeetingFormValues {
  return {
    title: "",
    meeting_date: new Date().toISOString().split("T")[0],
    meeting_time: "",
    platform: "teams",
    summary: "",
    key_points: "",
    action_items: "",
    follow_up_date: "",
    recording_link: "",
  };
}

/**
 * Pre-fill a form from an existing meeting, normalising nulls to blanks.
 *
 * The API stores the time with seconds; the time input edits it to the minute,
 * so it is trimmed here and the form's state matches what the input shows.
 */
export function meetingFormFromApi(
  meeting: MeetingFormSource,
): MeetingFormValues {
  return {
    title: meeting.title,
    meeting_date: meeting.meeting_date,
    meeting_time: meeting.meeting_time?.slice(0, 5) ?? "",
    platform: meeting.platform ?? "",
    summary: meeting.summary ?? "",
    key_points: meeting.key_points ?? "",
    action_items: meeting.action_items ?? "",
    follow_up_date: meeting.follow_up_date ?? "",
    recording_link: meeting.recording_link ?? "",
  };
}

/**
 * The body of a create or update request. Blank optional fields become null: the
 * update applies every field it is sent, so a null is how emptying a field in
 * the UI clears it on the server, and the dates get a valid null rather than a
 * "" the backend would reject.
 */
export function meetingPayload(values: MeetingFormValues) {
  return {
    title: values.title,
    meeting_date: values.meeting_date,
    meeting_time: values.meeting_time || null,
    platform: values.platform || null,
    summary: values.summary || null,
    key_points: values.key_points || null,
    action_items: values.action_items || null,
    follow_up_date: values.follow_up_date || null,
    recording_link: values.recording_link || null,
  };
}
