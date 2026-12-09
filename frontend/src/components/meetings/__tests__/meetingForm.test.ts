import { afterEach, describe, expect, it, vi } from "vitest";
import {
  meetingFormFromApi,
  meetingPayload,
  newMeetingForm,
  type MeetingFormValues,
} from "../meetingForm";

const MEETING = {
  title: "Discovery call",
  meeting_date: "2026-05-20",
  meeting_time: "14:30:00",
  platform: "zoom",
  summary: "Talked soil",
  key_points: "Sensors",
  action_items: "Send deck",
  follow_up_date: "2026-06-01",
  recording_link: "https://example.com/rec",
};

const NOTES = [
  "summary",
  "key_points",
  "action_items",
  "follow_up_date",
  "recording_link",
] as const;

const VALUES: MeetingFormValues = {
  title: "Discovery call",
  meeting_date: "2026-05-20",
  meeting_time: "14:30",
  platform: "zoom",
  summary: "Talked soil",
  key_points: "Sensors",
  action_items: "Send deck",
  follow_up_date: "2026-06-01",
  recording_link: "https://example.com/rec",
};

afterEach(() => {
  vi.useRealTimers();
});

describe("newMeetingForm", () => {
  it("starts blank, dated the day the form opens", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-04T10:00:00Z"));

    expect(newMeetingForm()).toEqual({
      title: "",
      meeting_date: "2026-03-04",
      meeting_time: "",
      platform: "teams",
      summary: "",
      key_points: "",
      action_items: "",
      follow_up_date: "",
      recording_link: "",
    });
  });

  it("reads the date when called, not when the module loaded", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-04T10:00:00Z"));
    newMeetingForm();
    vi.setSystemTime(new Date("2026-03-05T10:00:00Z"));

    expect(newMeetingForm().meeting_date).toBe("2026-03-05");
  });
});

describe("meetingFormFromApi", () => {
  it("copies the title and date", () => {
    const form = meetingFormFromApi(MEETING);

    expect(form.title).toBe("Discovery call");
    expect(form.meeting_date).toBe("2026-05-20");
  });

  it("shows the stored time to the minute", () => {
    expect(meetingFormFromApi(MEETING).meeting_time).toBe("14:30");
  });

  it("turns a missing time into a blank", () => {
    expect(
      meetingFormFromApi({ ...MEETING, meeting_time: null }).meeting_time,
    ).toBe("");
  });

  it("copies the platform, and turns a missing one into a blank", () => {
    expect(meetingFormFromApi(MEETING).platform).toBe("zoom");
    expect(meetingFormFromApi({ ...MEETING, platform: null }).platform).toBe(
      "",
    );
  });

  it.each(NOTES)("copies %s", (field) => {
    expect(meetingFormFromApi(MEETING)[field]).toBe(MEETING[field]);
  });

  it.each(NOTES)("turns a missing %s into a blank", (field) => {
    expect(meetingFormFromApi({ ...MEETING, [field]: null })[field]).toBe("");
  });
});

describe("meetingPayload", () => {
  it("sends the title as it is", () => {
    expect(meetingPayload({ ...VALUES, title: "  Kick-off " }).title).toBe(
      "  Kick-off ",
    );
  });

  it.each(NOTES)("sends a blank %s as null, so saving clears it", (field) => {
    expect(meetingPayload({ ...VALUES, [field]: "" })[field]).toBeNull();
  });

  it.each(NOTES)("sends a filled %s as it is", (field) => {
    expect(meetingPayload(VALUES)[field]).toBe(VALUES[field]);
  });

  it("sends the time and platform as they are", () => {
    expect(meetingPayload(VALUES)).toMatchObject({
      meeting_time: "14:30",
      platform: "zoom",
    });
  });

  it.each(["meeting_time", "platform"] as const)(
    "sends a blank %s as null",
    (field) => {
      expect(meetingPayload({ ...VALUES, [field]: "" })[field]).toBeNull();
    },
  );

  it("never sends a pitch", () => {
    expect(meetingPayload(VALUES)).not.toHaveProperty("pitch_id");
  });
});
